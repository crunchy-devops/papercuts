import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  CopyPlus,
  FileOutput,
  FilePlus2,
  RotateCcw,
  RotateCw,
  Scissors,
  Trash2,
  X,
} from 'lucide-react';
import type { PdfJsDoc } from '../lib/pdfEngine';
import { PdfPageCanvas } from './PdfPageCanvas';

interface OrganizePagesViewProps {
  pdfDoc: PdfJsDoc;
  pageCount: number;
  dark: boolean;
  onRotate: (indices: number[], deg: number) => void;
  onDelete: (indices: number[]) => void;
  onDuplicate: (indices: number[]) => void;
  onExtract: (indices: number[]) => void;
  onInsertBlank: (afterIndex: number) => void;
  onMovePage: (fromIndex: number, toIndex: number) => void;
  onReverse: () => void;
  onOpenSplit: () => void;
  onOpenPageInViewer: (pageNumber: number) => void;
  onClose: () => void;
}

export const OrganizePagesView: React.FC<OrganizePagesViewProps> = ({
  pdfDoc,
  pageCount,
  dark,
  onRotate,
  onDelete,
  onDuplicate,
  onExtract,
  onInsertBlank,
  onMovePage,
  onReverse,
  onOpenSplit,
  onOpenPageInViewer,
  onClose,
}) => {
  const [selected, setSelected] = useState<number[]>([0]);
  const [lastClicked, setLastClicked] = useState<number>(0);
  const [thumbScale, setThumbScale] = useState<number>(100);

  // Clamp selected indices to valid pages
  const validSelected = selected.filter((i) => i >= 0 && i < pageCount);
  const hasSelection = validSelected.length > 0;
  const singleIdx = validSelected.length === 1 ? validSelected[0] : null;

  const handleCardClick = (e: React.MouseEvent, idx: number) => {
    if (e.shiftKey) {
      const start = Math.min(lastClicked, idx);
      const end = Math.max(lastClicked, idx);
      const range = Array.from({ length: end - start + 1 }, (_, k) => start + k);
      setSelected(range);
    } else if (e.metaKey || e.ctrlKey) {
      setSelected((prev) =>
        prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx],
      );
      setLastClicked(idx);
    } else {
      setSelected([idx]);
      setLastClicked(idx);
    }
  };

  const btnCls = `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
    dark
      ? 'bg-[#282830] hover:bg-[#343440] text-zinc-200 border border-[#383844]'
      : 'bg-white hover:bg-[#f0f0f5] text-zinc-800 border border-[#d8d8e0]'
  }`;

  const renderScale = 0.24 * (thumbScale / 100);

  return (
    <div className="h-full flex flex-col">
      {/* Organize toolbar */}
      <div
        className={`px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${
          dark
            ? 'bg-[#1f1f24] border-[#2e2e36] text-zinc-200'
            : 'bg-[#f7f7f9] border-[#dcdce2] text-zinc-800'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold mr-2">
            Organize pages ({validSelected.length} selected)
          </span>

          <button
            className={btnCls}
            disabled={!hasSelection}
            onClick={() => onRotate(validSelected, -90)}
            title="Rotate counter-clockwise"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            CCW
          </button>
          <button
            className={btnCls}
            disabled={!hasSelection}
            onClick={() => onRotate(validSelected, 90)}
            title="Rotate clockwise"
          >
            <RotateCw className="w-3.5 h-3.5" />
            CW
          </button>
          <button
            className={btnCls}
            disabled={singleIdx === null || singleIdx <= 0}
            onClick={() => {
              if (singleIdx !== null && singleIdx > 0) {
                onMovePage(singleIdx, singleIdx - 1);
                setSelected([singleIdx - 1]);
                setLastClicked(singleIdx - 1);
              }
            }}
            title="Move page earlier"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            className={btnCls}
            disabled={singleIdx === null || singleIdx >= pageCount - 1}
            onClick={() => {
              if (singleIdx !== null && singleIdx < pageCount - 1) {
                onMovePage(singleIdx, singleIdx + 1);
                setSelected([singleIdx + 1]);
                setLastClicked(singleIdx + 1);
              }
            }}
            title="Move page later"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            className={btnCls}
            onClick={() => onInsertBlank(validSelected.length ? Math.max(...validSelected) : pageCount - 1)}
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            Insert blank
          </button>
          <button
            className={btnCls}
            disabled={!hasSelection}
            onClick={() => onDuplicate(validSelected)}
          >
            <CopyPlus className="w-3.5 h-3.5" />
            Duplicate
          </button>
          <button
            className={btnCls}
            disabled={!hasSelection}
            onClick={() => onExtract(validSelected)}
          >
            <FileOutput className="w-3.5 h-3.5" />
            Extract
          </button>
          <button className={btnCls} onClick={onOpenSplit}>
            <Scissors className="w-3.5 h-3.5" />
            Split…
          </button>
          <button className={btnCls} onClick={onReverse} title="Reverse page order">
            <ArrowUpDown className="w-3.5 h-3.5" />
            Reverse
          </button>
          <button
            className={`${btnCls} text-red-500`}
            disabled={!hasSelection || validSelected.length >= pageCount}
            onClick={() => {
              onDelete(validSelected);
              setSelected([0]);
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs">
            <span className="opacity-70">Size</span>
            <input
              type="range"
              min={60}
              max={150}
              step={10}
              value={thumbScale}
              onChange={(e) => setThumbScale(Number(e.target.value))}
              className="w-20 accent-[#b70228]"
            />
          </label>
          <button
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#b70228] text-white hover:bg-[#9c0222] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Done
          </button>
        </div>
      </div>

      {/* Page cards grid */}
      <div
        className={`flex-1 overflow-auto pdf-scroll p-6 ${
          dark ? 'bg-[#16161a]' : 'bg-[#e8e8ee]'
        }`}
      >
        <div className="flex flex-wrap gap-5 items-start">
          {Array.from({ length: pageCount }, (_, idx) => {
            const isSel = validSelected.includes(idx);
            return (
              <div
                key={idx}
                onClick={(e) => handleCardClick(e, idx)}
                onDoubleClick={() => onOpenPageInViewer(idx + 1)}
                className={`group flex flex-col items-center p-2.5 rounded-xl border-2 transition-all cursor-pointer select-none ${
                  isSel
                    ? 'border-[#b70228] bg-[#b70228]/10 shadow-md'
                    : dark
                      ? 'border-transparent hover:border-[#3e3e4c] bg-[#1f1f26]/60'
                      : 'border-transparent hover:border-[#c8c8d4] bg-white/70'
                }`}
              >
                <div className="bg-white shadow-sm ring-1 ring-black/10 overflow-hidden">
                  <PdfPageCanvas pdfDoc={pdfDoc} pageNumber={idx + 1} scale={renderScale} />
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs">
                  <span
                    className={`font-medium tabular-nums px-1.5 py-0.5 rounded ${
                      isSel
                        ? 'bg-[#b70228] text-white'
                        : dark
                          ? 'text-zinc-300'
                          : 'text-zinc-700'
                    }`}
                  >
                    {idx + 1}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
