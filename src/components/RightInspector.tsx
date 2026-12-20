import React, { useState } from 'react';
import {
  BookOpen,
  Copy,
  FileText,
  Layers,
  MessageSquareText,
  Reply,
  Search,
  Trash2,
} from 'lucide-react';
import type { PdfJsDoc } from '../lib/pdfEngine';
import type { InspectorTab, OutlineItem, PdfComment } from '../types';
import { PdfPageCanvas } from './PdfPageCanvas';

interface RightInspectorProps {
  dark: boolean;
  pdfDoc: PdfJsDoc;
  pageCount: number;
  currentPage: number;
  activeTab: InspectorTab;
  outline: OutlineItem[];
  comments: PdfComment[];
  pageTexts: string[];
  onTabChange: (tab: InspectorTab) => void;
  onJumpToPage: (pageNumber: number) => void;
  onDeleteComment: (id: string) => void;
  onReplyComment: (id: string, text: string) => void;
  onBurnComments: () => void;
}

export const RightInspector: React.FC<RightInspectorProps> = ({
  dark,
  pdfDoc,
  pageCount,
  currentPage,
  activeTab,
  outline,
  comments,
  pageTexts,
  onTabChange,
  onJumpToPage,
  onDeleteComment,
  onReplyComment,
  onBurnComments,
}) => {
  const [thumbZoom, setThumbZoom] = useState(100);
  const [bookmarkFilter, setBookmarkFilter] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [copiedPage, setCopiedPage] = useState(false);

  const tabs: { id: InspectorTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'pages', label: 'Pages', icon: Layers },
    { id: 'bookmarks', label: 'Bookmarks', icon: BookOpen },
    { id: 'comments', label: 'Comments', icon: MessageSquareText, badge: comments.length },
    { id: 'text', label: 'Text', icon: FileText },
  ];

  const filterOutline = (items: OutlineItem[], query: string): OutlineItem[] => {
    if (!query.trim()) return items;
    const q = query.toLowerCase();
    const out: OutlineItem[] = [];
    for (const item of items) {
      const children = filterOutline(item.items, query);
      if (item.title.toLowerCase().includes(q) || children.length > 0) {
        out.push({ ...item, items: children });
      }
    }
    return out;
  };

  const renderOutline = (items: OutlineItem[], depth = 0) =>
    items.map((item, idx) => (
      <div key={`${depth}-${idx}-${item.title}`}>
        <button
          onClick={() => {
            if (item.pageNumber) onJumpToPage(item.pageNumber);
          }}
          style={{ paddingLeft: `${10 + depth * 14}px` }}
          className={`w-full flex items-center justify-between gap-2 pr-2.5 py-1.5 rounded-md text-xs text-left transition-colors cursor-pointer ${
            dark ? 'hover:bg-[#2b2b34] text-zinc-200' : 'hover:bg-[#e7e7ee] text-zinc-800'
          }`}
        >
          <span className="truncate">{item.title}</span>
          {item.pageNumber && (
            <span className="text-[10px] opacity-60 tabular-nums shrink-0">
              {item.pageNumber}
            </span>
          )}
        </button>
        {item.items.length > 0 && renderOutline(item.items, depth + 1)}
      </div>
    ));

  const currentText = pageTexts[currentPage - 1] ?? '';

  const handleCopyText = () => {
    if (!currentText) return;
    void navigator.clipboard?.writeText(currentText);
    setCopiedPage(true);
    setTimeout(() => setCopiedPage(false), 1500);
  };

  return (
    <aside
      className={`w-72 shrink-0 h-full border-l flex flex-col ${
        dark
          ? 'bg-[#1f1f24] border-[#2e2e36] text-zinc-200'
          : 'bg-[#f7f7f9] border-[#dcdce2] text-zinc-800'
      }`}
    >
      {/* Inspector Tab Bar */}
      <div
        className={`grid grid-cols-4 border-b ${
          dark ? 'border-[#2e2e36]' : 'border-[#e0e0e6]'
        }`}
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => onTabChange(t.id)}
              title={t.label}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'text-[#b70228] border-b-2 border-[#b70228]'
                  : dark
                    ? 'text-zinc-400 hover:text-zinc-200'
                    : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.badge !== undefined && t.badge > 0 && (
                <span className="absolute top-1 right-1.5 min-w-[14px] h-[14px] px-1 rounded-full bg-[#b70228] text-white text-[9px] flex items-center justify-center">
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Pages / Thumbnails */}
      {activeTab === 'pages' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div
            className={`px-3 py-2 border-b flex items-center justify-between text-[11px] ${
              dark ? 'border-[#2e2e36] text-zinc-400' : 'border-[#e4e4ea] text-zinc-500'
            }`}
          >
            <span>Thumbnail size</span>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={50}
                max={150}
                step={10}
                value={thumbZoom}
                onChange={(e) => setThumbZoom(Number(e.target.value))}
                className="w-20 accent-[#b70228]"
              />
              <span className="tabular-nums w-8 text-right">{thumbZoom}%</span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto pdf-scroll p-3 flex flex-col items-center gap-3">
            {Array.from({ length: pageCount }, (_, i) => {
              const pNum = i + 1;
              const isCurrent = pNum === currentPage;
              return (
                <button
                  key={pNum}
                  onClick={() => onJumpToPage(pNum)}
                  className={`flex flex-col items-center p-2 rounded-lg border-2 transition-all cursor-pointer ${
                    isCurrent
                      ? 'border-[#b70228] bg-[#b70228]/10'
                      : dark
                        ? 'border-transparent hover:border-[#3c3c48]'
                        : 'border-transparent hover:border-[#cccce0]'
                  }`}
                >
                  <div className="bg-white shadow-xs ring-1 ring-black/10">
                    <PdfPageCanvas
                      pdfDoc={pdfDoc}
                      pageNumber={pNum}
                      scale={0.19 * (thumbZoom / 100)}
                    />
                  </div>
                  <span className="mt-1 text-[11px] font-medium tabular-nums">{pNum}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bookmarks */}
      {activeTab === 'bookmarks' && (
        <div className="flex-1 flex flex-col min-h-0 p-2.5 gap-2">
          <div
            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-md border text-xs ${
              dark
                ? 'bg-[#17171c] border-[#31313c] text-zinc-200'
                : 'bg-white border-[#d6d6de] text-zinc-800'
            }`}
          >
            <Search className="w-3.5 h-3.5 opacity-50" />
            <input
              type="text"
              value={bookmarkFilter}
              onChange={(e) => setBookmarkFilter(e.target.value)}
              placeholder="Filter bookmarks…"
              className="w-full bg-transparent outline-none text-xs"
            />
          </div>
          <div className="flex-1 overflow-y-auto pdf-scroll">
            {outline.length === 0 ? (
              <p className="text-xs opacity-60 p-3 text-center">
                This document has no embedded bookmarks.
              </p>
            ) : (
              renderOutline(filterOutline(outline, bookmarkFilter))
            )}
          </div>
        </div>
      )}

      {/* Comments */}
      {activeTab === 'comments' && (
        <div className="flex-1 flex flex-col min-h-0">
          {comments.length > 0 && (
            <div
              className={`px-3 py-2 border-b flex items-center justify-between ${
                dark ? 'border-[#2e2e36]' : 'border-[#e4e4ea]'
              }`}
            >
              <span className="text-[11px] opacity-70">{comments.length} annotations</span>
              <button
                onClick={onBurnComments}
                className="text-[11px] font-medium text-[#b70228] hover:underline cursor-pointer"
              >
                Burn into PDF
              </button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto pdf-scroll p-2.5 space-y-2.5">
            {comments.length === 0 ? (
              <p className="text-xs opacity-60 p-3 text-center leading-relaxed">
                No comments yet. Pick Sticky note, Highlight, Text box, or Stamp from All tools and
                click on any page.
              </p>
            ) : (
              comments.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-lg border p-2.5 space-y-2 text-xs ${
                    dark
                      ? 'bg-[#26262e] border-[#353540]'
                      : 'bg-white border-[#dfdfea]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      onClick={() => onJumpToPage(c.pageIndex + 1)}
                      className="font-semibold text-left hover:text-[#b70228] cursor-pointer"
                    >
                      {c.author} · p. {c.pageIndex + 1}
                    </button>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] uppercase tracking-wide opacity-60">
                        {c.type}
                      </span>
                      <button
                        onClick={() => onDeleteComment(c.id)}
                        title="Delete comment"
                        className="opacity-60 hover:opacity-100 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="leading-snug opacity-90">{c.text}</p>

                  {c.replies.length > 0 && (
                    <div
                      className={`pl-2.5 border-l-2 space-y-1.5 ${
                        dark ? 'border-[#3d3d4a]' : 'border-[#d8d8e4]'
                      }`}
                    >
                      {c.replies.map((r) => (
                        <div key={r.id} className="text-[11px]">
                          <span className="font-medium">{r.author}: </span>
                          <span className="opacity-85">{r.text}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = (replyDrafts[c.id] ?? '').trim();
                      if (!val) return;
                      onReplyComment(c.id, val);
                      setReplyDrafts((prev) => ({ ...prev, [c.id]: '' }));
                    }}
                    className="flex items-center gap-1 pt-1"
                  >
                    <input
                      type="text"
                      value={replyDrafts[c.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                      }
                      placeholder="Reply…"
                      className={`flex-1 px-2 py-1 rounded text-[11px] border outline-none ${
                        dark
                          ? 'bg-[#19191f] border-[#353542] text-zinc-200'
                          : 'bg-[#f8f8fb] border-[#d8d8e2] text-zinc-800'
                      }`}
                    />
                    <button
                      type="submit"
                      className="p-1 rounded opacity-70 hover:opacity-100 cursor-pointer"
                      title="Send reply"
                    >
                      <Reply className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Extracted Reading-Order Text */}
      {activeTab === 'text' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div
            className={`px-3 py-2 border-b flex items-center justify-between text-[11px] ${
              dark ? 'border-[#2e2e36]' : 'border-[#e4e4ea]'
            }`}
          >
            <span className="opacity-70">Page {currentPage} text</span>
            <button
              onClick={handleCopyText}
              disabled={!currentText}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#b70228] hover:underline disabled:opacity-40 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              {copiedPage ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto pdf-scroll p-3">
            {currentText ? (
              <p className="text-xs leading-relaxed whitespace-pre-wrap select-text opacity-90">
                {currentText}
              </p>
            ) : (
              <p className="text-xs opacity-60 text-center py-4">
                No selectable text extracted from page {currentPage}.
              </p>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
