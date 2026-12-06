import * as gifencNs from 'gifenc';
import type { PaletteColor } from 'gifenc';
import { strToU8, zipSync } from 'fflate';

type GifencApi = {
  GIFEncoder: typeof gifencNs.GIFEncoder;
  applyPalette: typeof gifencNs.applyPalette;
  quantize: typeof gifencNs.quantize;
};

const gifencApi: GifencApi =
  typeof gifencNs.GIFEncoder === 'function'
    ? gifencNs
    : ((gifencNs as unknown as { default: GifencApi }).default);

const { GIFEncoder, applyPalette, quantize } = gifencApi;
import type {
  CanvasSettings,
  ExportSettings,
  FrameItem,
  PlaybackSettings,
} from '../types/studio';
import { renderFrameToExportCanvas } from './canvasRenderer.ts';

export interface ExportResult {
  blob: Blob;
  bytes: Uint8Array;
  filename: string;
  sizeBytes: number;
  frameCount: number;
  width: number;
  height: number;
}

export function getEffectiveFrameDelayMs(
  frame: FrameItem,
  playback: PlaybackSettings
): number {
  const raw = playback.useGlobalFps
    ? Math.round(1000 / Math.max(1, playback.fps))
    : frame.durationMs;
  // GIF89a centisecond unit = 10ms; browsers clamp < 20ms to 100ms, so floor at 20ms.
  return Math.max(20, Math.round(raw / 10) * 10);
}

/**
 * Encodes a single RGBA buffer into an indexed pixel array + RGB palette.
 * Guarantees:
 * - Zero alpha bleeding into dark colors (transparent index 0 strictly separated).
 * - Exact lossless palette when unique opaque colors <= maxOpaqueColors (ideal for pixel art).
 * - Clean PnnQuant fallback for rich gradients / AI-rendered artwork.
 */
export function quantizeFrameRgba(
  rgba: Uint8ClampedArray,
  pixelCount: number,
  transparentBg: boolean,
  alphaThreshold: number,
  quality: ExportSettings['gifQuality']
): {
  indices: Uint8Array;
  palette: PaletteColor[];
  hasTransparent: boolean;
  transparentIndex: number;
} {
  const indices = new Uint8Array(pixelCount);
  const opaquePixelPositions: number[] = [];
  const uniqueColorMap = new Map<number, number>();
  const uniqueColors: PaletteColor[] = [];
  const maxOpaqueColors = transparentBg ? 255 : 256;
  let exceededExactLimit = false;
  let hasTransparent = false;

  for (let p = 0; p < pixelCount; p++) {
    const off = p * 4;
    const a = rgba[off + 3];

    if (transparentBg && a < alphaThreshold) {
      hasTransparent = true;
      continue;
    }

    opaquePixelPositions.push(p);

    if (!exceededExactLimit) {
      const r = rgba[off];
      const g = rgba[off + 1];
      const b = rgba[off + 2];
      const key = (r << 16) | (g << 8) | b;
      if (!uniqueColorMap.has(key)) {
        if (uniqueColors.length >= maxOpaqueColors) {
          exceededExactLimit = true;
        } else {
          uniqueColorMap.set(key, uniqueColors.length);
          uniqueColors.push([r, g, b]);
        }
      }
    }
  }

  // Edge case: completely transparent frame
  if (opaquePixelPositions.length === 0) {
    return {
      indices, // all zeros
      palette: [
        [0, 0, 0],
        [0, 0, 0],
      ],
      hasTransparent: true,
      transparentIndex: 0,
    };
  }

  const indexOffset = hasTransparent ? 1 : 0;

  // Fast & lossless exact palette path for pixel art (<= 255/256 unique colors)
  if (!exceededExactLimit) {
    const palette: PaletteColor[] = hasTransparent
      ? [[0, 0, 0], ...uniqueColors]
      : [...uniqueColors];
    // GIF color tables require at least 2 colors
    if (palette.length < 2) {
      palette.push([0, 0, 0]);
    }

    for (let i = 0; i < opaquePixelPositions.length; i++) {
      const p = opaquePixelPositions[i];
      const off = p * 4;
      const key = (rgba[off] << 16) | (rgba[off + 1] << 8) | rgba[off + 2];
      indices[p] = (uniqueColorMap.get(key) ?? 0) + indexOffset;
    }

    return {
      indices,
      palette,
      hasTransparent,
      transparentIndex: hasTransparent ? 0 : -1,
    };
  }

  // Quantization path for rich-color frames (> 255/256 colors)
  const opaqueRgba = new Uint8Array(opaquePixelPositions.length * 4);
  for (let i = 0; i < opaquePixelPositions.length; i++) {
    const srcOff = opaquePixelPositions[i] * 4;
    const dstOff = i * 4;
    opaqueRgba[dstOff] = rgba[srcOff];
    opaqueRgba[dstOff + 1] = rgba[srcOff + 1];
    opaqueRgba[dstOff + 2] = rgba[srcOff + 2];
    opaqueRgba[dstOff + 3] = 255;
  }

  const maxColors =
    quality === 'balanced'
      ? Math.min(192, maxOpaqueColors)
      : maxOpaqueColors;
  const quantFormat = quality === 'balanced' ? 'rgb444' : 'rgb565';

  const opaquePalette = quantize(opaqueRgba, maxColors, { format: quantFormat });
  const opaqueIndices = applyPalette(opaqueRgba, opaquePalette, quantFormat);

  const palette: PaletteColor[] = hasTransparent
    ? [[0, 0, 0], ...opaquePalette]
    : [...opaquePalette];
  if (palette.length < 2) {
    palette.push([0, 0, 0]);
  }

  for (let i = 0; i < opaquePixelPositions.length; i++) {
    indices[opaquePixelPositions[i]] = opaqueIndices[i] + indexOffset;
  }

  return {
    indices,
    palette,
    hasTransparent,
    transparentIndex: hasTransparent ? 0 : -1,
  };
}

export function encodeFramesToGifBytes(
  frames: FrameItem[],
  canvasSettings: CanvasSettings,
  playback: PlaybackSettings,
  exportSettings: ExportSettings
): { bytes: Uint8Array; width: number; height: number } {
  if (frames.length === 0) {
    throw new Error('没有可导出的动画帧');
  }

  const width = Math.max(1, Math.round(canvasSettings.width));
  const height = Math.max(1, Math.round(canvasSettings.height));
  const pixelCount = width * height;

  const gif = GIFEncoder();
  const repeat = playback.loop ? Math.max(0, Math.floor(exportSettings.gifLoopCount)) : -1;
  // dispose = 2 (Restore to Background) eliminates ghosting for transparent frames
  const dispose = exportSettings.gifDisposal === 'restore-bg' ? 2 : 1;

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    const exportCanvas = renderFrameToExportCanvas(frame, canvasSettings);
    const ctx = exportCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error(`无法读取第 ${i + 1} 帧像素数据`);
    }

    const imageData = ctx.getImageData(0, 0, width, height);
    const quantized = quantizeFrameRgba(
      imageData.data,
      pixelCount,
      canvasSettings.transparentBg,
      exportSettings.alphaThreshold,
      exportSettings.gifQuality
    );

    const delayMs = getEffectiveFrameDelayMs(frame, playback);

    gif.writeFrame(quantized.indices, width, height, {
      palette: quantized.palette,
      delay: delayMs,
      repeat: i === 0 ? repeat : undefined,
      transparent: quantized.hasTransparent,
      transparentIndex: quantized.hasTransparent ? quantized.transparentIndex : 0,
      dispose,
    });
  }

  gif.finish();
  const bytes = gif.bytes();
  return { bytes, width, height };
}

export async function exportGif(
  frames: FrameItem[],
  canvasSettings: CanvasSettings,
  playback: PlaybackSettings,
  exportSettings: ExportSettings
): Promise<ExportResult> {
  const { bytes, width, height } = encodeFramesToGifBytes(
    frames,
    canvasSettings,
    playback,
    exportSettings
  );
  const safeCopy = new Uint8Array(bytes);
  const blob = new Blob([safeCopy], { type: 'image/gif' });
  const prefix = sanitizeFilename(exportSettings.filenamePrefix || 'pixel-gif-studio');
  return {
    blob,
    bytes: safeCopy,
    filename: `${prefix}.gif`,
    sizeBytes: safeCopy.byteLength,
    frameCount: frames.length,
    width,
    height,
  };
}

async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('PNG 编码失败'));
    }, 'image/png');
  });
  const ab = await blob.arrayBuffer();
  return new Uint8Array(ab);
}

export async function exportPngZip(
  frames: FrameItem[],
  canvasSettings: CanvasSettings,
  playback: PlaybackSettings,
  exportSettings: ExportSettings
): Promise<ExportResult> {
  if (frames.length === 0) {
    throw new Error('没有可导出的动画帧');
  }

  const width = Math.max(1, Math.round(canvasSettings.width));
  const height = Math.max(1, Math.round(canvasSettings.height));
  const prefix = sanitizeFilename(exportSettings.filenamePrefix || 'pixel-gif-studio');

  const files: Record<string, Uint8Array> = {};
  const manifestFrames: Array<{
    index: number;
    file: string;
    name: string;
    durationMs: number;
  }> = [];

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    const exportCanvas = renderFrameToExportCanvas(frame, canvasSettings);
    const pngBytes = await canvasToPngBytes(exportCanvas);
    const fileName = `frame_${String(i + 1).padStart(3, '0')}.png`;
    files[fileName] = pngBytes;
    manifestFrames.push({
      index: i + 1,
      file: fileName,
      name: frame.name,
      durationMs: getEffectiveFrameDelayMs(frame, playback),
    });
  }

  const manifest = {
    generator: 'PIXEL GIF Studio V0.1 (PIXEL CAT LAB)',
    width,
    height,
    transparentBackground: canvasSettings.transparentBg,
    loop: playback.loop,
    fps: playback.useGlobalFps ? playback.fps : null,
    frameCount: frames.length,
    frames: manifestFrames,
  };
  files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));

  // Level 0 (store) for already-compressed PNG payloads: faster and lossless
  const zipBytes = zipSync(files, { level: 0 });
  const safeCopy = new Uint8Array(zipBytes);
  const blob = new Blob([safeCopy], { type: 'application/zip' });

  return {
    blob,
    bytes: safeCopy,
    filename: `${prefix}_frames.zip`,
    sizeBytes: safeCopy.byteLength,
    frameCount: frames.length,
    width,
    height,
  };
}

export async function exportSpriteSheet(
  frames: FrameItem[],
  canvasSettings: CanvasSettings,
  exportSettings: ExportSettings
): Promise<ExportResult> {
  if (frames.length === 0) {
    throw new Error('没有可导出的动画帧');
  }

  const frameW = Math.max(1, Math.round(canvasSettings.width));
  const frameH = Math.max(1, Math.round(canvasSettings.height));
  const cols = Math.max(1, Math.min(frames.length, Math.floor(exportSettings.sheetCols)));
  const rows = Math.ceil(frames.length / cols);
  const padding = Math.max(0, Math.floor(exportSettings.sheetPadding));

  const sheetW = cols * frameW + (cols - 1) * padding;
  const sheetH = rows * frameH + (rows - 1) * padding;

  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = sheetW;
  sheetCanvas.height = sheetH;
  const ctx = sheetCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('无法创建 Sprite Sheet 画布上下文');
  }

  ctx.imageSmoothingEnabled = !canvasSettings.pixelCrisp;
  ctx.clearRect(0, 0, sheetW, sheetH);
  if (!canvasSettings.transparentBg) {
    ctx.fillStyle = canvasSettings.bgColor;
    ctx.fillRect(0, 0, sheetW, sheetH);
  }

  for (let i = 0; i < frames.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const frameCanvas = renderFrameToExportCanvas(frames[i], canvasSettings);
    ctx.drawImage(frameCanvas, col * (frameW + padding), row * (frameH + padding));
  }

  const pngBytes = await canvasToPngBytes(sheetCanvas);
  const safeCopy = new Uint8Array(pngBytes);
  const blob = new Blob([safeCopy], { type: 'image/png' });
  const prefix = sanitizeFilename(exportSettings.filenamePrefix || 'pixel-gif-studio');

  return {
    blob,
    bytes: safeCopy,
    filename: `${prefix}_sheet_${cols}x${rows}.png`,
    sizeBytes: safeCopy.byteLength,
    frameCount: frames.length,
    width: sheetW,
    height: sheetH,
  };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function sanitizeFilename(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_\-\u4e00-\u9fa5]+/g, '_');
  return cleaned.replace(/^_+|_+$/g, '') || 'pixel-gif-studio';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
