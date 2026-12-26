import React from 'react';
import { CATEGORY_META } from '../data/presets';
import { EntityCategory } from '../types/masking';

export interface HighlightSegment {
  start: number;
  end: number;
  label: string;
  key: string;
  category: EntityCategory;
  tooltip: string;
  secondary?: string;
}

interface HighlightTextProps {
  text: string;
  segments: HighlightSegment[];
  hoveredKey: string | null;
  selectedKey?: string | null;
  onHover?: (key: string | null) => void;
  onSelect?: (segment: HighlightSegment) => void;
  monospace?: boolean;
  emptyPlaceholder?: string;
}

export const HighlightText: React.FC<HighlightTextProps> = ({
  text,
  segments,
  hoveredKey,
  selectedKey,
  onHover,
  onSelect,
  monospace = false,
  emptyPlaceholder = '暂无内容',
}) => {
  if (!text) {
    return (
      <div className="text-sm text-slate-400 dark:text-slate-500 select-none">
        {emptyPlaceholder}
      </div>
    );
  }

  const sorted = [...segments].sort((a, b) => a.start - b.start);
  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  sorted.forEach((seg, idx) => {
    if (seg.start < cursor) return;
    if (seg.start > cursor) {
      nodes.push(
        <React.Fragment key={`t_${idx}_${cursor}`}>
          {text.slice(cursor, seg.start)}
        </React.Fragment>
      );
    }

    const meta = CATEGORY_META[seg.category] || CATEGORY_META.custom;
    const isActive =
      (hoveredKey !== null && hoveredKey === seg.key) ||
      (selectedKey !== null && selectedKey === seg.key);

    nodes.push(
      <button
        key={`s_${idx}_${seg.start}`}
        type="button"
        title={seg.tooltip}
        onMouseEnter={() => onHover?.(seg.key)}
        onMouseLeave={() => onHover?.(null)}
        onClick={() => onSelect?.(seg)}
        className={`inline rounded px-1 py-0.5 mx-[1px] align-baseline text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-400 ${
          isActive ? meta.activeClass : meta.highlightClass
        } ${monospace ? 'font-mono text-[13px]' : ''}`}
      >
        {text.slice(seg.start, seg.end)}
      </button>
    );

    cursor = seg.end;
  });

  if (cursor < text.length) {
    nodes.push(
      <React.Fragment key={`t_end_${cursor}`}>
        {text.slice(cursor)}
      </React.Fragment>
    );
  }

  return (
    <div
      className={`whitespace-pre-wrap break-words leading-7 text-slate-800 dark:text-slate-200 ${
        monospace ? 'font-mono text-[13px] leading-6' : 'text-[14px]'
      }`}
    >
      {nodes}
    </div>
  );
};
