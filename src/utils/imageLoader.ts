import type { FrameItem } from '../types/studio';

const ACCEPTED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ACCEPTED_EXTENSIONS = /\.(png|jpe?g|webp)$/i;

let frameCounter = 0;

export function generateFrameId(): string {
  frameCounter += 1;
  return `frm_${Date.now().toString(36)}_${frameCounter.toString(36)}`;
}

export function isSupportedImageFile(file: File): boolean {
  if (file.type && ACCEPTED_MIME_TYPES.has(file.type.toLowerCase())) {
    return true;
  }
  return ACCEPTED_EXTENSIONS.test(file.name);
}

export function createThumbnailUrl(canvas: HTMLCanvasElement, maxSize = 96): string {
  const scale = Math.min(1, maxSize / Math.max(canvas.width, canvas.height, 1));
  const thumbW = Math.max(1, Math.round(canvas.width * scale));
  const thumbH = Math.max(1, Math.round(canvas.height * scale));
  const thumb = document.createElement('canvas');
  thumb.width = thumbW;
  thumb.height = thumbH;
  const ctx = thumb.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, thumbW, thumbH);
    ctx.drawImage(canvas, 0, 0, thumbW, thumbH);
  }
  return thumb.toDataURL('image/png');
}

export function createFrameFromCanvas(
  canvas: HTMLCanvasElement,
  name: string,
  durationMs: number
): FrameItem {
  return {
    id: generateFrameId(),
    name,
    width: canvas.width,
    height: canvas.height,
    durationMs: Math.max(20, Math.round(durationMs)),
    canvas,
    thumbnailUrl: createThumbnailUrl(canvas),
  };
}

export function cloneFrame(frame: FrameItem): FrameItem {
  const copyCanvas = document.createElement('canvas');
  copyCanvas.width = frame.width;
  copyCanvas.height = frame.height;
  const ctx = copyCanvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, copyCanvas.width, copyCanvas.height);
    ctx.drawImage(frame.canvas, 0, 0);
  }
  return {
    id: generateFrameId(),
    name: `${frame.name} (copy)`,
    width: frame.width,
    height: frame.height,
    durationMs: frame.durationMs,
    canvas: copyCanvas,
    thumbnailUrl: frame.thumbnailUrl,
  };
}

export async function loadImageFileToCanvas(file: File): Promise<{
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  name: string;
}> {
  if (!isSupportedImageFile(file)) {
    throw new Error(`不支持的文件格式：${file.name}（仅支持 PNG、JPG、WebP）`);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`无法解码图片：${file.name}`));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (width <= 0 || height <= 0) {
      throw new Error(`图片尺寸无效：${file.name}`);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('无法创建 2D Canvas 上下文');
    }
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const baseName = file.name.replace(/\.[^.]+$/, '');
    return { canvas, width, height, name: baseName };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function loadMultipleFilesAsFrames(
  files: File[],
  defaultDurationMs: number
): Promise<{ frames: FrameItem[]; errors: string[] }> {
  const sorted = [...files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  );
  const frames: FrameItem[] = [];
  const errors: string[] = [];

  for (const file of sorted) {
    try {
      const loaded = await loadImageFileToCanvas(file);
      frames.push(createFrameFromCanvas(loaded.canvas, loaded.name, defaultDurationMs));
    } catch (err) {
      errors.push(err instanceof Error ? err.message : `导入失败: ${file.name}`);
    }
  }

  return { frames, errors };
}

/**
 * Generates an 8-frame transparent 64x64 geometric pixel-art test animation
 * (CRT Pulse Crystal — purely abstract geometric test asset, does NOT invent PIXEL CAT mascot art).
 */
export function createGeometricSampleFrames(defaultDurationMs = 100): FrameItem[] {
  const size = 64;
  const total = 8;
  const frames: FrameItem[] = [];

  for (let i = 0; i < total; i++) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, size, size);

    const phase = (i / total) * Math.PI * 2;
    const bounceY = Math.round(Math.sin(phase) * 5);
    const cx = 32;
    const cy = 32 + bounceY;

    // Ground shadow (scales inversely with height)
    const shadowHalfW = Math.max(6, 12 - Math.round((bounceY + 5) * 0.4));
    ctx.fillStyle = '#26242a';
    ctx.fillRect(cx - shadowHalfW, 54, shadowHalfW * 2, 3);
    ctx.fillRect(cx - shadowHalfW + 2, 53, (shadowHalfW - 2) * 2, 1);

    // Outer pixel diamond (cream white border)
    const r = 14;
    for (let dy = -r; dy <= r; dy++) {
      const span = r - Math.abs(dy);
      for (let dx = -span; dx <= span; dx++) {
        const dist = Math.abs(dx) + Math.abs(dy);
        if (dist === r || dist === r - 1) {
          ctx.fillStyle = '#f4eee4';
        } else if (dx < 0 && dy < 0) {
          ctx.fillStyle = '#ff7b47';
        } else if (dx > 0 && dy > 0) {
          ctx.fillStyle = '#c4320d';
        } else {
          ctx.fillStyle = '#ff4d1a';
        }
        ctx.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }

    // Inner core pulse (moves/blinks every frame so frame order is unmistakably clear)
    const coreSize = i % 2 === 0 ? 4 : 6;
    ctx.fillStyle = '#fff5d6';
    ctx.fillRect(cx - coreSize / 2, cy - coreSize / 2, coreSize, coreSize);

    // Orbiting pixel spark (strictly tracks 0..7 clockwise to test frame sequence & ghosting!)
    const orbitR = 22;
    const ox = Math.round(32 + Math.cos(phase - Math.PI / 2) * orbitR);
    const oy = Math.round(32 + Math.sin(phase - Math.PI / 2) * orbitR);
    ctx.fillStyle = '#f2a93b';
    ctx.fillRect(ox - 2, oy - 2, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox - 1, oy - 1, 2, 2);

    frames.push(
      createFrameFromCanvas(
        canvas,
        `sample_${String(i + 1).padStart(2, '0')}`,
        defaultDurationMs
      )
    );
  }

  return frames;
}

/**
 * Generates a 4x2 (256x128) transparent Sprite Sheet built from the 8 geometric sample frames.
 */
export function createSampleSpriteSheetCanvas(): HTMLCanvasElement {
  const frames = createGeometricSampleFrames(100);
  const cols = 4;
  const rows = 2;
  const cellW = 64;
  const cellH = 64;

  const sheet = document.createElement('canvas');
  sheet.width = cols * cellW;
  sheet.height = rows * cellH;
  const ctx = sheet.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, sheet.width, sheet.height);

  frames.forEach((f, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    ctx.drawImage(f.canvas, col * cellW, row * cellH);
  });

  return sheet;
}
