export type FitMode = 'contain' | 'cover' | 'center' | 'stretch';
export type PreviewBackdrop = 'checker' | 'dark' | 'light' | 'crt-green';
export type GifDisposalMode = 'restore-bg' | 'keep';
export type GifQualityPreset = 'crisp-pixel' | 'balanced' | 'high';
export type SliceOrder = 'row-major' | 'col-major';

export interface FrameItem {
  id: string;
  name: string;
  width: number;
  height: number;
  durationMs: number;
  /** Crisp source canvas holding unmodified RGBA pixels for this frame */
  canvas: HTMLCanvasElement;
  /** Thumbnail data URL for lightweight timeline rendering */
  thumbnailUrl: string;
}

export interface CanvasSettings {
  width: number;
  height: number;
  fitMode: FitMode;
  transparentBg: boolean;
  bgColor: string;
  pixelCrisp: boolean;
}

export interface PlaybackSettings {
  fps: number;
  useGlobalFps: boolean;
  loop: boolean;
  onionSkin: boolean;
}

export interface PreviewSettings {
  zoom: number;
  autoFit: boolean;
  backdrop: PreviewBackdrop;
  showPixelGrid: boolean;
  crtScanlines: boolean;
}

export interface ExportSettings {
  gifLoopCount: number; // 0 = infinite
  gifDisposal: GifDisposalMode;
  gifQuality: GifQualityPreset;
  alphaThreshold: number; // 1..254, pixels with alpha < threshold become transparent
  sheetCols: number;
  sheetPadding: number;
  filenamePrefix: string;
}

export interface SpriteSheetConfig {
  rows: number;
  cols: number;
  marginX: number;
  marginY: number;
  spacingX: number;
  spacingY: number;
  order: SliceOrder;
  skipEmpty: boolean;
  importMode: 'replace' | 'append';
}

export interface ExportRecord {
  type: 'gif' | 'zip' | 'sheet';
  filename: string;
  sizeBytes: number;
  frameCount: number;
  dimensions: string;
  timestamp: string;
}
