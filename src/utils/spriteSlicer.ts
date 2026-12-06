import type { FrameItem, SpriteSheetConfig } from '../types/studio';
import { createFrameFromCanvas } from './imageLoader.ts';

export interface SliceRect {
  index: number;
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SliceGridResult {
  tileWidth: number;
  tileHeight: number;
  rects: SliceRect[];
  valid: boolean;
  error?: string;
}

export function computeSliceGrid(
  imgWidth: number,
  imgHeight: number,
  config: SpriteSheetConfig
): SliceGridResult {
  const rows = Math.max(1, Math.floor(config.rows));
  const cols = Math.max(1, Math.floor(config.cols));
  const marginX = Math.max(0, Math.floor(config.marginX));
  const marginY = Math.max(0, Math.floor(config.marginY));
  const spacingX = Math.max(0, Math.floor(config.spacingX));
  const spacingY = Math.max(0, Math.floor(config.spacingY));

  const usableW = imgWidth - marginX * 2 - spacingX * (cols - 1);
  const usableH = imgHeight - marginY * 2 - spacingY * (rows - 1);

  const tileWidth = Math.floor(usableW / cols);
  const tileHeight = Math.floor(usableH / rows);

  if (tileWidth < 1 || tileHeight < 1) {
    return {
      tileWidth: Math.max(0, tileWidth),
      tileHeight: Math.max(0, tileHeight),
      rects: [],
      valid: false,
      error: '行列数、边距或间距超出原图尺寸，无法切割有效帧。',
    };
  }

  const rects: SliceRect[] = [];
  let idx = 0;

  if (config.order === 'row-major') {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        idx += 1;
        rects.push({
          index: idx,
          row: r,
          col: c,
          x: marginX + c * (tileWidth + spacingX),
          y: marginY + r * (tileHeight + spacingY),
          width: tileWidth,
          height: tileHeight,
        });
      }
    }
  } else {
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        idx += 1;
        rects.push({
          index: idx,
          row: r,
          col: c,
          x: marginX + c * (tileWidth + spacingX),
          y: marginY + r * (tileHeight + spacingY),
          width: tileWidth,
          height: tileHeight,
        });
      }
    }
  }

  return {
    tileWidth,
    tileHeight,
    rects,
    valid: true,
  };
}

export function isCanvasCompletelyTransparent(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 0) return false;
  }
  return true;
}

export function sliceSpriteSheet(
  sourceCanvas: HTMLCanvasElement,
  config: SpriteSheetConfig,
  baseName: string,
  defaultDurationMs: number
): { frames: FrameItem[]; tileWidth: number; tileHeight: number; skippedCount: number } {
  const grid = computeSliceGrid(sourceCanvas.width, sourceCanvas.height, config);
  if (!grid.valid) {
    throw new Error(grid.error || '精灵图切割参数无效');
  }

  const frames: FrameItem[] = [];
  let skippedCount = 0;

  for (const rect of grid.rects) {
    const tile = document.createElement('canvas');
    tile.width = rect.width;
    tile.height = rect.height;
    const ctx = tile.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('无法创建切割画布上下文');
    }
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.drawImage(
      sourceCanvas,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      0,
      0,
      rect.width,
      rect.height
    );

    if (config.skipEmpty && isCanvasCompletelyTransparent(tile)) {
      skippedCount += 1;
      continue;
    }

    frames.push(
      createFrameFromCanvas(
        tile,
        `${baseName}_r${rect.row + 1}c${rect.col + 1}`,
        defaultDurationMs
      )
    );
  }

  return {
    frames,
    tileWidth: grid.tileWidth,
    tileHeight: grid.tileHeight,
    skippedCount,
  };
}
