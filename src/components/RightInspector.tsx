import { Download, FileArchive, Grid2x2, Layers } from 'lucide-react';
import type {
  CanvasSettings,
  ExportRecord,
  ExportSettings,
  FitMode,
  FrameItem,
  GifDisposalMode,
  GifQualityPreset,
  PlaybackSettings,
} from '../types/studio';
import { formatBytes, getEffectiveFrameDelayMs } from '../utils/exporters';

interface RightInspectorProps {
  frames: FrameItem[];
  selectedFrame: FrameItem | null;
  canvasSettings: CanvasSettings;
  playback: PlaybackSettings;
  exportSettings: ExportSettings;
  isExporting: boolean;
  lastExport: ExportRecord | null;
  exportedGifPreviewUrl: string | null;
  onUpdateCanvas: (patch: Partial<CanvasSettings>) => void;
  onMatchFirstFrameSize: () => void;
  onUpdatePlayback: (patch: Partial<PlaybackSettings>) => void;
  onUpdateSelectedDuration: (durationMs: number) => void;
  onApplyDurationToAll: (durationMs: number) => void;
  onUpdateExport: (patch: Partial<ExportSettings>) => void;
  onExportGif: () => void;
  onExportZip: () => void;
  onExportSpriteSheet: () => void;
}

const SIZE_PRESETS = [64, 128, 256, 512];

export function RightInspector({
  frames,
  selectedFrame,
  canvasSettings,
  playback,
  exportSettings,
  isExporting,
  lastExport,
  exportedGifPreviewUrl,
  onUpdateCanvas,
  onMatchFirstFrameSize,
  onUpdatePlayback,
  onUpdateSelectedDuration,
  onApplyDurationToAll,
  onUpdateExport,
  onExportGif,
  onExportZip,
  onExportSpriteSheet,
}: RightInspectorProps) {
  const totalDurationMs = frames.reduce(
    (sum, f) => sum + getEffectiveFrameDelayMs(f, playback),
    0
  );
  const globalFrameMs = Math.max(20, Math.round(1000 / Math.max(1, playback.fps) / 10) * 10);

  return (
    <aside className="right-inspector" aria-label="属性与导出面板">
      {/* Section 1: Canvas & Background */}
      <section className="panel-section">
        <div className="panel-header">
          <span>01 · 画布与背景</span>
          <span className="panel-header-accent">CANVAS</span>
        </div>

        <div className="field-grid-2">
          <div className="field-stack">
            <label htmlFor="canvas-width">宽度 (px)</label>
            <input
              id="canvas-width"
              type="number"
              min={8}
              max={2048}
              value={canvasSettings.width}
              onChange={(e) =>
                onUpdateCanvas({
                  width: Math.max(8, Math.min(2048, Number(e.target.value) || 64)),
                })
              }
            />
          </div>
          <div className="field-stack">
            <label htmlFor="canvas-height">高度 (px)</label>
            <input
              id="canvas-height"
              type="number"
              min={8}
              max={2048}
              value={canvasSettings.height}
              onChange={(e) =>
                onUpdateCanvas({
                  height: Math.max(8, Math.min(2048, Number(e.target.value) || 64)),
                })
              }
            />
          </div>
        </div>

        <div className="preset-chips">
          {SIZE_PRESETS.map((sz) => (
            <button
              key={sz}
              type="button"
              className={`chip ${
                canvasSettings.width === sz && canvasSettings.height === sz ? 'active' : ''
              }`}
              onClick={() => onUpdateCanvas({ width: sz, height: sz })}
            >
              {sz}²
            </button>
          ))}
          <button
            type="button"
            className="chip"
            disabled={frames.length === 0}
            onClick={onMatchFirstFrameSize}
          >
            匹配首帧
          </button>
        </div>

        <div className="field-row">
          <label htmlFor="fit-mode">缩放适配</label>
          <select
            id="fit-mode"
            value={canvasSettings.fitMode}
            onChange={(e) => onUpdateCanvas({ fitMode: e.target.value as FitMode })}
          >
            <option value="contain">完整包含 (Contain)</option>
            <option value="center">原始居中 (1:1 Center)</option>
            <option value="cover">裁剪铺满 (Cover)</option>
            <option value="stretch">拉伸填充 (Stretch)</option>
          </select>
        </div>

        <div className="field-row">
          <label htmlFor="transparent-bg">透明背景导出</label>
          <input
            id="transparent-bg"
            type="checkbox"
            checked={canvasSettings.transparentBg}
            onChange={(e) => onUpdateCanvas({ transparentBg: e.target.checked })}
            data-testid="toggle-transparent-bg"
          />
        </div>

        {!canvasSettings.transparentBg && (
          <div className="field-row">
            <label htmlFor="bg-color">背景色</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                id="bg-color"
                type="color"
                value={canvasSettings.bgColor}
                onChange={(e) => onUpdateCanvas({ bgColor: e.target.value })}
                style={{ width: 32, height: 24, padding: 1 }}
              />
              <input
                type="text"
                value={canvasSettings.bgColor}
                onChange={(e) => onUpdateCanvas({ bgColor: e.target.value })}
                style={{ width: 78 }}
              />
            </div>
          </div>
        )}

        <div className="field-row">
          <label htmlFor="pixel-crisp">像素锐利渲染 (Nearest)</label>
          <input
            id="pixel-crisp"
            type="checkbox"
            checked={canvasSettings.pixelCrisp}
            onChange={(e) => onUpdateCanvas({ pixelCrisp: e.target.checked })}
          />
        </div>
      </section>

      {/* Section 2: Timing & FPS */}
      <section className="panel-section">
        <div className="panel-header">
          <span>02 · 帧率与单帧时长</span>
          <span className="panel-header-accent">TIMING</span>
        </div>

        <div className="preset-chips">
          <button
            type="button"
            className={`chip ${playback.useGlobalFps ? 'active' : ''}`}
            onClick={() => onUpdatePlayback({ useGlobalFps: true })}
            data-testid="timing-mode-global"
          >
            统一 FPS
          </button>
          <button
            type="button"
            className={`chip ${!playback.useGlobalFps ? 'active' : ''}`}
            onClick={() => onUpdatePlayback({ useGlobalFps: false })}
            data-testid="timing-mode-per-frame"
          >
            逐帧时长 (ms)
          </button>
        </div>

        {playback.useGlobalFps ? (
          <>
            <div className="field-row">
              <label htmlFor="fps-range">帧率 FPS ({globalFrameMs}ms/帧)</label>
              <input
                id="fps-number"
                type="number"
                min={1}
                max={30}
                value={playback.fps}
                onChange={(e) =>
                  onUpdatePlayback({
                    fps: Math.max(1, Math.min(30, Number(e.target.value) || 10)),
                  })
                }
                style={{ width: 62 }}
                data-testid="fps-input"
              />
            </div>
            <input
              id="fps-range"
              type="range"
              min={1}
              max={30}
              value={playback.fps}
              onChange={(e) => onUpdatePlayback({ fps: Number(e.target.value) })}
            />
          </>
        ) : (
          <div className="field-stack">
            <label htmlFor="frame-duration-ms">
              当前选中帧时长 (ms, 10ms 步进)
            </label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                id="frame-duration-ms"
                type="number"
                min={20}
                max={5000}
                step={10}
                disabled={!selectedFrame}
                value={selectedFrame?.durationMs ?? 100}
                onChange={(e) =>
                  onUpdateSelectedDuration(
                    Math.max(20, Math.min(5000, Number(e.target.value) || 100))
                  )
                }
                data-testid="selected-frame-duration"
              />
              <button
                type="button"
                className="btn btn-sm"
                disabled={!selectedFrame}
                onClick={() =>
                  selectedFrame && onApplyDurationToAll(selectedFrame.durationMs)
                }
              >
                应用全部
              </button>
            </div>
          </div>
        )}

        <div className="field-row" style={{ fontSize: 11, color: '#969088' }}>
          <span>总循环时长</span>
          <span style={{ fontFamily: 'var(--font-mono)', color: '#f4eee4' }}>
            {totalDurationMs} ms ({(totalDurationMs / 1000).toFixed(2)}s)
          </span>
        </div>
      </section>

      {/* Section 3: Export Studio */}
      <section className="panel-section">
        <div className="panel-header">
          <span>03 · 导出中心</span>
          <span className="panel-header-accent">EXPORT</span>
        </div>

        <div className="field-stack">
          <label htmlFor="export-prefix">文件名前缀</label>
          <input
            id="export-prefix"
            type="text"
            value={exportSettings.filenamePrefix}
            onChange={(e) => onUpdateExport({ filenamePrefix: e.target.value })}
            placeholder="pixel-cat-anim"
          />
        </div>

        <div className="field-grid-2">
          <div className="field-stack">
            <label htmlFor="gif-disposal">GIF 帧清除</label>
            <select
              id="gif-disposal"
              value={exportSettings.gifDisposal}
              onChange={(e) =>
                onUpdateExport({ gifDisposal: e.target.value as GifDisposalMode })
              }
            >
              <option value="restore-bg">清除防重影 (推荐)</option>
              <option value="keep">保留上一帧</option>
            </select>
          </div>
          <div className="field-stack">
            <label htmlFor="gif-quality">调色板策略</label>
            <select
              id="gif-quality"
              value={exportSettings.gifQuality}
              onChange={(e) =>
                onUpdateExport({ gifQuality: e.target.value as GifQualityPreset })
              }
            >
              <option value="crisp-pixel">像素精确 (255色)</option>
              <option value="high">高质量 (RGB565)</option>
              <option value="balanced">轻体积 (192色)</option>
            </select>
          </div>
        </div>

        {canvasSettings.transparentBg && (
          <div className="field-stack">
            <div className="field-row">
              <label htmlFor="alpha-threshold">透明抠像阈值 (Alpha)</label>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                {exportSettings.alphaThreshold}
              </span>
            </div>
            <input
              id="alpha-threshold"
              type="range"
              min={1}
              max={250}
              value={exportSettings.alphaThreshold}
              onChange={(e) =>
                onUpdateExport({ alphaThreshold: Number(e.target.value) })
              }
            />
          </div>
        )}

        <div className="field-grid-2">
          <div className="field-stack">
            <label htmlFor="sheet-cols">精灵图列数</label>
            <input
              id="sheet-cols"
              type="number"
              min={1}
              max={64}
              value={exportSettings.sheetCols}
              onChange={(e) =>
                onUpdateExport({
                  sheetCols: Math.max(1, Math.min(64, Number(e.target.value) || 4)),
                })
              }
            />
          </div>
          <div className="field-stack">
            <label htmlFor="sheet-padding">精灵图间距 (px)</label>
            <input
              id="sheet-padding"
              type="number"
              min={0}
              max={64}
              value={exportSettings.sheetPadding}
              onChange={(e) =>
                onUpdateExport({
                  sheetPadding: Math.max(0, Math.min(64, Number(e.target.value) || 0)),
                })
              }
            />
          </div>
        </div>

        <div className="export-buttons">
          <button
            type="button"
            className="btn btn-primary"
            disabled={frames.length === 0 || isExporting}
            onClick={onExportGif}
            data-testid="export-gif-btn"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Download size={14} />
              导出 GIF 动图
            </span>
            <span className="export-meta-tag">.gif</span>
          </button>

          <button
            type="button"
            className="btn"
            disabled={frames.length === 0 || isExporting}
            onClick={onExportZip}
            data-testid="export-zip-btn"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <FileArchive size={14} />
              导出逐帧 PNG ZIP
            </span>
            <span className="export-meta-tag">.zip</span>
          </button>

          <button
            type="button"
            className="btn"
            disabled={frames.length === 0 || isExporting}
            onClick={onExportSpriteSheet}
            data-testid="export-sheet-btn"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Grid2x2 size={14} />
              导出 Sprite Sheet
            </span>
            <span className="export-meta-tag">.png</span>
          </button>
        </div>

        {lastExport && (
          <div className="export-log" data-testid="export-receipt">
            <span className="export-log-ok">
              ✓ 已导出 {lastExport.filename}
            </span>
            <span>
              体积 {formatBytes(lastExport.sizeBytes)} · {lastExport.dimensions} ·{' '}
              {lastExport.frameCount} 帧 · {lastExport.timestamp}
            </span>
            {exportedGifPreviewUrl && lastExport.type === 'gif' && (
              <div
                style={{
                  marginTop: 6,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: 6,
                  borderRadius: 4,
                  background: '#16161b',
                  border: '1px solid #2b2a2f',
                }}
              >
                <div
                  className="canvas-viewport backdrop-checker"
                  style={{ width: 52, height: 52, flexShrink: 0 }}
                >
                  <img
                    src={exportedGifPreviewUrl}
                    alt="导出的 GIF 实机回放验证"
                    style={{
                      maxWidth: '100%',
                      maxHeight: '100%',
                      imageRendering: 'pixelated',
                    }}
                    data-testid="exported-gif-preview-img"
                  />
                </div>
                <div style={{ fontSize: 10, color: '#bfb7aa', lineHeight: 1.45 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#f4eee4' }}>
                    <Layers size={11} />
                    实际编码 GIF 回放核验
                  </div>
                  <div>左侧直接渲染生成的 .gif 二进制文件，可直观检查透明与重影。</div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </aside>
  );
}
