import {
  ArrowLeftRight,
  Contrast,
  Copy,
  Grid,
  ImagePlus,
  Layers,
  Maximize2,
  Scissors,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PreviewBackdrop, PreviewSettings } from '../types/studio';

interface LeftToolbarProps {
  hasFrames: boolean;
  preview: PreviewSettings;
  onionSkin: boolean;
  onImportImagesClick: () => void;
  onOpenSlicer: () => void;
  onLoadSample: () => void;
  onDuplicateSelected: () => void;
  onReverseFrames: () => void;
  onClearAll: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
  onCycleBackdrop: () => void;
  onTogglePixelGrid: () => void;
  onToggleOnionSkin: () => void;
}

const BACKDROP_LABELS: Record<PreviewBackdrop, string> = {
  checker: '棋盘格',
  dark: '纯黑底',
  light: '亮白底',
  'crt-green': 'CRT绿',
};

export function LeftToolbar({
  hasFrames,
  preview,
  onionSkin,
  onImportImagesClick,
  onOpenSlicer,
  onLoadSample,
  onDuplicateSelected,
  onReverseFrames,
  onClearAll,
  onZoomIn,
  onZoomOut,
  onZoomFit,
  onCycleBackdrop,
  onTogglePixelGrid,
  onToggleOnionSkin,
}: LeftToolbarProps) {
  return (
    <aside className="left-toolbar" aria-label="工具栏">
      <button
        type="button"
        className="tool-btn"
        onClick={onImportImagesClick}
        title="导入多张 PNG / JPG / WebP 图片作为动画帧"
        data-testid="tool-import-images"
      >
        <ImagePlus size={18} />
        <span>导入帧</span>
      </button>

      <button
        type="button"
        className="tool-btn"
        onClick={onOpenSlicer}
        title="导入并按行列切割 Sprite Sheet 精灵图"
        data-testid="tool-open-slicer"
      >
        <Scissors size={18} />
        <span>切精灵图</span>
      </button>

      <button
        type="button"
        className="tool-btn"
        onClick={onLoadSample}
        title="加载内置 8 帧透明几何测试动画"
        data-testid="tool-load-sample"
      >
        <Sparkles size={18} />
        <span>测试样例</span>
      </button>

      <div className="tool-divider" />

      <button
        type="button"
        className="tool-btn"
        disabled={!hasFrames}
        onClick={onDuplicateSelected}
        title="复制当前选中帧"
        data-testid="tool-duplicate-frame"
      >
        <Copy size={17} />
        <span>复制帧</span>
      </button>

      <button
        type="button"
        className="tool-btn"
        disabled={!hasFrames}
        onClick={onReverseFrames}
        title="反转全部动画帧顺序"
        data-testid="tool-reverse-frames"
      >
        <ArrowLeftRight size={17} />
        <span>倒序</span>
      </button>

      <button
        type="button"
        className="tool-btn"
        disabled={!hasFrames}
        onClick={onClearAll}
        title="清空全部动画帧"
        data-testid="tool-clear-all"
      >
        <Trash2 size={17} />
        <span>清空</span>
      </button>

      <div className="tool-divider" />

      <button
        type="button"
        className="tool-btn"
        disabled={!hasFrames}
        onClick={onZoomIn}
        title="放大预览"
      >
        <ZoomIn size={17} />
        <span>放大</span>
      </button>

      <button
        type="button"
        className="tool-btn"
        disabled={!hasFrames}
        onClick={onZoomOut}
        title="缩小预览"
      >
        <ZoomOut size={17} />
        <span>缩小</span>
      </button>

      <button
        type="button"
        className={`tool-btn ${preview.autoFit ? 'active' : ''}`}
        disabled={!hasFrames}
        onClick={onZoomFit}
        title="自适应画布预览尺寸"
      >
        <Maximize2 size={17} />
        <span>适配</span>
      </button>

      <div className="tool-divider" />

      <button
        type="button"
        className="tool-btn"
        onClick={onCycleBackdrop}
        title={`切换透明背景预览底纹（当前：${BACKDROP_LABELS[preview.backdrop]}）`}
        data-testid="tool-cycle-backdrop"
      >
        <Contrast size={17} />
        <span>{BACKDROP_LABELS[preview.backdrop]}</span>
      </button>

      <button
        type="button"
        className={`tool-btn ${preview.showPixelGrid ? 'active' : ''}`}
        disabled={!hasFrames}
        onClick={onTogglePixelGrid}
        title="显示像素网格辅助线（高倍率缩放时可见）"
      >
        <Grid size={17} />
        <span>像素格</span>
      </button>

      <button
        type="button"
        className={`tool-btn ${onionSkin ? 'active' : ''}`}
        disabled={!hasFrames}
        onClick={onToggleOnionSkin}
        title="洋葱皮：半透明叠加前一帧，仅用于预览对齐（不会写入导出文件）"
      >
        <Layers size={17} />
        <span>洋葱皮</span>
      </button>
    </aside>
  );
}
