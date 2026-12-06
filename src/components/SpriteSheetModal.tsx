import { useEffect, useMemo, useRef, useState } from 'react';
import { Scissors, Sparkles, Upload, X } from 'lucide-react';
import type { FrameItem, SliceOrder, SpriteSheetConfig } from '../types/studio';
import {
  createSampleSpriteSheetCanvas,
  loadImageFileToCanvas,
} from '../utils/imageLoader';
import { computeSliceGrid, sliceSpriteSheet } from '../utils/spriteSlicer';

interface SpriteSheetModalProps {
  defaultDurationMs: number;
  onClose: () => void;
  onConfirmImport: (
    frames: FrameItem[],
    meta: {
      tileWidth: number;
      tileHeight: number;
      importMode: 'replace' | 'append';
      skippedCount: number;
    }
  ) => void;
}

export function SpriteSheetModal({
  defaultDurationMs,
  onClose,
  onConfirmImport,
}: SpriteSheetModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [sourceName, setSourceName] = useState<string>('spritesheet');
  const [loadError, setLoadError] = useState<string | null>(null);

  const [config, setConfig] = useState<SpriteSheetConfig>({
    rows: 2,
    cols: 4,
    marginX: 0,
    marginY: 0,
    spacingX: 0,
    spacingY: 0,
    order: 'row-major',
    skipEmpty: true,
    importMode: 'replace',
  });

  const grid = useMemo(() => {
    if (!sourceCanvas) return null;
    return computeSliceGrid(sourceCanvas.width, sourceCanvas.height, config);
  }, [sourceCanvas, config]);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !sourceCanvas || !grid) return;

    const maxPreviewW = 540;
    const maxPreviewH = 380;
    const scale = Math.min(
      maxPreviewW / Math.max(1, sourceCanvas.width),
      maxPreviewH / Math.max(1, sourceCanvas.height),
      4
    );

    const drawW = Math.max(1, Math.round(sourceCanvas.width * scale));
    const drawH = Math.max(1, Math.round(sourceCanvas.height * scale));
    canvas.width = drawW;
    canvas.height = drawH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, drawW, drawH);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sourceCanvas, 0, 0, drawW, drawH);

    // Draw cut grid lines and index labels
    if (grid.valid) {
      ctx.strokeStyle = '#ff4d1a';
      ctx.lineWidth = 1.5;
      ctx.font = 'bold 11px monospace';

      for (const rect of grid.rects) {
        const rx = rect.x * scale;
        const ry = rect.y * scale;
        const rw = rect.width * scale;
        const rh = rect.height * scale;

        ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);

        if (rw >= 22 && rh >= 20) {
          ctx.fillStyle = 'rgba(14, 14, 17, 0.78)';
          ctx.fillRect(rx + 2, ry + 2, 22, 15);
          ctx.fillStyle = '#f4eee4';
          ctx.fillText(String(rect.index), rx + 6, ry + 13);
        }
      }
    }
  }, [sourceCanvas, grid]);

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLoadError(null);
    try {
      const loaded = await loadImageFileToCanvas(file);
      setSourceCanvas(loaded.canvas);
      setSourceName(loaded.name);
      // Friendly heuristic: if wide strip, default to 1 row
      if (loaded.width >= loaded.height * 3) {
        const estCols = Math.max(2, Math.round(loaded.width / loaded.height));
        setConfig((prev) => ({ ...prev, rows: 1, cols: estCols }));
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '图片加载失败');
    }
  };

  const handleLoadBuiltInSheet = () => {
    setLoadError(null);
    const sample = createSampleSpriteSheetCanvas();
    setSourceCanvas(sample);
    setSourceName('sample_sheet_4x2');
    setConfig((prev) => ({
      ...prev,
      rows: 2,
      cols: 4,
      marginX: 0,
      marginY: 0,
      spacingX: 0,
      spacingY: 0,
    }));
  };

  const handleConfirm = () => {
    if (!sourceCanvas || !grid?.valid) return;
    try {
      const result = sliceSpriteSheet(
        sourceCanvas,
        config,
        sourceName,
        defaultDurationMs
      );
      if (result.frames.length === 0) {
        setLoadError('切割后全部单元格均为空白，请取消勾选「跳过全透明空帧」或调整行列。');
        return;
      }
      onConfirmImport(result.frames, {
        tileWidth: result.tileWidth,
        tileHeight: result.tileHeight,
        importMode: config.importMode,
        skippedCount: result.skippedCount,
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '切割失败');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Sprite Sheet 切割器">
      <div className="modal-window" data-testid="slicer-modal">
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Scissors size={15} color="#ff4d1a" />
            Sprite Sheet 精灵图按行列切割
          </h3>
          <button type="button" className="btn btn-icon btn-ghost" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="slicer-preview-pane">
            {!sourceCanvas ? (
              <div style={{ textAlign: 'center', maxWidth: 340 }}>
                <p style={{ color: '#bfb7aa', marginBottom: 14 }}>
                  选择一张 PNG / JPG / WebP 精灵图，实时预览橙红网格切割线与帧序号。
                </p>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="slicer-pick-file"
                  >
                    <Upload size={14} />
                    选择精灵图
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={handleLoadBuiltInSheet}
                    data-testid="slicer-load-sample"
                  >
                    <Sparkles size={14} />
                    加载 4×2 测试精灵图
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="slicer-canvas-wrap">
                  <canvas
                    ref={previewCanvasRef}
                    style={{ display: 'block', imageRendering: 'pixelated' }}
                  />
                </div>
                <div
                  style={{
                    marginTop: 10,
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                    color: '#bfb7aa',
                  }}
                >
                  原图：{sourceName} ({sourceCanvas.width}×{sourceCanvas.height}px) · 单帧：
                  <strong style={{ color: '#f4eee4' }}>
                    {grid?.tileWidth ?? 0}×{grid?.tileHeight ?? 0}px
                  </strong>{' '}
                  · 共 <strong style={{ color: '#ff6738' }}>{grid?.rects.length ?? 0}</strong> 格
                </div>
              </>
            )}

            {loadError && (
              <div
                style={{
                  marginTop: 12,
                  color: '#ff9ea1',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11.5,
                }}
              >
                {loadError}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={handleSelectFile}
              data-testid="slicer-file-input"
            />
          </div>

          <div className="slicer-controls-pane">
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                style={{ flex: 1 }}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={12} />
                更换图片
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleLoadBuiltInSheet}
              >
                4×2 样例
              </button>
            </div>

            <div className="field-grid-2">
              <div className="field-stack">
                <label htmlFor="slice-cols">列数 (Cols)</label>
                <input
                  id="slice-cols"
                  type="number"
                  min={1}
                  max={64}
                  value={config.cols}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      cols: Math.max(1, Math.min(64, Number(e.target.value) || 1)),
                    }))
                  }
                  data-testid="slicer-cols"
                />
              </div>
              <div className="field-stack">
                <label htmlFor="slice-rows">行数 (Rows)</label>
                <input
                  id="slice-rows"
                  type="number"
                  min={1}
                  max={64}
                  value={config.rows}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      rows: Math.max(1, Math.min(64, Number(e.target.value) || 1)),
                    }))
                  }
                  data-testid="slicer-rows"
                />
              </div>
            </div>

            <div className="field-grid-2">
              <div className="field-stack">
                <label htmlFor="slice-mx">左右外边距 X</label>
                <input
                  id="slice-mx"
                  type="number"
                  min={0}
                  max={512}
                  value={config.marginX}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      marginX: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                />
              </div>
              <div className="field-stack">
                <label htmlFor="slice-my">上下外边距 Y</label>
                <input
                  id="slice-my"
                  type="number"
                  min={0}
                  max={512}
                  value={config.marginY}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      marginY: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                />
              </div>
            </div>

            <div className="field-grid-2">
              <div className="field-stack">
                <label htmlFor="slice-sx">水平间距 X</label>
                <input
                  id="slice-sx"
                  type="number"
                  min={0}
                  max={256}
                  value={config.spacingX}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      spacingX: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                />
              </div>
              <div className="field-stack">
                <label htmlFor="slice-sy">垂直间距 Y</label>
                <input
                  id="slice-sy"
                  type="number"
                  min={0}
                  max={256}
                  value={config.spacingY}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      spacingY: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                />
              </div>
            </div>

            <div className="field-stack">
              <label htmlFor="slice-order">帧读取顺序</label>
              <select
                id="slice-order"
                value={config.order}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, order: e.target.value as SliceOrder }))
                }
              >
                <option value="row-major">按行优先 (左→右, 上→下)</option>
                <option value="col-major">按列优先 (上→下, 左→右)</option>
              </select>
            </div>

            <div className="field-stack">
              <label htmlFor="slice-import-mode">导入方式</label>
              <select
                id="slice-import-mode"
                value={config.importMode}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    importMode: e.target.value as 'replace' | 'append',
                  }))
                }
              >
                <option value="replace">替换当前时间轴</option>
                <option value="append">追加到时间轴末尾</option>
              </select>
            </div>

            <div className="field-row">
              <label htmlFor="slice-skip-empty">跳过全透明空帧</label>
              <input
                id="slice-skip-empty"
                type="checkbox"
                checked={config.skipEmpty}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, skipEmpty: e.target.checked }))
                }
              />
            </div>

            {grid && !grid.valid && (
              <div style={{ color: '#ff8a8e', fontSize: 11.5 }}>{grid.error}</div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#969088' }}>
            切割保留原始透明通道 (RGBA) 与像素锐利度
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={onClose}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!sourceCanvas || !grid?.valid}
              onClick={handleConfirm}
              data-testid="slicer-confirm-btn"
            >
              确认切割并导入
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
