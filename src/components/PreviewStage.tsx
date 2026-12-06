import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Scissors, Sparkles } from 'lucide-react';
import type {
  CanvasSettings,
  FrameItem,
  PlaybackSettings,
  PreviewSettings,
} from '../types/studio';
import { renderFrameToCanvas } from '../utils/canvasRenderer';
import { getEffectiveFrameDelayMs } from '../utils/exporters';

interface PreviewStageProps {
  frames: FrameItem[];
  currentIndex: number;
  isPlaying: boolean;
  canvasSettings: CanvasSettings;
  playback: PlaybackSettings;
  preview: PreviewSettings;
  onDropFiles: (files: File[]) => void;
  onImportImagesClick: () => void;
  onOpenSlicer: () => void;
  onLoadSample: () => void;
}

export function PreviewStage({
  frames,
  currentIndex,
  isPlaying,
  canvasSettings,
  playback,
  preview,
  onDropFiles,
  onImportImagesClick,
  onOpenSlicer,
  onLoadSample,
}: PreviewStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stageBounds, setStageBounds] = useState({ width: 640, height: 420 });
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setStageBounds({
        width: Math.max(200, rect.width - 96),
        height: Math.max(180, rect.height - 110),
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const currentFrame = frames[currentIndex] ?? null;
  const prevFrame =
    playback.onionSkin && !isPlaying && frames.length > 1
      ? frames[(currentIndex - 1 + frames.length) % frames.length]
      : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderFrameToCanvas(canvas, currentFrame, canvasSettings, {
      onionPrevFrame: prevFrame,
    });
  }, [currentFrame, prevFrame, canvasSettings]);

  // Compute display zoom
  const fitScale = Math.min(
    stageBounds.width / Math.max(1, canvasSettings.width),
    stageBounds.height / Math.max(1, canvasSettings.height),
    8
  );
  const effectiveScale = preview.autoFit
    ? Math.max(0.25, fitScale >= 1 ? Math.floor(fitScale * 2) / 2 : fitScale)
    : preview.zoom;

  const displayWidth = Math.max(1, Math.round(canvasSettings.width * effectiveScale));
  const displayHeight = Math.max(1, Math.round(canvasSettings.height * effectiveScale));
  const showGrid = preview.showPixelGrid && effectiveScale >= 4;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      onDropFiles(files);
    }
  };

  const activeDelayMs = currentFrame ? getEffectiveFrameDelayMs(currentFrame, playback) : 0;

  return (
    <main
      ref={stageRef}
      className={`preview-stage ${isDragOver ? 'drag-over' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      data-testid="preview-stage"
    >
      {frames.length === 0 ? (
        <div className="empty-stage-card">
          <span className="empty-stage-badge">PIXEL CAT LAB · WORKBENCH</span>
          <h2>拖入图片或切割精灵图开始创作</h2>
          <p>
            纯浏览器本地 Canvas 处理，支持 PNG / JPG / WebP 多帧序列与 Sprite Sheet
            自动行列切割，一键导出无重影透明 GIF、逐帧 PNG ZIP 与合并精灵图。
          </p>
          <div className="empty-stage-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={onImportImagesClick}
              data-testid="empty-import-images"
            >
              <ImagePlus size={14} />
              <span>导入多张图片</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={onOpenSlicer}
              data-testid="empty-open-slicer"
            >
              <Scissors size={14} />
              <span>切割 Sprite Sheet</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={onLoadSample}
              data-testid="empty-load-sample"
            >
              <Sparkles size={14} />
              <span>加载测试样例</span>
            </button>
          </div>
          <div className="asset-slot-note">
            PIXEL CAT 角色素材预留目录：public/assets/pixel-cat/（等待正式设定图）
          </div>
        </div>
      ) : (
        <div className="crt-monitor-frame">
          <div
            className={`canvas-viewport backdrop-${preview.backdrop}`}
            style={{ width: displayWidth, height: displayHeight }}
          >
            <canvas
              ref={canvasRef}
              className={`preview-canvas ${canvasSettings.pixelCrisp ? 'pixel-crisp' : ''}`}
              style={{ width: displayWidth, height: displayHeight }}
              data-testid="preview-canvas"
            />
            {showGrid && (
              <div
                className="pixel-grid-overlay"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
                  backgroundSize: `${effectiveScale}px ${effectiveScale}px`,
                }}
              />
            )}
            {preview.crtScanlines && <div className="crt-scanlines-overlay" />}
          </div>
        </div>
      )}

      {frames.length > 0 && (
        <div className="stage-hud">
          <div className="hud-badge">
            <span>
              画布{' '}
              <strong>
                {canvasSettings.width}×{canvasSettings.height}
              </strong>
            </span>
            <span>·</span>
            <span>
              帧{' '}
              <strong>
                {currentIndex + 1}/{frames.length}
              </strong>
            </span>
            <span>·</span>
            <span>
              时长 <strong>{activeDelayMs}ms</strong>
            </span>
            <span>·</span>
            <span>
              背景 <strong>{canvasSettings.transparentBg ? '透明' : canvasSettings.bgColor}</strong>
            </span>
          </div>

          <div className="hud-badge">
            <span>
              缩放 <strong>{Math.round(effectiveScale * 100)}%</strong>
            </span>
            <span>·</span>
            <span>{isPlaying ? 'PLAYING' : 'PAUSED'}</span>
          </div>
        </div>
      )}
    </main>
  );
}
