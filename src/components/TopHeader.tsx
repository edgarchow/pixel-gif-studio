import { Download, Monitor, Sparkles } from 'lucide-react';
import type { CanvasSettings } from '../types/studio';

interface TopHeaderProps {
  frameCount: number;
  canvasSettings: CanvasSettings;
  crtScanlines: boolean;
  isExporting: boolean;
  onToggleCrt: () => void;
  onQuickExportGif: () => void;
}

export function TopHeader({
  frameCount,
  canvasSettings,
  crtScanlines,
  isExporting,
  onToggleCrt,
  onQuickExportGif,
}: TopHeaderProps) {
  return (
    <header className="studio-header">
      <div className="brand-group">
        <div className="brand-mark" title="PIXEL CAT LAB">
          PC
        </div>
        <div className="brand-title">
          <span className="brand-name">PIXEL GIF Studio</span>
          <span className="brand-lab">PIXEL CAT LAB</span>
          <span className="brand-version">V0.1</span>
        </div>
      </div>

      <div className="header-actions">
        <div className="status-pill" title="所有图片与 GIF 编解码均在浏览器本地完成">
          <span className="led-dot" />
          <span>LOCAL CANVAS</span>
          <span>·</span>
          <span>
            {canvasSettings.width}×{canvasSettings.height}
          </span>
          <span>·</span>
          <span>{frameCount} FRAMES</span>
        </div>

        <div
          className="status-pill"
          title="正式角色素材预留目录：public/assets/pixel-cat/"
        >
          <Sparkles size={12} color="#f2a93b" />
          <span>SLOT: assets/pixel-cat</span>
        </div>

        <button
          type="button"
          className={`btn btn-sm ${crtScanlines ? 'btn-primary' : ''}`}
          onClick={onToggleCrt}
          title="切换预览区 CRT 扫描线效果（不影响导出文件）"
        >
          <Monitor size={13} />
          <span>CRT {crtScanlines ? 'ON' : 'OFF'}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm btn-primary"
          disabled={frameCount === 0 || isExporting}
          onClick={onQuickExportGif}
          data-testid="header-export-gif"
        >
          <Download size={13} />
          <span>{isExporting ? '导出中...' : '导出 GIF'}</span>
        </button>
      </div>
    </header>
  );
}
