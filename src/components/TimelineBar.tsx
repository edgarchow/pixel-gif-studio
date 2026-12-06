import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react';
import type { FrameItem, PlaybackSettings } from '../types/studio';
import { getEffectiveFrameDelayMs } from '../utils/exporters';

interface TimelineBarProps {
  frames: FrameItem[];
  currentIndex: number;
  isPlaying: boolean;
  playback: PlaybackSettings;
  onSelectFrame: (index: number) => void;
  onTogglePlay: () => void;
  onStepPrev: () => void;
  onStepNext: () => void;
  onJumpFirst: () => void;
  onJumpLast: () => void;
  onToggleLoop: () => void;
  onMoveFrame: (fromIndex: number, toIndex: number) => void;
  onDuplicateFrame: (index: number) => void;
  onDeleteFrame: (index: number) => void;
  onAddFramesClick: () => void;
}

export function TimelineBar({
  frames,
  currentIndex,
  isPlaying,
  playback,
  onSelectFrame,
  onTogglePlay,
  onStepPrev,
  onStepNext,
  onJumpFirst,
  onJumpLast,
  onToggleLoop,
  onMoveFrame,
  onDuplicateFrame,
  onDeleteFrame,
  onAddFramesClick,
}: TimelineBarProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const totalDurationMs = frames.reduce(
    (sum, f) => sum + getEffectiveFrameDelayMs(f, playback),
    0
  );

  return (
    <section className="timeline-dock" aria-label="动画时间轴">
      <div className="timeline-controls">
        <div className="transport-group">
          <button
            type="button"
            className="btn btn-icon"
            disabled={frames.length === 0}
            onClick={onJumpFirst}
            title="跳到第一帧"
          >
            <SkipBack size={13} />
          </button>

          <button
            type="button"
            className="btn btn-icon"
            disabled={frames.length === 0}
            onClick={onStepPrev}
            title="上一帧 (←)"
          >
            <ChevronLeft size={14} />
          </button>

          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={frames.length === 0}
            onClick={onTogglePlay}
            title="播放 / 暂停 (Space)"
            data-testid="timeline-play-toggle"
            style={{ minWidth: 82 }}
          >
            {isPlaying ? <Pause size={13} /> : <Play size={13} />}
            <span>{isPlaying ? '暂停' : '播放'}</span>
          </button>

          <button
            type="button"
            className="btn btn-icon"
            disabled={frames.length === 0}
            onClick={onStepNext}
            title="下一帧 (→)"
          >
            <ChevronRight size={14} />
          </button>

          <button
            type="button"
            className="btn btn-icon"
            disabled={frames.length === 0}
            onClick={onJumpLast}
            title="跳到最后一帧"
          >
            <SkipForward size={13} />
          </button>

          <button
            type="button"
            className={`btn btn-sm ${playback.loop ? 'btn-primary' : ''}`}
            onClick={onToggleLoop}
            title="循环播放开关"
            data-testid="timeline-loop-toggle"
          >
            <Repeat size={12} />
            <span>循环 {playback.loop ? '开' : '关'}</span>
          </button>
        </div>

        <div className="timeline-meta">
          <span>
            TIMELINE: <strong>{frames.length}</strong> 帧
          </span>
          <span>
            {playback.useGlobalFps ? `${playback.fps} FPS` : '逐帧自定义'}
          </span>
          <span>总时长 {(totalDurationMs / 1000).toFixed(2)}s</span>
          <span style={{ color: '#847d73' }}>拖拽卡片可调整顺序 · Space 播放</span>
        </div>
      </div>

      <div className="timeline-strip" data-testid="timeline-strip">
        {frames.map((frame, index) => {
          const isSelected = index === currentIndex;
          const delayMs = getEffectiveFrameDelayMs(frame, playback);

          return (
            <div
              key={frame.id}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(e) => {
                e.preventDefault();
                if (hoverIndex !== index) setHoverIndex(index);
              }}
              onDragLeave={() => {
                if (hoverIndex === index) setHoverIndex(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== index) {
                  onMoveFrame(dragIndex, index);
                }
                setDragIndex(null);
                setHoverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setHoverIndex(null);
              }}
              onClick={() => onSelectFrame(index)}
              className={`frame-card ${isSelected ? 'selected' : ''} ${
                dragIndex === index ? 'dragging' : ''
              } ${hoverIndex === index && dragIndex !== index ? 'drag-target' : ''}`}
              data-testid={`frame-card-${index}`}
              title={`${frame.name} (${frame.width}×${frame.height})`}
            >
              <div className="frame-quick-actions">
                <button
                  type="button"
                  className="mini-action"
                  disabled={index === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveFrame(index, index - 1);
                  }}
                  title="前移一帧"
                >
                  <ChevronLeft size={11} />
                </button>
                <button
                  type="button"
                  className="mini-action"
                  disabled={index === frames.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveFrame(index, index + 1);
                  }}
                  title="后移一帧"
                >
                  <ChevronRight size={11} />
                </button>
                <button
                  type="button"
                  className="mini-action"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDuplicateFrame(index);
                  }}
                  title="复制此帧"
                >
                  <Copy size={10} />
                </button>
                <button
                  type="button"
                  className="mini-action danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteFrame(index);
                  }}
                  title="删除此帧"
                >
                  <Trash2 size={10} />
                </button>
              </div>

              <div className="frame-thumb-wrap">
                <img src={frame.thumbnailUrl} alt={frame.name} draggable={false} />
              </div>

              <div className="frame-footer">
                <span className="frame-index">#{String(index + 1).padStart(2, '0')}</span>
                <span>{delayMs}ms</span>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          className="add-frame-tile"
          onClick={onAddFramesClick}
          data-testid="timeline-add-frame"
        >
          <Plus size={18} />
          <span>添加帧</span>
        </button>
      </div>
    </section>
  );
}
