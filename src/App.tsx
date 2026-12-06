import { useCallback, useEffect, useRef, useState } from 'react';
import { LeftToolbar } from './components/LeftToolbar';
import { PreviewStage } from './components/PreviewStage';
import { RightInspector } from './components/RightInspector';
import { SpriteSheetModal } from './components/SpriteSheetModal';
import { TimelineBar } from './components/TimelineBar';
import { TopHeader } from './components/TopHeader';
import type {
  CanvasSettings,
  ExportRecord,
  ExportSettings,
  FrameItem,
  PlaybackSettings,
  PreviewBackdrop,
  PreviewSettings,
} from './types/studio';
import {
  exportGif,
  exportPngZip,
  exportSpriteSheet,
  formatBytes,
  getEffectiveFrameDelayMs,
  triggerBlobDownload,
} from './utils/exporters';
import {
  cloneFrame,
  createGeometricSampleFrames,
  loadMultipleFilesAsFrames,
} from './utils/imageLoader';

const BACKDROP_CYCLE: PreviewBackdrop[] = ['checker', 'dark', 'light', 'crt-green'];

function formatNowTime(): string {
  return new Date().toLocaleTimeString('zh-CN', { hour12: false });
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [frames, setFrames] = useState<FrameItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const currentIndexRef = useRef(0);
  currentIndexRef.current = frames.length > 0 ? Math.min(currentIndex, frames.length - 1) : 0;
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSlicerOpen, setIsSlicerOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const [canvasSettings, setCanvasSettings] = useState<CanvasSettings>({
    width: 64,
    height: 64,
    fitMode: 'contain',
    transparentBg: true,
    bgColor: '#0e0e11',
    pixelCrisp: true,
  });

  const [playback, setPlayback] = useState<PlaybackSettings>({
    fps: 10,
    useGlobalFps: true,
    loop: true,
    onionSkin: false,
  });

  const [preview, setPreview] = useState<PreviewSettings>({
    zoom: 4,
    autoFit: true,
    backdrop: 'checker',
    showPixelGrid: false,
    crtScanlines: true,
  });

  const [exportSettings, setExportSettings] = useState<ExportSettings>({
    gifLoopCount: 0,
    gifDisposal: 'restore-bg',
    gifQuality: 'crisp-pixel',
    alphaThreshold: 128,
    sheetCols: 4,
    sheetPadding: 0,
    filenamePrefix: 'pixel-cat-anim',
  });

  const [lastExport, setLastExport] = useState<ExportRecord | null>(null);
  const [exportedGifPreviewUrl, setExportedGifPreviewUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Clean up exported GIF preview ObjectURL on unmount or update
  useEffect(() => {
    return () => {
      if (exportedGifPreviewUrl) {
        URL.revokeObjectURL(exportedGifPreviewUrl);
      }
    };
  }, [exportedGifPreviewUrl]);

  // Keep currentIndex valid when frames array changes
  const safeIndex = frames.length > 0 ? Math.min(currentIndex, frames.length - 1) : 0;
  useEffect(() => {
    if (safeIndex !== currentIndex) {
      setCurrentIndex(safeIndex);
    }
    if (frames.length <= 1 && isPlaying) {
      setIsPlaying(false);
    }
  }, [safeIndex, currentIndex, frames.length, isPlaying]);

  // Drift-compensated animation playback loop (respects global FPS or per-frame durationMs)
  useEffect(() => {
    if (!isPlaying || frames.length <= 1) return;

    let rafId = 0;
    let lastTimestamp = performance.now();
    let elapsed = 0;
    let activeIdx = currentIndexRef.current;

    const tick = (now: number) => {
      const dt = Math.min(250, now - lastTimestamp);
      lastTimestamp = now;
      elapsed += dt;

      const currentFrame = frames[activeIdx];
      const frameDelay = currentFrame
        ? getEffectiveFrameDelayMs(currentFrame, playback)
        : 100;

      if (elapsed >= frameDelay) {
        elapsed -= frameDelay;
        if (activeIdx + 1 < frames.length) {
          activeIdx += 1;
          currentIndexRef.current = activeIdx;
          setCurrentIndex(activeIdx);
        } else if (playback.loop) {
          activeIdx = 0;
          currentIndexRef.current = 0;
          setCurrentIndex(0);
        } else {
          setIsPlaying(false);
          return;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, frames, playback]);

  // Keyboard shortcuts (Space: play/pause, Left/Right: step frame)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSlicerOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space' && frames.length > 0) {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (e.code === 'ArrowLeft' && frames.length > 0) {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentIndex((prev) => (prev - 1 + frames.length) % frames.length);
      } else if (e.code === 'ArrowRight' && frames.length > 0) {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentIndex((prev) => (prev + 1) % frames.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [frames.length, isSlicerOpen]);

  const defaultFrameDuration = Math.max(20, Math.round(1000 / Math.max(1, playback.fps) / 10) * 10);

  const handleImportFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      const { frames: imported, errors } = await loadMultipleFilesAsFrames(
        files,
        defaultFrameDuration
      );

      if (imported.length > 0) {
        setFrames((prev) => {
          const wasEmpty = prev.length === 0;
          if (wasEmpty) {
            setCanvasSettings((cs) => ({
              ...cs,
              width: imported[0].width,
              height: imported[0].height,
            }));
          }
          return [...prev, ...imported];
        });
        showToast(
          errors.length > 0
            ? `已导入 ${imported.length} 帧（跳过 ${errors.length} 个不支持文件）`
            : `已导入 ${imported.length} 帧动画素材`
        );
      } else if (errors.length > 0) {
        showToast(errors[0], true);
      }
    },
    [defaultFrameDuration, showToast]
  );

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    void handleImportFiles(selected);
  };

  const handleLoadSample = () => {
    setIsPlaying(false);
    const sample = createGeometricSampleFrames(defaultFrameDuration);
    setFrames(sample);
    setCurrentIndex(0);
    setCanvasSettings((prev) => ({
      ...prev,
      width: 64,
      height: 64,
      transparentBg: true,
      pixelCrisp: true,
    }));
    showToast('已加载 8 帧透明几何像素测试动画 (64×64)');
  };

  const handleSlicerImport = (
    slicedFrames: FrameItem[],
    meta: {
      tileWidth: number;
      tileHeight: number;
      importMode: 'replace' | 'append';
      skippedCount: number;
    }
  ) => {
    setIsPlaying(false);
    setFrames((prev) => {
      const next = meta.importMode === 'replace' ? slicedFrames : [...prev, ...slicedFrames];
      if (meta.importMode === 'replace' || prev.length === 0) {
        setCanvasSettings((cs) => ({
          ...cs,
          width: meta.tileWidth,
          height: meta.tileHeight,
        }));
        setCurrentIndex(0);
      }
      return next;
    });
    setIsSlicerOpen(false);
    const skipText = meta.skippedCount > 0 ? `，已跳过 ${meta.skippedCount} 个空帧` : '';
    showToast(
      `Sprite Sheet 切割成功：导入 ${slicedFrames.length} 帧 (${meta.tileWidth}×${meta.tileHeight}${skipText})`
    );
  };

  const handleMoveFrame = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= frames.length ||
      toIndex >= frames.length
    ) {
      return;
    }
    setFrames((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
    setCurrentIndex(toIndex);
  };

  const handleDuplicateFrame = (index: number) => {
    const target = frames[index];
    if (!target) return;
    const copy = cloneFrame(target);
    setFrames((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
    setCurrentIndex(index + 1);
    showToast(`已复制第 #${String(index + 1).padStart(2, '0')} 帧`);
  };

  const handleDeleteFrame = (index: number) => {
    setFrames((prev) => prev.filter((_, idx) => idx !== index));
    setCurrentIndex((prev) => {
      if (index < prev) return prev - 1;
      return Math.max(0, Math.min(prev, frames.length - 2));
    });
  };

  const handleReverseFrames = () => {
    if (frames.length <= 1) return;
    setFrames((prev) => [...prev].reverse());
    setCurrentIndex(0);
    showToast('已反转全部动画帧顺序');
  };

  const handleClearAll = () => {
    setIsPlaying(false);
    setFrames([]);
    setCurrentIndex(0);
    setLastExport(null);
    setExportedGifPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    showToast('已清空时间轴');
  };

  const handleExportGif = async () => {
    if (frames.length === 0 || isExporting) return;
    setIsExporting(true);
    try {
      const res = await exportGif(frames, canvasSettings, playback, exportSettings);
      triggerBlobDownload(res.blob, res.filename);
      const previewUrl = URL.createObjectURL(res.blob);
      setExportedGifPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return previewUrl;
      });
      setLastExport({
        type: 'gif',
        filename: res.filename,
        sizeBytes: res.sizeBytes,
        frameCount: res.frameCount,
        dimensions: `${res.width}×${res.height}`,
        timestamp: formatNowTime(),
      });
      showToast(`GIF 导出完成：${res.filename} (${formatBytes(res.sizeBytes)})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'GIF 导出失败', true);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportZip = async () => {
    if (frames.length === 0 || isExporting) return;
    setIsExporting(true);
    try {
      const res = await exportPngZip(frames, canvasSettings, playback, exportSettings);
      triggerBlobDownload(res.blob, res.filename);
      setLastExport({
        type: 'zip',
        filename: res.filename,
        sizeBytes: res.sizeBytes,
        frameCount: res.frameCount,
        dimensions: `${res.width}×${res.height}`,
        timestamp: formatNowTime(),
      });
      showToast(`PNG 序列 ZIP 导出完成：${res.filename} (${formatBytes(res.sizeBytes)})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ZIP 导出失败', true);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSpriteSheet = async () => {
    if (frames.length === 0 || isExporting) return;
    setIsExporting(true);
    try {
      const res = await exportSpriteSheet(frames, canvasSettings, exportSettings);
      triggerBlobDownload(res.blob, res.filename);
      setLastExport({
        type: 'sheet',
        filename: res.filename,
        sizeBytes: res.sizeBytes,
        frameCount: res.frameCount,
        dimensions: `${res.width}×${res.height}`,
        timestamp: formatNowTime(),
      });
      showToast(`Sprite Sheet 导出完成：${res.filename} (${formatBytes(res.sizeBytes)})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sprite Sheet 导出失败', true);
    } finally {
      setIsExporting(false);
    }
  };

  const selectedFrame = frames[safeIndex] ?? null;

  return (
    <div className="studio-shell">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="sr-only"
        onChange={handleFileInputChange}
        data-testid="global-file-input"
      />

      <TopHeader
        frameCount={frames.length}
        canvasSettings={canvasSettings}
        crtScanlines={preview.crtScanlines}
        isExporting={isExporting}
        onToggleCrt={() =>
          setPreview((p) => ({ ...p, crtScanlines: !p.crtScanlines }))
        }
        onQuickExportGif={() => void handleExportGif()}
      />

      <div className="studio-workspace">
        <LeftToolbar
          hasFrames={frames.length > 0}
          preview={preview}
          onionSkin={playback.onionSkin}
          onImportImagesClick={() => fileInputRef.current?.click()}
          onOpenSlicer={() => setIsSlicerOpen(true)}
          onLoadSample={handleLoadSample}
          onDuplicateSelected={() => handleDuplicateFrame(safeIndex)}
          onReverseFrames={handleReverseFrames}
          onClearAll={handleClearAll}
          onZoomIn={() =>
            setPreview((p) => ({
              ...p,
              autoFit: false,
              zoom: Math.min(12, Math.round((p.zoom + 1) * 2) / 2),
            }))
          }
          onZoomOut={() =>
            setPreview((p) => ({
              ...p,
              autoFit: false,
              zoom: Math.max(0.5, Math.round((p.zoom - 1) * 2) / 2),
            }))
          }
          onZoomFit={() => setPreview((p) => ({ ...p, autoFit: true }))}
          onCycleBackdrop={() =>
            setPreview((p) => {
              const idx = BACKDROP_CYCLE.indexOf(p.backdrop);
              return {
                ...p,
                backdrop: BACKDROP_CYCLE[(idx + 1) % BACKDROP_CYCLE.length],
              };
            })
          }
          onTogglePixelGrid={() =>
            setPreview((p) => ({ ...p, showPixelGrid: !p.showPixelGrid }))
          }
          onToggleOnionSkin={() =>
            setPlayback((p) => ({ ...p, onionSkin: !p.onionSkin }))
          }
        />

        <PreviewStage
          frames={frames}
          currentIndex={safeIndex}
          isPlaying={isPlaying}
          canvasSettings={canvasSettings}
          playback={playback}
          preview={preview}
          onDropFiles={(files) => void handleImportFiles(files)}
          onImportImagesClick={() => fileInputRef.current?.click()}
          onOpenSlicer={() => setIsSlicerOpen(true)}
          onLoadSample={handleLoadSample}
        />

        <RightInspector
          frames={frames}
          selectedFrame={selectedFrame}
          canvasSettings={canvasSettings}
          playback={playback}
          exportSettings={exportSettings}
          isExporting={isExporting}
          lastExport={lastExport}
          exportedGifPreviewUrl={exportedGifPreviewUrl}
          onUpdateCanvas={(patch) =>
            setCanvasSettings((prev) => ({ ...prev, ...patch }))
          }
          onMatchFirstFrameSize={() => {
            if (frames[0]) {
              setCanvasSettings((prev) => ({
                ...prev,
                width: frames[0].width,
                height: frames[0].height,
              }));
              showToast(`画布已匹配首帧尺寸：${frames[0].width}×${frames[0].height}`);
            }
          }}
          onUpdatePlayback={(patch) =>
            setPlayback((prev) => ({ ...prev, ...patch }))
          }
          onUpdateSelectedDuration={(durationMs) => {
            setFrames((prev) =>
              prev.map((f, idx) =>
                idx === safeIndex ? { ...f, durationMs } : f
              )
            );
          }}
          onApplyDurationToAll={(durationMs) => {
            setFrames((prev) => prev.map((f) => ({ ...f, durationMs })));
            showToast(`已将全部 ${frames.length} 帧时长设为 ${durationMs}ms`);
          }}
          onUpdateExport={(patch) =>
            setExportSettings((prev) => ({ ...prev, ...patch }))
          }
          onExportGif={() => void handleExportGif()}
          onExportZip={() => void handleExportZip()}
          onExportSpriteSheet={() => void handleExportSpriteSheet()}
        />
      </div>

      <TimelineBar
        frames={frames}
        currentIndex={safeIndex}
        isPlaying={isPlaying}
        playback={playback}
        onSelectFrame={(idx) => {
          setIsPlaying(false);
          setCurrentIndex(idx);
        }}
        onTogglePlay={() => setIsPlaying((prev) => !prev)}
        onStepPrev={() => {
          setIsPlaying(false);
          setCurrentIndex((prev) => (prev - 1 + frames.length) % Math.max(1, frames.length));
        }}
        onStepNext={() => {
          setIsPlaying(false);
          setCurrentIndex((prev) => (prev + 1) % Math.max(1, frames.length));
        }}
        onJumpFirst={() => {
          setIsPlaying(false);
          setCurrentIndex(0);
        }}
        onJumpLast={() => {
          setIsPlaying(false);
          setCurrentIndex(Math.max(0, frames.length - 1));
        }}
        onToggleLoop={() => setPlayback((p) => ({ ...p, loop: !p.loop }))}
        onMoveFrame={handleMoveFrame}
        onDuplicateFrame={handleDuplicateFrame}
        onDeleteFrame={handleDeleteFrame}
        onAddFramesClick={() => fileInputRef.current?.click()}
      />

      {isSlicerOpen && (
        <SpriteSheetModal
          defaultDurationMs={defaultFrameDuration}
          onClose={() => setIsSlicerOpen(false)}
          onConfirmImport={handleSlicerImport}
        />
      )}

      {toast && (
        <div
          className={`toast-banner ${toast.isError ? 'error' : ''}`}
          role="status"
          data-testid="toast-banner"
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
