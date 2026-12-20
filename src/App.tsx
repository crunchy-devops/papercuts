import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Command,
  Download,
  FileText,
  FolderOpen,
  ImagePlus,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  PanelLeft,
  PanelRight,
  Plus,
  Redo2,
  RotateCw,
  Search,
  Sun,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CommandPalette } from './components/CommandPalette';
import {
  CombineModal,
  CommentPromptModal,
  PropertiesModal,
  SplitModal,
  WatermarkModal,
} from './components/Modals';
import { OrganizePagesView } from './components/OrganizePagesView';
import { PdfCanvasView } from './components/PdfCanvasView';
import { RightInspector } from './components/RightInspector';
import { ToolsPanel } from './components/ToolsPanel';
import { WelcomeHome } from './components/WelcomeHome';
import {
  addWatermarkToPdf,
  burnCommentsIntoPdf,
  combinePdfFiles,
  createBlankPdf,
  deletePagesInPdf,
  downloadBlob,
  duplicatePagesInPdf,
  extractPagesFromPdf,
  generateShowcasePdf,
  imageFileToPng,
  insertBlankPageInPdf,
  inspectPdfBytes,
  movePageInPdf,
  reversePagesInPdf,
  rotatePagesInPdf,
  splitPdfEveryN,
  updatePdfMetadata,
  type PdfJsDoc,
} from './lib/pdfEngine';
import type {
  ActiveAnnotationTool,
  InspectorTab,
  LayoutMode,
  PdfComment,
  PdfTab,
} from './types';

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function App() {
  const [dark, setDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('pdfcraft-theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [tabs, setTabs] = useState<PdfTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [pdfDocs, setPdfDocs] = useState<Record<string, PdfJsDoc>>({});

  const [showToolsPanel, setShowToolsPanel] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('pages');
  const [activeTool, setActiveTool] = useState<ActiveAnnotationTool>(null);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findCursor, setFindCursor] = useState(0);

  const [modal, setModal] = useState<
    null | 'properties' | 'split' | 'combine' | 'watermark'
  >(null);
  const [pendingCommentPos, setPendingCommentPos] = useState<{
    kind: 'note' | 'freetext';
    pageIndex: number;
    x: number;
    y: number;
  } | null>(null);
  const [pendingImage, setPendingImage] = useState<{
    name: string;
    dataUrl: string;
    pngBytes: Uint8Array;
  } | null>(null);

  const [draggingOver, setDraggingOver] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('pdfcraft-theme', dark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [dark]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? null,
    [tabs, activeTabId],
  );

  const activePdfDoc = activeTab ? pdfDocs[`${activeTab.id}:${activeTab.revision}`] ?? null : null;

  const openPdfBytes = useCallback(
    async (name: string, bytes: Uint8Array, initialComments: PdfComment[] = []) => {
      try {
        const info = await inspectPdfBytes(bytes);
        const id = makeId();
        const rev = 1;
        const newTab: PdfTab = {
          id,
          name,
          bytes,
          revision: rev,
          pageCount: info.pageCount,
          currentPage: 1,
          zoom: 1,
          layoutMode: 'continuous',
          workspaceMode: 'view',
          readMode: false,
          viewRotation: 0,
          dirty: false,
          metadata: info.metadata,
          outline: info.outline,
          pageTexts: info.pageTexts,
          comments: initialComments,
          undoStack: [],
          redoStack: [],
        };
        setPdfDocs((prev) => ({ ...prev, [`${id}:${rev}`]: info.pdfDoc }));
        setTabs((prev) => [...prev, newTab]);
        setActiveTabId(id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to open PDF file.';
        showNotice(`Could not open ${name}: ${msg}`);
      }
    },
    [showNotice],
  );

  const updateTab = useCallback((id: string, updater: (t: PdfTab) => PdfTab) => {
    setTabs((prev) => prev.map((t) => (t.id === id ? updater(t) : t)));
  }, []);

  /** Applies a byte-level mutation with full undo history and PDF.js re-inspection */
  const applyBytesEdit = useCallback(
    async (
      tab: PdfTab,
      label: string,
      newBytes: Uint8Array,
      nextComments?: PdfComment[],
    ) => {
      try {
        const info = await inspectPdfBytes(newBytes);
        const nextRev = tab.revision + 1;
        setPdfDocs((prev) => {
          const oldKey = `${tab.id}:${tab.revision}`;
          const oldDoc = prev[oldKey];
          if (oldDoc) {
            void oldDoc.destroy().catch(() => {});
          }
          const copy = { ...prev };
          delete copy[oldKey];
          copy[`${tab.id}:${nextRev}`] = info.pdfDoc;
          return copy;
        });

        updateTab(tab.id, (t) => ({
          ...t,
          bytes: newBytes,
          revision: nextRev,
          pageCount: info.pageCount,
          currentPage: Math.min(t.currentPage, Math.max(1, info.pageCount)),
          metadata: info.metadata,
          outline: info.outline,
          pageTexts: info.pageTexts,
          comments: nextComments ?? t.comments,
          dirty: true,
          undoStack: [
            ...t.undoStack.slice(-24),
            { label, bytes: t.bytes, comments: t.comments },
          ],
          redoStack: [],
        }));
        showNotice(label);
      } catch (err) {
        showNotice(err instanceof Error ? err.message : `Failed: ${label}`);
      }
    },
    [updateTab, showNotice],
  );

  const handleUndo = useCallback(async () => {
    if (!activeTab || activeTab.undoStack.length === 0) return;
    const entry = activeTab.undoStack[activeTab.undoStack.length - 1];
    try {
      const info = await inspectPdfBytes(entry.bytes);
      const nextRev = activeTab.revision + 1;
      setPdfDocs((prev) => {
        const oldKey = `${activeTab.id}:${activeTab.revision}`;
        const oldDoc = prev[oldKey];
        if (oldDoc) void oldDoc.destroy().catch(() => {});
        const copy = { ...prev };
        delete copy[oldKey];
        copy[`${activeTab.id}:${nextRev}`] = info.pdfDoc;
        return copy;
      });
      updateTab(activeTab.id, (t) => ({
        ...t,
        bytes: entry.bytes,
        revision: nextRev,
        pageCount: info.pageCount,
        currentPage: Math.min(t.currentPage, Math.max(1, info.pageCount)),
        metadata: info.metadata,
        outline: info.outline,
        pageTexts: info.pageTexts,
        comments: entry.comments,
        dirty: true,
        undoStack: t.undoStack.slice(0, -1),
        redoStack: [
          ...t.redoStack,
          { label: entry.label, bytes: t.bytes, comments: t.comments },
        ],
      }));
      showNotice(`Undid: ${entry.label}`);
    } catch {
      showNotice('Could not undo last edit.');
    }
  }, [activeTab, updateTab, showNotice]);

  const handleRedo = useCallback(async () => {
    if (!activeTab || activeTab.redoStack.length === 0) return;
    const entry = activeTab.redoStack[activeTab.redoStack.length - 1];
    try {
      const info = await inspectPdfBytes(entry.bytes);
      const nextRev = activeTab.revision + 1;
      setPdfDocs((prev) => {
        const oldKey = `${activeTab.id}:${activeTab.revision}`;
        const oldDoc = prev[oldKey];
        if (oldDoc) void oldDoc.destroy().catch(() => {});
        const copy = { ...prev };
        delete copy[oldKey];
        copy[`${activeTab.id}:${nextRev}`] = info.pdfDoc;
        return copy;
      });
      updateTab(activeTab.id, (t) => ({
        ...t,
        bytes: entry.bytes,
        revision: nextRev,
        pageCount: info.pageCount,
        currentPage: Math.min(t.currentPage, Math.max(1, info.pageCount)),
        metadata: info.metadata,
        outline: info.outline,
        pageTexts: info.pageTexts,
        comments: entry.comments,
        dirty: true,
        undoStack: [
          ...t.undoStack,
          { label: entry.label, bytes: t.bytes, comments: t.comments },
        ],
        redoStack: t.redoStack.slice(0, -1),
      }));
      showNotice(`Redid: ${entry.label}`);
    } catch {
      showNotice('Could not redo edit.');
    }
  }, [activeTab, updateTab, showNotice]);

  const handleOpenShowcase = useCallback(async () => {
    const bytes = await generateShowcasePdf();
    const starterComments: PdfComment[] = [
      {
        id: makeId(),
        pageIndex: 3,
        type: 'note',
        x: 0.14,
        y: 0.45,
        text: 'Try adding a reply in the Comments panel or click "Burn into PDF" to save permanently.',
        author: 'Reviewer',
        color: '#f59e0b',
        createdAt: new Date().toISOString(),
        replies: [
          {
            id: makeId(),
            author: 'Guest',
            text: 'Looks great — ready for review!',
            createdAt: new Date().toISOString(),
          },
        ],
      },
    ];
    await openPdfBytes('PdfCraft Showcase.pdf', bytes, starterComments);
  }, [openPdfBytes]);

  const handleCreateBlank = useCallback(async () => {
    const bytes = await createBlankPdf();
    await openPdfBytes('Untitled.pdf', bytes);
  }, [openPdfBytes]);

  const handleSaveDownload = useCallback(async () => {
    if (!activeTab) return;
    let outBytes = activeTab.bytes;
    if (activeTab.comments.length > 0) {
      outBytes = await burnCommentsIntoPdf(activeTab.bytes, activeTab.comments);
    }
    const safeBytes = new Uint8Array(outBytes);
    downloadBlob(safeBytes, activeTab.name, 'application/pdf');
    updateTab(activeTab.id, (t) => ({ ...t, dirty: false }));
    showNotice(`Saved ${activeTab.name}`);
  }, [activeTab, updateTab, showNotice]);

  const handleExportCurrentPng = useCallback(async () => {
    if (!activeTab || !activePdfDoc) return;
    const page = await activePdfDoc.getPage(activeTab.currentPage);
    const vp = page.getViewport({ scale: 2, rotation: (page.rotate + activeTab.viewRotation) % 360 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
    if (!blob) return;
    const stem = activeTab.name.replace(/\.pdf$/i, '');
    downloadBlob(blob, `${stem}_page_${activeTab.currentPage}.png`, 'image/png');
    showNotice(`Exported page ${activeTab.currentPage} as PNG`);
  }, [activeTab, activePdfDoc, showNotice]);

  // Search matches across all pages of activeTab
  const searchMatches = useMemo(() => {
    if (!activeTab || !findQuery.trim()) return [];
    const q = findQuery.trim().toLowerCase();
    const hits: { pageNumber: number; count: number }[] = [];
    activeTab.pageTexts.forEach((text, idx) => {
      const lower = text.toLowerCase();
      let pos = 0;
      let count = 0;
      while ((pos = lower.indexOf(q, pos)) !== -1) {
        count++;
        pos += q.length;
      }
      if (count > 0) hits.push({ pageNumber: idx + 1, count });
    });
    return hits;
  }, [activeTab, findQuery]);

  const matchingPageSet = useMemo(
    () => new Set(searchMatches.map((m) => m.pageNumber)),
    [searchMatches],
  );

  const jumpToSearchHit = useCallback(
    (nextIndex: number) => {
      if (!activeTab || searchMatches.length === 0) return;
      const wrapped = ((nextIndex % searchMatches.length) + searchMatches.length) % searchMatches.length;
      setFindCursor(wrapped);
      updateTab(activeTab.id, (t) => ({
        ...t,
        workspaceMode: 'view',
        currentPage: searchMatches[wrapped].pageNumber,
      }));
    },
    [activeTab, searchMatches, updateTab],
  );

  // Command dispatcher (shared by Tools Panel, Toolbar, and Cmd+K Palette)
  const runCommand = useCallback(
    async (command: string) => {
      switch (command) {
        case 'file.open':
          fileInputRef.current?.click();
          return;
        case 'file.showcase':
          await handleOpenShowcase();
          return;
        case 'create.blank':
          await handleCreateBlank();
          return;
        case 'page.combine':
          setModal('combine');
          return;
        case 'view.toggle_theme':
          setDark((d) => !d);
          return;
      }

      if (!activeTab) return;

      switch (command) {
        case 'file.save':
          await handleSaveDownload();
          break;
        case 'edit.undo':
          await handleUndo();
          break;
        case 'edit.redo':
          await handleRedo();
          break;
        case 'page.organize':
          setActiveTool(null);
          updateTab(activeTab.id, (t) => ({
            ...t,
            workspaceMode: t.workspaceMode === 'organize' ? 'view' : 'organize',
          }));
          break;
        case 'page.rotate_cw': {
          const next = await rotatePagesInPdf(activeTab.bytes, [activeTab.currentPage - 1], 90);
          await applyBytesEdit(activeTab, `Rotate page ${activeTab.currentPage} clockwise`, next);
          break;
        }
        case 'page.rotate_ccw': {
          const next = await rotatePagesInPdf(activeTab.bytes, [activeTab.currentPage - 1], -90);
          await applyBytesEdit(activeTab, `Rotate page ${activeTab.currentPage} counter-clockwise`, next);
          break;
        }
        case 'page.insert_blank': {
          const next = await insertBlankPageInPdf(activeTab.bytes, activeTab.currentPage - 1);
          await applyBytesEdit(activeTab, 'Insert blank page', next);
          break;
        }
        case 'page.duplicate': {
          const next = await duplicatePagesInPdf(activeTab.bytes, [activeTab.currentPage - 1]);
          await applyBytesEdit(activeTab, `Duplicate page ${activeTab.currentPage}`, next);
          break;
        }
        case 'page.reverse': {
          const next = await reversePagesInPdf(activeTab.bytes);
          await applyBytesEdit(activeTab, 'Reverse page order', next);
          break;
        }
        case 'page.delete': {
          if (activeTab.pageCount <= 1) {
            showNotice('Cannot delete the only page in a document.');
            return;
          }
          const next = await deletePagesInPdf(activeTab.bytes, [activeTab.currentPage - 1]);
          await applyBytesEdit(activeTab, `Delete page ${activeTab.currentPage}`, next);
          break;
        }
        case 'page.extract': {
          const extracted = await extractPagesFromPdf(activeTab.bytes, [activeTab.currentPage - 1]);
          const stem = activeTab.name.replace(/\.pdf$/i, '');
          await openPdfBytes(`${stem}_page_${activeTab.currentPage}.pdf`, extracted);
          showNotice(`Extracted page ${activeTab.currentPage} into new tab`);
          break;
        }
        case 'page.split':
          setModal('split');
          break;
        case 'edit.image':
          updateTab(activeTab.id, (t) => ({ ...t, workspaceMode: 'view' }));
          imageInputRef.current?.click();
          break;
        case 'edit.watermark':
          setModal('watermark');
          break;
        case 'doc.properties':
          setModal('properties');
          break;
        case 'comment.note':
          updateTab(activeTab.id, (t) => ({ ...t, workspaceMode: 'view' }));
          setActiveTool((cur) => (cur === 'note' ? null : 'note'));
          break;
        case 'comment.highlight':
          updateTab(activeTab.id, (t) => ({ ...t, workspaceMode: 'view' }));
          setActiveTool((cur) => (cur === 'highlight' ? null : 'highlight'));
          break;
        case 'comment.freetext':
          updateTab(activeTab.id, (t) => ({ ...t, workspaceMode: 'view' }));
          setActiveTool((cur) => (cur === 'freetext' ? null : 'freetext'));
          break;
        case 'comment.stamp':
          updateTab(activeTab.id, (t) => ({ ...t, workspaceMode: 'view' }));
          setActiveTool((cur) => (cur === 'stamp' ? null : 'stamp'));
          break;
        case 'sign.fill.check':
          updateTab(activeTab.id, (t) => ({ ...t, workspaceMode: 'view' }));
          setActiveTool((cur) => (cur === 'checkmark' ? null : 'checkmark'));
          break;
        case 'comment.list':
          setShowInspector(true);
          setInspectorTab('comments');
          break;
        case 'comment.flatten': {
          if (activeTab.comments.length === 0) {
            showNotice('No annotations to burn into PDF.');
            return;
          }
          const flattened = await burnCommentsIntoPdf(activeTab.bytes, activeTab.comments);
          await applyBytesEdit(activeTab, 'Burn annotations into PDF', flattened, []);
          break;
        }
        case 'export.png':
          await handleExportCurrentPng();
          break;
        case 'export.text': {
          const text = activeTab.pageTexts
            .map((t, i) => `--- Page ${i + 1} ---\n${t}`)
            .join('\n\n');
          const stem = activeTab.name.replace(/\.pdf$/i, '');
          downloadBlob(text, `${stem}.txt`, 'text/plain;charset=utf-8');
          showNotice(`Exported ${stem}.txt`);
          break;
        }
        case 'export.html': {
          const escapeHtml = (s: string) =>
            s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(
            activeTab.metadata.title || activeTab.name,
          )}</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:2rem auto;padding:0 1rem;line-height:1.6}section{margin-bottom:2rem;padding-bottom:1.5rem;border-bottom:1px solid #ddd}</style></head><body><h1>${escapeHtml(
            activeTab.metadata.title || activeTab.name,
          )}</h1>${activeTab.pageTexts
            .map((t, i) => `<section><h2>Page ${i + 1}</h2><p>${escapeHtml(t)}</p></section>`)
            .join('')}</body></html>`;
          const stem = activeTab.name.replace(/\.pdf$/i, '');
          downloadBlob(html, `${stem}.html`, 'text/html;charset=utf-8');
          showNotice(`Exported ${stem}.html`);
          break;
        }
        case 'view.continuous':
          updateTab(activeTab.id, (t) => ({ ...t, layoutMode: 'continuous', workspaceMode: 'view' }));
          break;
        case 'view.single':
          updateTab(activeTab.id, (t) => ({ ...t, layoutMode: 'single', workspaceMode: 'view' }));
          break;
        case 'view.twoup':
          updateTab(activeTab.id, (t) => ({ ...t, layoutMode: 'two-up', workspaceMode: 'view' }));
          break;
        case 'view.read_mode':
          updateTab(activeTab.id, (t) => ({ ...t, readMode: !t.readMode }));
          break;
        case 'view.find':
          setFindOpen(true);
          setTimeout(() => findInputRef.current?.focus(), 10);
          break;
      }
    },
    [
      activeTab,
      applyBytesEdit,
      handleCreateBlank,
      handleExportCurrentPng,
      handleOpenShowcase,
      handleRedo,
      handleSaveDownload,
      handleUndo,
      openPdfBytes,
      showNotice,
      updateTab,
    ],
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (mod && e.key.toLowerCase() === 'f' && activeTab) {
        e.preventDefault();
        setFindOpen(true);
        setTimeout(() => findInputRef.current?.focus(), 10);
        return;
      }
      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }
      if (mod && e.key.toLowerCase() === 's' && activeTab) {
        e.preventDefault();
        void handleSaveDownload();
        return;
      }
      if (mod && e.key.toLowerCase() === 'z' && !inInput && activeTab) {
        e.preventDefault();
        if (e.shiftKey) void handleRedo();
        else void handleUndo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y' && !inInput && activeTab) {
        e.preventDefault();
        void handleRedo();
        return;
      }
      if (e.key === 'Escape') {
        if (activeTool) setActiveTool(null);
        else if (findOpen) setFindOpen(false);
        return;
      }
      if (!inInput && activeTab && activeTab.workspaceMode === 'view') {
        if (e.key === 'ArrowRight') {
          updateTab(activeTab.id, (t) => ({
            ...t,
            currentPage: Math.min(t.pageCount, t.currentPage + (t.layoutMode === 'two-up' ? 2 : 1)),
          }));
        } else if (e.key === 'ArrowLeft') {
          updateTab(activeTab.id, (t) => ({
            ...t,
            currentPage: Math.max(1, t.currentPage - (t.layoutMode === 'two-up' ? 2 : 1)),
          }));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, activeTool, findOpen, handleRedo, handleSaveDownload, handleUndo, updateTab]);

  // Drag & drop PDF files anywhere
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDraggingOver(false);
    const files = Array.from(e.dataTransfer.files).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    );
    for (const file of files) {
      const buf = new Uint8Array(await file.arrayBuffer());
      await openPdfBytes(file.name, buf);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    for (const f of files) {
      const buf = new Uint8Array(await f.arrayBuffer());
      await openPdfBytes(f.name, buf);
    }
    e.target.value = '';
  };

  const closeTab = (id: string) => {
    const target = tabs.find((t) => t.id === id);
    if (target) {
      const key = `${target.id}:${target.revision}`;
      const doc = pdfDocs[key];
      if (doc) void doc.destroy().catch(() => {});
      setPdfDocs((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
    setTabs((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (activeTabId === id) {
        setActiveTabId(next.length > 0 ? next[next.length - 1].id : null);
      }
      return next;
    });
  };

  const handleImageInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const converted = await imageFileToPng(file);
      setPendingImage({
        name: file.name,
        dataUrl: converted.dataUrl,
        pngBytes: converted.pngBytes,
      });
      setActiveTool('image');
      showNotice(`Click anywhere on a page to place "${file.name}"`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Could not load image.');
    }
  };

  const handlePlaceAnnotation = (pageIndex: number, x: number, y: number) => {
    if (!activeTab || !activeTool) return;
    if (activeTool === 'image' && pendingImage) {
      const created: PdfComment = {
        id: makeId(),
        pageIndex,
        type: 'image',
        x,
        y,
        width: 0.34,
        imageDataUrl: pendingImage.dataUrl,
        imagePngBytes: pendingImage.pngBytes,
        text: `Image: ${pendingImage.name}`,
        author: 'Guest',
        color: '#d63b8f',
        createdAt: new Date().toISOString(),
        replies: [],
      };
      updateTab(activeTab.id, (t) => ({
        ...t,
        dirty: true,
        comments: [...t.comments, created],
      }));
      setPendingImage(null);
      setActiveTool(null);
      showNotice('Image placed — hover to resize or click Save to embed in PDF');
      return;
    }
    if (activeTool === 'note' || activeTool === 'freetext') {
      setPendingCommentPos({ kind: activeTool, pageIndex, x, y });
      return;
    }
    const created: PdfComment = {
      id: makeId(),
      pageIndex,
      type: activeTool,
      x,
      y,
      width: activeTool === 'highlight' ? 0.28 : undefined,
      height: activeTool === 'highlight' ? 0.032 : undefined,
      text:
        activeTool === 'stamp'
          ? 'APPROVED'
          : activeTool === 'highlight'
            ? 'Highlighted passage'
            : 'Checkmark',
      author: 'Guest',
      color: activeTool === 'highlight' ? '#fde047' : '#149ca8',
      createdAt: new Date().toISOString(),
      replies: [],
    };
    updateTab(activeTab.id, (t) => ({
      ...t,
      dirty: true,
      comments: [...t.comments, created],
    }));
    setActiveTool(null);
    setShowInspector(true);
    setInspectorTab('comments');
  };

  const isReadMode = !!activeTab?.readMode;

  const surfaceCls = dark
    ? 'bg-[#19191c] text-zinc-100'
    : 'bg-[#f1f1f3] text-zinc-900';

  const barCls = dark
    ? 'bg-[#222228] border-[#30303a] text-zinc-200'
    : 'bg-white border-[#dcdce4] text-zinc-800';

  const iconBtnCls = `p-1.5 rounded-md transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
    dark ? 'hover:bg-[#30303b]' : 'hover:bg-[#ededf4]'
  }`;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDraggingOver(false);
      }}
      onDrop={(e) => void handleDrop(e)}
      className={`h-screen w-screen flex flex-col overflow-hidden ${surfaceCls}`}
    >
      {/* Hidden file pickers */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => void handleFileInputChange(e)}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
        className="hidden"
        onChange={(e) => void handleImageInputChange(e)}
      />

      {/* Top Tab Strip + Brand Header */}
      <header
        className={`h-10 shrink-0 border-b flex items-center px-2 gap-2 select-none ${
          dark ? 'bg-[#1b1b20] border-[#2e2e36]' : 'bg-[#ececf0] border-[#d8d8e0]'
        }`}
      >
        <div className="flex items-center gap-2 pl-1 pr-2 shrink-0">
          <img src="/favicon.png" alt="PdfCraft" className="w-5 h-5 rounded-md" />
          <span className="text-xs font-bold tracking-tight">PdfCraft</span>
        </div>

        {/* Document Tabs */}
        <div className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
          {tabs.map((tab) => {
            const active = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                onClick={() => setActiveTabId(tab.id)}
                className={`group flex items-center gap-1.5 px-2.5 h-7 rounded-md text-xs max-w-[200px] shrink-0 cursor-pointer transition-colors ${
                  active
                    ? dark
                      ? 'bg-[#2a2a33] text-white font-medium shadow-xs'
                      : 'bg-white text-zinc-900 font-medium shadow-xs'
                    : dark
                      ? 'text-zinc-400 hover:bg-[#24242c]'
                      : 'text-zinc-600 hover:bg-[#e1e1e8]'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0 text-[#b70228]" />
                <span className="truncate">{tab.name}</span>
                {tab.dirty && (
                  <span
                    title="Unsaved changes"
                    className="w-1.5 h-1.5 rounded-full bg-[#b70228] shrink-0"
                  />
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tab.id);
                  }}
                  title="Close tab"
                  className="p-0.5 rounded opacity-50 hover:opacity-100 hover:bg-current/10 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
          <button
            onClick={() => fileInputRef.current?.click()}
            title="Open PDF (Ctrl+O)"
            className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 cursor-pointer ${
              dark ? 'hover:bg-[#2a2a33] text-zinc-400' : 'hover:bg-[#dfdfe8] text-zinc-600'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right Header Utilities */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setPaletteOpen(true)}
            title="Command palette (Ctrl+K)"
            className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
              dark
                ? 'border-[#343440] bg-[#24242c] text-zinc-300 hover:bg-[#2e2e38]'
                : 'border-[#d4d4de] bg-white text-zinc-600 hover:bg-[#f7f7fa]'
            }`}
          >
            <Command className="w-3 h-3" />
            <span>Tools</span>
            <kbd className="font-mono text-[10px] opacity-60">Ctrl+K</kbd>
          </button>
          <button
            onClick={() => setDark((d) => !d)}
            title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            className={iconBtnCls}
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Document Toolbar */}
      <div
        className={`h-11 shrink-0 border-b px-2.5 flex items-center justify-between gap-2 select-none ${barCls}`}
      >
        {/* Left: Panel Toggle + Open / Undo / Redo */}
        <div className="flex items-center gap-1">
          {!isReadMode && (
            <button
              onClick={() => setShowToolsPanel((v) => !v)}
              title="Toggle All tools panel"
              className={`${iconBtnCls} ${showToolsPanel ? 'text-[#b70228]' : ''}`}
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => fileInputRef.current?.click()}
            title="Open PDF…"
            className={iconBtnCls}
          >
            <FolderOpen className="w-4 h-4" />
          </button>

          {activeTab && (
            <>
              <div className="w-px h-5 bg-current/15 mx-1" />
              <button
                disabled={activeTab.undoStack.length === 0}
                onClick={() => void handleUndo()}
                title={
                  activeTab.undoStack.length > 0
                    ? `Undo ${activeTab.undoStack[activeTab.undoStack.length - 1].label}`
                    : 'Undo'
                }
                className={iconBtnCls}
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                disabled={activeTab.redoStack.length === 0}
                onClick={() => void handleRedo()}
                title={
                  activeTab.redoStack.length > 0
                    ? `Redo ${activeTab.redoStack[activeTab.redoStack.length - 1].label}`
                    : 'Redo'
                }
                className={iconBtnCls}
              >
                <Redo2 className="w-4 h-4" />
              </button>
              <div className="w-px h-5 bg-current/15 mx-1" />
              <button
                onClick={() => void runCommand('page.organize')}
                title="Organize pages grid"
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  activeTab.workspaceMode === 'organize'
                    ? 'bg-[#b70228] text-white'
                    : dark
                      ? 'hover:bg-[#30303b]'
                      : 'hover:bg-[#ededf4]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Organize</span>
              </button>
              <button
                onClick={() => void runCommand('edit.image')}
                title="Add image to PDF"
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  activeTool === 'image'
                    ? 'bg-[#b70228] text-white'
                    : dark
                      ? 'hover:bg-[#30303b]'
                      : 'hover:bg-[#ededf4]'
                }`}
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Add Image</span>
              </button>
            </>
          )}
        </div>

        {/* Center: Page Navigation & Zoom */}
        {activeTab ? (
          <div className="flex items-center gap-1.5">
            <button
              disabled={activeTab.currentPage <= 1}
              onClick={() =>
                updateTab(activeTab.id, (t) => ({
                  ...t,
                  currentPage: Math.max(1, t.currentPage - 1),
                }))
              }
              title="Previous page"
              className={iconBtnCls}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1 text-xs tabular-nums">
              <input
                type="number"
                min={1}
                max={activeTab.pageCount}
                value={activeTab.currentPage}
                onChange={(e) => {
                  const val = Math.max(
                    1,
                    Math.min(activeTab.pageCount, Number(e.target.value) || 1),
                  );
                  updateTab(activeTab.id, (t) => ({ ...t, currentPage: val }));
                }}
                className={`w-11 text-center py-0.5 rounded border text-xs outline-none ${
                  dark
                    ? 'bg-[#17171c] border-[#363644]'
                    : 'bg-[#f6f6fa] border-[#d6d6e0]'
                }`}
              />
              <span className="opacity-60">/ {activeTab.pageCount}</span>
            </div>
            <button
              disabled={activeTab.currentPage >= activeTab.pageCount}
              onClick={() =>
                updateTab(activeTab.id, (t) => ({
                  ...t,
                  currentPage: Math.min(t.pageCount, t.currentPage + 1),
                }))
              }
              title="Next page"
              className={iconBtnCls}
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="w-px h-5 bg-current/15 mx-1 hidden sm:block" />

            <button
              onClick={() =>
                updateTab(activeTab.id, (t) => ({
                  ...t,
                  zoom: Math.max(0.4, Number((t.zoom - 0.15).toFixed(2))),
                }))
              }
              title="Zoom out"
              className={`${iconBtnCls} hidden sm:inline-flex`}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => updateTab(activeTab.id, (t) => ({ ...t, zoom: 1 }))}
              title="Reset zoom to 100%"
              className="hidden sm:inline-block text-xs tabular-nums px-1.5 py-0.5 rounded hover:bg-current/10 cursor-pointer min-w-[46px] text-center"
            >
              {Math.round(activeTab.zoom * 100)}%
            </button>
            <button
              onClick={() =>
                updateTab(activeTab.id, (t) => ({
                  ...t,
                  zoom: Math.min(2.6, Number((t.zoom + 0.15).toFixed(2))),
                }))
              }
              title="Zoom in"
              className={`${iconBtnCls} hidden sm:inline-flex`}
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <div className="w-px h-5 bg-current/15 mx-1 hidden md:block" />

            {/* Layout mode switcher */}
            {(
              [
                ['continuous', BookOpen, 'Continuous scroll'],
                ['single', FileText, 'Single page'],
                ['two-up', Columns2, 'Two-up facing'],
              ] as [LayoutMode, React.ComponentType<{ className?: string }>, string][]
            ).map(([mode, Icon, label]) => (
              <button
                key={mode}
                onClick={() =>
                  updateTab(activeTab.id, (t) => ({
                    ...t,
                    layoutMode: mode,
                    workspaceMode: 'view',
                  }))
                }
                title={label}
                className={`${iconBtnCls} hidden md:inline-flex ${
                  activeTab.layoutMode === mode && activeTab.workspaceMode === 'view'
                    ? 'text-[#b70228] bg-[#b70228]/10'
                    : ''
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            ))}

            <button
              onClick={() =>
                updateTab(activeTab.id, (t) => ({
                  ...t,
                  viewRotation: (t.viewRotation + 90) % 360,
                }))
              }
              title="Rotate view 90°"
              className={`${iconBtnCls} hidden lg:inline-flex`}
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="text-xs opacity-60 hidden sm:block">
            Open a PDF or try the built-in Showcase document
          </div>
        )}

        {/* Right: Find, Read mode, Save, Inspector Toggle */}
        <div className="flex items-center gap-1">
          {activeTab && (
            <>
              <button
                onClick={() => {
                  setFindOpen((v) => !v);
                  setTimeout(() => findInputRef.current?.focus(), 10);
                }}
                title="Find text (Ctrl+F)"
                className={`${iconBtnCls} ${findOpen ? 'text-[#b70228]' : ''}`}
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                onClick={() =>
                  updateTab(activeTab.id, (t) => ({ ...t, readMode: !t.readMode }))
                }
                title={isReadMode ? 'Exit Read mode' : 'Read mode'}
                className={`${iconBtnCls} ${isReadMode ? 'text-[#b70228]' : ''}`}
              >
                {isReadMode ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
              <button
                onClick={() => void handleSaveDownload()}
                title="Save / Download PDF (Ctrl+S)"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#b70228] hover:bg-[#9c0222] text-white transition-colors cursor-pointer ml-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Save</span>
              </button>
              {!isReadMode && (
                <button
                  onClick={() => setShowInspector((v) => !v)}
                  title="Toggle Inspector panel"
                  className={`${iconBtnCls} ${showInspector ? 'text-[#b70228]' : ''}`}
                >
                  <PanelRight className="w-4 h-4" />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Find Bar */}
      {findOpen && activeTab && (
        <div
          className={`px-3 py-1.5 border-b flex items-center justify-end gap-2 text-xs ${
            dark ? 'bg-[#1e1e24] border-[#2e2e36]' : 'bg-[#f8f8fb] border-[#dedee6]'
          }`}
        >
          <Search className="w-3.5 h-3.5 opacity-55" />
          <input
            ref={findInputRef}
            type="text"
            value={findQuery}
            onChange={(e) => {
              setFindQuery(e.target.value);
              setFindCursor(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                jumpToSearchHit(e.shiftKey ? findCursor - 1 : findCursor + 1);
              }
            }}
            placeholder="Find in document…"
            className={`w-56 px-2 py-1 rounded border outline-none text-xs ${
              dark ? 'bg-[#151519] border-[#353542]' : 'bg-white border-[#d6d6e0]'
            }`}
          />
          <span className="tabular-nums opacity-70 min-w-[78px] text-center">
            {findQuery.trim()
              ? searchMatches.length > 0
                ? `${Math.min(findCursor + 1, searchMatches.length)} / ${searchMatches.length} pages`
                : 'No matches'
              : ''}
          </span>
          <button
            disabled={searchMatches.length === 0}
            onClick={() => jumpToSearchHit(findCursor - 1)}
            className={iconBtnCls}
            title="Previous match"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            disabled={searchMatches.length === 0}
            onClick={() => jumpToSearchHit(findCursor + 1)}
            className={iconBtnCls}
            title="Next match"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              setFindOpen(false);
              setFindQuery('');
            }}
            className={iconBtnCls}
            title="Close find bar"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 3-Pane Workspace */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Left: All Tools Panel */}
        {showToolsPanel && !isReadMode && (
          <ToolsPanel
            dark={dark}
            hasDoc={!!activeTab}
            activeAnnotationTool={activeTool}
            workspaceMode={activeTab?.workspaceMode ?? 'view'}
            onCommand={(cmd) => void runCommand(cmd)}
          />
        )}

        {/* Center Viewport */}
        <main className="flex-1 min-w-0 h-full relative">
          {!activeTab || !activePdfDoc ? (
            <WelcomeHome
              dark={dark}
              onOpenFile={() => fileInputRef.current?.click()}
              onOpenShowcase={() => void handleOpenShowcase()}
              onCreateBlank={() => void handleCreateBlank()}
              onOpenCombine={() => setModal('combine')}
            />
          ) : activeTab.workspaceMode === 'organize' ? (
            <OrganizePagesView
              pdfDoc={activePdfDoc}
              pageCount={activeTab.pageCount}
              dark={dark}
              onRotate={async (indices, deg) => {
                const next = await rotatePagesInPdf(activeTab.bytes, indices, deg);
                await applyBytesEdit(activeTab, `Rotate ${indices.length} page(s)`, next);
              }}
              onDelete={async (indices) => {
                const next = await deletePagesInPdf(activeTab.bytes, indices);
                await applyBytesEdit(activeTab, `Delete ${indices.length} page(s)`, next);
              }}
              onDuplicate={async (indices) => {
                const next = await duplicatePagesInPdf(activeTab.bytes, indices);
                await applyBytesEdit(activeTab, `Duplicate ${indices.length} page(s)`, next);
              }}
              onExtract={async (indices) => {
                const extracted = await extractPagesFromPdf(activeTab.bytes, indices);
                const stem = activeTab.name.replace(/\.pdf$/i, '');
                await openPdfBytes(`${stem}_extracted.pdf`, extracted);
                showNotice(`Extracted ${indices.length} page(s) into a new tab`);
              }}
              onInsertBlank={async (afterIdx) => {
                const next = await insertBlankPageInPdf(activeTab.bytes, afterIdx);
                await applyBytesEdit(activeTab, 'Insert blank page', next);
              }}
              onMovePage={async (from, to) => {
                const next = await movePageInPdf(activeTab.bytes, from, to);
                await applyBytesEdit(activeTab, `Move page ${from + 1} to ${to + 1}`, next);
              }}
              onReverse={async () => {
                const next = await reversePagesInPdf(activeTab.bytes);
                await applyBytesEdit(activeTab, 'Reverse page order', next);
              }}
              onOpenSplit={() => setModal('split')}
              onOpenPageInViewer={(pageNum) =>
                updateTab(activeTab.id, (t) => ({
                  ...t,
                  workspaceMode: 'view',
                  currentPage: pageNum,
                }))
              }
              onClose={() =>
                updateTab(activeTab.id, (t) => ({ ...t, workspaceMode: 'view' }))
              }
            />
          ) : (
            <PdfCanvasView
              pdfDoc={activePdfDoc}
              pageCount={activeTab.pageCount}
              currentPage={activeTab.currentPage}
              zoom={activeTab.zoom}
              layoutMode={activeTab.layoutMode}
              viewRotation={activeTab.viewRotation}
              dark={dark}
              comments={activeTab.comments}
              activeTool={activeTool}
              pendingImageName={pendingImage?.name ?? null}
              searchQuery={findQuery}
              matchingPages={matchingPageSet}
              onPageVisible={(p) =>
                updateTab(activeTab.id, (t) =>
                  t.currentPage === p ? t : { ...t, currentPage: p },
                )
              }
              onPlaceAnnotation={handlePlaceAnnotation}
              onDeleteComment={(commentId) =>
                updateTab(activeTab.id, (t) => ({
                  ...t,
                  dirty: true,
                  comments: t.comments.filter((c) => c.id !== commentId),
                }))
              }
              onResizeImage={(commentId, deltaWidth) =>
                updateTab(activeTab.id, (t) => ({
                  ...t,
                  dirty: true,
                  comments: t.comments.map((c) =>
                    c.id === commentId
                      ? {
                          ...c,
                          width: Math.max(0.08, Math.min(0.92, (c.width ?? 0.34) + deltaWidth)),
                        }
                      : c,
                  ),
                }))
              }
              onSelectComment={() => {
                setShowInspector(true);
                setInspectorTab('comments');
              }}
            />
          )}

          {/* Drag-and-drop overlay */}
          {draggingOver && (
            <div className="absolute inset-0 z-40 bg-[#b70228]/15 border-4 border-dashed border-[#b70228] flex items-center justify-center backdrop-blur-[1px] pointer-events-none">
              <div className="px-5 py-3 rounded-xl bg-[#b70228] text-white text-sm font-semibold shadow-xl">
                Drop PDF files to open in PdfCraft
              </div>
            </div>
          )}

          {/* Transient feedback toast */}
          {notice && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-lg text-xs font-medium bg-zinc-900 text-white shadow-lg border border-white/10">
              {notice}
            </div>
          )}
        </main>

        {/* Right: Inspector Panel */}
        {activeTab && activePdfDoc && showInspector && !isReadMode && (
          <RightInspector
            dark={dark}
            pdfDoc={activePdfDoc}
            pageCount={activeTab.pageCount}
            currentPage={activeTab.currentPage}
            activeTab={inspectorTab}
            outline={activeTab.outline}
            comments={activeTab.comments}
            pageTexts={activeTab.pageTexts}
            onTabChange={setInspectorTab}
            onJumpToPage={(pageNum) =>
              updateTab(activeTab.id, (t) => ({
                ...t,
                workspaceMode: 'view',
                currentPage: pageNum,
              }))
            }
            onDeleteComment={(commentId) =>
              updateTab(activeTab.id, (t) => ({
                ...t,
                dirty: true,
                comments: t.comments.filter((c) => c.id !== commentId),
              }))
            }
            onReplyComment={(commentId, replyText) =>
              updateTab(activeTab.id, (t) => ({
                ...t,
                dirty: true,
                comments: t.comments.map((c) =>
                  c.id === commentId
                    ? {
                        ...c,
                        replies: [
                          ...c.replies,
                          {
                            id: makeId(),
                            author: 'Guest',
                            text: replyText,
                            createdAt: new Date().toISOString(),
                          },
                        ],
                      }
                    : c,
                ),
              }))
            }
            onBurnComments={() => void runCommand('comment.flatten')}
          />
        )}
      </div>

      {/* Command Palette */}
      <CommandPalette
        open={paletteOpen}
        dark={dark}
        hasDoc={!!activeTab}
        onClose={() => setPaletteOpen(false)}
        onSelect={(cmd) => void runCommand(cmd)}
      />

      {/* Modals */}
      {modal === 'properties' && activeTab && (
        <PropertiesModal
          dark={dark}
          fileName={activeTab.name}
          pageCount={activeTab.pageCount}
          metadata={activeTab.metadata}
          onClose={() => setModal(null)}
          onSave={async (fields) => {
            const next = await updatePdfMetadata(activeTab.bytes, fields);
            await applyBytesEdit(activeTab, 'Update document properties', next);
          }}
        />
      )}

      {modal === 'split' && activeTab && (
        <SplitModal
          dark={dark}
          pageCount={activeTab.pageCount}
          onClose={() => setModal(null)}
          onSplit={async (everyN) => {
            const parts = await splitPdfEveryN(activeTab.bytes, activeTab.name, everyN);
            parts.forEach((p, idx) => {
              setTimeout(() => {
                downloadBlob(new Uint8Array(p.bytes), p.name, 'application/pdf');
              }, idx * 140);
            });
            showNotice(`Split into ${parts.length} PDF file(s)`);
          }}
        />
      )}

      {modal === 'combine' && (
        <CombineModal
          dark={dark}
          openTabs={tabs.map((t) => ({ name: t.name, bytes: t.bytes }))}
          onClose={() => setModal(null)}
          onCombine={async (files) => {
            const merged = await combinePdfFiles(files);
            await openPdfBytes('Combined.pdf', merged);
            showNotice(`Combined ${files.length} PDF files`);
          }}
        />
      )}

      {modal === 'watermark' && activeTab && (
        <WatermarkModal
          dark={dark}
          onClose={() => setModal(null)}
          onApply={async (text, opacity) => {
            const next = await addWatermarkToPdf(activeTab.bytes, text, opacity);
            await applyBytesEdit(activeTab, `Add watermark "${text}"`, next);
          }}
        />
      )}

      {pendingCommentPos && activeTab && (
        <CommentPromptModal
          dark={dark}
          kind={pendingCommentPos.kind}
          onClose={() => {
            setPendingCommentPos(null);
            setActiveTool(null);
          }}
          onSubmit={(text) => {
            const created: PdfComment = {
              id: makeId(),
              pageIndex: pendingCommentPos.pageIndex,
              type: pendingCommentPos.kind,
              x: pendingCommentPos.x,
              y: pendingCommentPos.y,
              text,
              author: 'Guest',
              color: pendingCommentPos.kind === 'note' ? '#f59e0b' : '#2563eb',
              createdAt: new Date().toISOString(),
              replies: [],
            };
            updateTab(activeTab.id, (t) => ({
              ...t,
              dirty: true,
              comments: [...t.comments, created],
            }));
            setPendingCommentPos(null);
            setActiveTool(null);
            setShowInspector(true);
            setInspectorTab('comments');
          }}
        />
      )}
    </div>
  );
}

export default App;
