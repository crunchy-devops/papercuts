import React, { useEffect, useRef } from 'react';
import { Check, MessageSquare, Minus, Plus, Trash2 } from 'lucide-react';
import type { PdfJsDoc } from '../lib/pdfEngine';
import type { ActiveAnnotationTool, LayoutMode, PdfComment } from '../types';
import { PdfPageCanvas } from './PdfPageCanvas';

interface PdfCanvasViewProps {
  pdfDoc: PdfJsDoc;
  pageCount: number;
  currentPage: number;
  zoom: number;
  layoutMode: LayoutMode;
  viewRotation: number;
  dark: boolean;
  comments: PdfComment[];
  activeTool: ActiveAnnotationTool;
  pendingImageName?: string | null;
  searchQuery: string;
  matchingPages: Set<number>;
  onPageVisible: (pageNumber: number) => void;
  onPlaceAnnotation: (pageIndex: number, x: number, y: number) => void;
  onDeleteComment: (id: string) => void;
  onResizeImage: (id: string, deltaWidth: number) => void;
  onSelectComment: (comment: PdfComment) => void;
}

export const PdfCanvasView: React.FC<PdfCanvasViewProps> = ({
  pdfDoc,
  pageCount,
  currentPage,
  zoom,
  layoutMode,
  viewRotation,
  dark,
  comments,
  activeTool,
  pendingImageName,
  searchQuery,
  matchingPages,
  onPageVisible,
  onPlaceAnnotation,
  onDeleteComment,
  onResizeImage,
  onSelectComment,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const programmaticScrollRef = useRef(false);

  // Scroll to currentPage in continuous mode when user navigates externally
  useEffect(() => {
    if (layoutMode !== 'continuous') return;
    const el = pageRefs.current.get(currentPage);
    if (!el || !containerRef.current) return;
    const container = containerRef.current;
    const elTop = el.offsetTop;
    const viewTop = container.scrollTop;
    const viewBottom = viewTop + container.clientHeight;
    if (elTop < viewTop - 40 || elTop > viewBottom - 80) {
      programmaticScrollRef.current = true;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const timer = setTimeout(() => {
        programmaticScrollRef.current = false;
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [currentPage, layoutMode]);

  // Track visible page on scroll in continuous mode
  useEffect(() => {
    if (layoutMode !== 'continuous') return;
    const container = containerRef.current;
    if (!container) return;

    let rafId = 0;
    const onScroll = () => {
      if (programmaticScrollRef.current) return;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const mid = container.scrollTop + container.clientHeight * 0.35;
        let closestPage = currentPage;
        let closestDist = Infinity;
        pageRefs.current.forEach((el, pageNum) => {
          const dist = Math.abs(el.offsetTop - mid);
          if (dist < closestDist) {
            closestDist = dist;
            closestPage = pageNum;
          }
        });
        if (closestPage !== currentPage) {
          onPageVisible(closestPage);
        }
      });
    };

    container.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      container.removeEventListener('scroll', onScroll);
    };
  }, [layoutMode, currentPage, onPageVisible]);

  // Compute which pages to render for the active layout
  const pagesToShow: number[][] = [];
  if (layoutMode === 'single') {
    pagesToShow.push([Math.min(Math.max(1, currentPage), pageCount)]);
  } else if (layoutMode === 'two-up') {
    const first = currentPage % 2 === 1 ? currentPage : Math.max(1, currentPage - 1);
    const pair = [first];
    if (first + 1 <= pageCount) pair.push(first + 1);
    pagesToShow.push(pair);
  } else {
    for (let i = 1; i <= pageCount; i++) {
      pagesToShow.push([i]);
    }
  }

  const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>, pageNumber: number) => {
    if (!activeTool) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(0.02, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0.02, Math.min(0.95, (e.clientY - rect.top) / rect.height));
    onPlaceAnnotation(pageNumber - 1, x, y);
  };

  return (
    <div
      ref={containerRef}
      className={`h-full w-full overflow-auto pdf-scroll px-6 py-6 ${
        dark ? 'bg-[#16161a]' : 'bg-[#e6e6ec]'
      }`}
    >
      {activeTool && (
        <div className="sticky top-0 z-20 mb-4 flex justify-center pointer-events-none">
          <div className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#b70228] text-white shadow-md">
            Click anywhere on a page to place{' '}
            {activeTool === 'note'
              ? 'a Sticky Note'
              : activeTool === 'highlight'
                ? 'a Highlight'
                : activeTool === 'freetext'
                  ? 'a Text Box'
                  : activeTool === 'stamp'
                    ? 'an APPROVED Stamp'
                    : activeTool === 'image'
                      ? `image "${pendingImageName ?? 'image'}"`
                      : 'a Checkmark'}
          </div>
        </div>
      )}

      <div className="flex flex-col items-center gap-6 min-w-fit">
        {pagesToShow.map((row, rowIdx) => (
          <div key={rowIdx} className="flex items-start justify-center gap-5">
            {row.map((pageNum) => {
              const pageComments = comments.filter((c) => c.pageIndex === pageNum - 1);
              const hasSearchHit = searchQuery.trim().length > 0 && matchingPages.has(pageNum);

              return (
                <div
                  key={pageNum}
                  ref={(el) => {
                    if (el) pageRefs.current.set(pageNum, el);
                    else pageRefs.current.delete(pageNum);
                  }}
                  className="flex flex-col items-center"
                >
                  <div
                    onClick={(e) => handleSurfaceClick(e, pageNum)}
                    className={`relative bg-white shadow-lg ring-1 ${
                      hasSearchHit
                        ? 'ring-2 ring-amber-400'
                        : dark
                          ? 'ring-black/50'
                          : 'ring-black/10'
                    } ${activeTool ? 'cursor-crosshair' : ''}`}
                  >
                    <PdfPageCanvas
                      pdfDoc={pdfDoc}
                      pageNumber={pageNum}
                      scale={zoom * 1.25}
                      extraRotation={viewRotation}
                      className="block"
                    />

                    {/* Search hit badge */}
                    {hasSearchHit && (
                      <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-amber-400 text-zinc-950 text-[11px] font-semibold shadow">
                        Match on p. {pageNum}
                      </div>
                    )}

                    {/* Interactive annotation overlays */}
                    {pageComments.map((c) => (
                      <div
                        key={c.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectComment(c);
                        }}
                        style={{
                          left: `${c.x * 100}%`,
                          top: `${c.y * 100}%`,
                          width:
                            c.type === 'highlight'
                              ? `${(c.width ?? 0.28) * 100}%`
                              : c.type === 'image'
                                ? `${(c.width ?? 0.32) * 100}%`
                                : undefined,
                          height: c.type === 'highlight' ? `${(c.height ?? 0.032) * 100}%` : undefined,
                        }}
                        className="absolute group z-10 cursor-pointer"
                      >
                        {c.type === 'image' && c.imageDataUrl && (
                          <div className="relative w-full ring-1 ring-transparent group-hover:ring-[#b70228] rounded-xs">
                            <img
                              src={c.imageDataUrl}
                              alt={c.text}
                              draggable={false}
                              className="w-full h-auto block select-none pointer-events-none"
                            />
                            <div className="hidden group-hover:flex absolute -bottom-3 left-1/2 -translate-x-1/2 items-center gap-0.5 bg-zinc-900/90 text-white rounded-full px-1.5 py-0.5 shadow">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onResizeImage(c.id, -0.05);
                                }}
                                title="Make smaller"
                                className="p-0.5 hover:text-amber-300 cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onResizeImage(c.id, 0.05);
                                }}
                                title="Make larger"
                                className="p-0.5 hover:text-amber-300 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        )}
                        {c.type === 'highlight' && (
                          <div className="w-full h-full bg-yellow-300/45 border border-yellow-500/40 rounded-xs" />
                        )}
                        {c.type === 'note' && (
                          <div
                            title={`${c.author}: ${c.text}`}
                            className="flex items-start gap-1.5 bg-amber-100 text-amber-950 border border-amber-400 rounded-md px-2 py-1 shadow-md max-w-[200px]"
                          >
                            <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-700" />
                            <span className="text-[11px] leading-tight line-clamp-2">{c.text}</span>
                          </div>
                        )}
                        {c.type === 'freetext' && (
                          <div className="px-1.5 py-0.5 text-xs font-medium text-slate-900 bg-white/85 border border-blue-400/60 rounded shadow-xs whitespace-nowrap">
                            {c.text}
                          </div>
                        )}
                        {c.type === 'stamp' && (
                          <div className="px-2.5 py-0.5 border-2 border-teal-600 text-teal-700 font-bold text-xs tracking-wider uppercase rounded-xs bg-white/75">
                            {c.text || 'APPROVED'}
                          </div>
                        )}
                        {c.type === 'checkmark' && (
                          <div className="w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-700 flex items-center justify-center">
                            <Check className="w-4 h-4 stroke-[3]" />
                          </div>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteComment(c.id);
                          }}
                          title="Delete annotation"
                          className="hidden group-hover:flex absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-red-600 text-white items-center justify-center shadow cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <span
                    className={`mt-1.5 text-[11px] font-medium tabular-nums ${
                      dark ? 'text-zinc-400' : 'text-zinc-500'
                    }`}
                  >
                    Page {pageNum} of {pageCount}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
