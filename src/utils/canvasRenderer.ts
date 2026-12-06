import type { CanvasSettings, FitMode, FrameItem } from '../types/studio';

export interface DrawRect {
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

export function computeDrawRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  fitMode: FitMode
): DrawRect {
  if (fitMode === 'stretch') {
    return { dx: 0, dy: 0, dw: dstW, dh: dstH };
  }

  if (fitMode === 'center') {
    const dx = Math.round((dstW - srcW) / 2);
    const dy = Math.round((dstH - srcH) / 2);
    return { dx, dy, dw: srcW, dh: srcH };
  }

  const scaleX = dstW / Math.max(1, srcW);
  const scaleY = dstH / Math.max(1, srcH);
  const scale = fitMode === 'cover' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);

  const dw = Math.max(1, Math.round(srcW * scale));
  const dh = Math.max(1, Math.round(srcH * scale));
  const dx = Math.round((dstW - dw) / 2);
  const dy = Math.round((dstH - dh) / 2);
  return { dx, dy, dw, dh };
}

/**
 * Renders a frame onto a target canvas with strict clearRect to prevent any ghosting.
 */
export function renderFrameToCanvas(
  targetCanvas: HTMLCanvasElement,
  frame: FrameItem | null,
  settings: CanvasSettings,
  options?: { onionPrevFrame?: FrameItem | null }
): void {
  const width = Math.max(1, Math.round(settings.width));
  const height = Math.max(1, Math.round(settings.height));

  if (targetCanvas.width !== width) targetCanvas.width = width;
  if (targetCanvas.height !== height) targetCanvas.height = height;

  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  // Always clear full buffer before every frame to guarantee zero ghosting
  ctx.clearRect(0, 0, width, height);

  if (!settings.transparentBg) {
    ctx.fillStyle = settings.bgColor;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.imageSmoothingEnabled = !settings.pixelCrisp;
  if (!settings.pixelCrisp) {
    ctx.imageSmoothingQuality = 'high';
  }

  if (options?.onionPrevFrame) {
    const prev = options.onionPrevFrame;
    const prevRect = computeDrawRect(prev.width, prev.height, width, height, settings.fitMode);
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.drawImage(prev.canvas, prevRect.dx, prevRect.dy, prevRect.dw, prevRect.dh);
    ctx.restore();
  }

  if (frame) {
    const rect = computeDrawRect(frame.width, frame.height, width, height, settings.fitMode);
    ctx.drawImage(frame.canvas, rect.dx, rect.dy, rect.dw, rect.dh);
  }
}

/**
 * Creates a fresh isolated export canvas for a single frame (never includes preview UI helpers).
 */
export function renderFrameToExportCanvas(
  frame: FrameItem,
  settings: CanvasSettings
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(settings.width));
  canvas.height = Math.max(1, Math.round(settings.height));
  renderFrameToCanvas(canvas, frame, settings);
  return canvas;
}
