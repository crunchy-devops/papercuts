import React, { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, FilePlus2, Files, Scissors, Stamp, Trash2, X } from 'lucide-react';
import { formatFileSize } from '../lib/pdfEngine';
import type { DocMetadata } from '../types';

interface ModalShellProps {
  title: string;
  dark: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({ title, dark, onClose, children }) => (
  <div
    onClick={onClose}
    className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className={`w-full max-w-lg rounded-xl border shadow-2xl overflow-hidden ${
        dark
          ? 'bg-[#202026] border-[#383846] text-zinc-100'
          : 'bg-white border-[#d6d6e0] text-zinc-900'
      }`}
    >
      <div
        className={`px-4 py-3 border-b flex items-center justify-between ${
          dark ? 'border-[#32323e]' : 'border-[#e6e6ee]'
        }`}
      >
        <h3 className="text-sm font-semibold">{title}</h3>
        <button
          onClick={onClose}
          className="p-1 rounded-md opacity-60 hover:opacity-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4">{children}</div>
    </div>
  </div>
);

/* ---------------- Document Properties Modal ---------------- */

interface PropertiesModalProps {
  dark: boolean;
  fileName: string;
  pageCount: number;
  metadata: DocMetadata;
  onClose: () => void;
  onSave: (fields: { title: string; author: string; subject: string; keywords: string }) => void;
}

export const PropertiesModal: React.FC<PropertiesModalProps> = ({
  dark,
  fileName,
  pageCount,
  metadata,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState(metadata.title);
  const [author, setAuthor] = useState(metadata.author);
  const [subject, setSubject] = useState(metadata.subject);
  const [keywords, setKeywords] = useState(metadata.keywords);

  const inputCls = `w-full px-2.5 py-1.5 rounded-md border text-xs outline-none focus:border-[#b70228] ${
    dark
      ? 'bg-[#17171c] border-[#343440] text-zinc-100'
      : 'bg-[#f9f9fb] border-[#d6d6e0] text-zinc-900'
  }`;

  return (
    <ModalShell title="Document Properties" dark={dark} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ title, author, subject, keywords });
          onClose();
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <span className="opacity-60 block">File</span>
            <span className="font-medium truncate block">{fileName}</span>
          </div>
          <div>
            <span className="opacity-60 block">Pages / Size</span>
            <span className="font-medium">
              {pageCount} pages · {formatFileSize(metadata.fileSizeBytes)}
            </span>
          </div>
          <div>
            <span className="opacity-60 block">Page Size</span>
            <span className="font-medium">{metadata.pageSizeLabel}</span>
          </div>
          <div>
            <span className="opacity-60 block">PDF Version</span>
            <span className="font-medium">PDF {metadata.pdfVersion}</span>
          </div>
        </div>

        <hr className={dark ? 'border-[#32323e]' : 'border-[#e6e6ee]'} />

        <div className="space-y-2.5 text-xs">
          <label className="block">
            <span className="opacity-70 block mb-1">Title</span>
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="block">
            <span className="opacity-70 block mb-1">Author</span>
            <input className={inputCls} value={author} onChange={(e) => setAuthor(e.target.value)} />
          </label>
          <label className="block">
            <span className="opacity-70 block mb-1">Subject</span>
            <input
              className={inputCls}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="opacity-70 block mb-1">Keywords (comma-separated)</span>
            <input
              className={inputCls}
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
            />
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className={`px-3 py-1.5 rounded-md text-xs border cursor-pointer ${
              dark ? 'border-[#3a3a46] hover:bg-[#2b2b34]' : 'border-[#d6d6e0] hover:bg-[#f2f2f6]'
            }`}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-[#b70228] hover:bg-[#9c0222] text-white cursor-pointer"
          >
            Save Metadata
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ---------------- Split Document Modal ---------------- */

interface SplitModalProps {
  dark: boolean;
  pageCount: number;
  onClose: () => void;
  onSplit: (everyN: number) => void;
}

export const SplitModal: React.FC<SplitModalProps> = ({ dark, pageCount, onClose, onSplit }) => {
  const [everyN, setEveryN] = useState(1);
  const parts = Math.ceil(pageCount / Math.max(1, everyN));

  return (
    <ModalShell title="Split Document" dark={dark} onClose={onClose}>
      <div className="space-y-4 text-xs">
        <p className="opacity-80">
          Divide this {pageCount}-page document into separate PDF files downloaded directly to your
          device.
        </p>
        <label className="block">
          <span className="opacity-70 block mb-1.5">Pages per output file</span>
          <input
            type="number"
            min={1}
            max={Math.max(1, pageCount)}
            value={everyN}
            onChange={(e) => setEveryN(Math.max(1, Number(e.target.value) || 1))}
            className={`w-28 px-2.5 py-1.5 rounded-md border outline-none ${
              dark ? 'bg-[#17171c] border-[#343440]' : 'bg-[#f9f9fb] border-[#d6d6e0]'
            }`}
          />
        </label>
        <div
          className={`p-3 rounded-lg border ${
            dark ? 'bg-[#19191f] border-[#31313d]' : 'bg-[#f6f6fa] border-[#e2e2ec]'
          }`}
        >
          Creates <strong>{parts}</strong> PDF {parts === 1 ? 'file' : 'files'} from {pageCount}{' '}
          pages.
        </div>
        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className={`px-3 py-1.5 rounded-md border cursor-pointer ${
              dark ? 'border-[#3a3a46]' : 'border-[#d6d6e0]'
            }`}
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onSplit(everyN);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-medium bg-[#b70228] hover:bg-[#9c0222] text-white cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5" />
            Split &amp; Download
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------------- Combine Files Modal ---------------- */

interface CombineModalProps {
  dark: boolean;
  openTabs: { name: string; bytes: Uint8Array }[];
  onClose: () => void;
  onCombine: (files: { name: string; bytes: Uint8Array }[]) => void;
}

export const CombineModal: React.FC<CombineModalProps> = ({
  dark,
  openTabs,
  onClose,
  onCombine,
}) => {
  const [files, setFiles] = useState<{ name: string; bytes: Uint8Array }[]>(() => [...openTabs]);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleAddFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list) return;
    const added: { name: string; bytes: Uint8Array }[] = [];
    for (const f of Array.from(list)) {
      const buf = new Uint8Array(await f.arrayBuffer());
      added.push({ name: f.name, bytes: buf });
    }
    setFiles((prev) => [...prev, ...added]);
    e.target.value = '';
  };

  const move = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= files.length) return;
    const copy = [...files];
    const [item] = copy.splice(idx, 1);
    copy.splice(next, 0, item);
    setFiles(copy);
  };

  return (
    <ModalShell title="Combine PDF Files" dark={dark} onClose={onClose}>
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <span className="opacity-75">Add and arrange PDFs to merge into one document.</span>
          <button
            onClick={() => fileRef.current?.click()}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-medium cursor-pointer ${
              dark
                ? 'border-[#3a3a48] bg-[#282832] hover:bg-[#323240]'
                : 'border-[#d4d4de] bg-[#f7f7fa] hover:bg-[#ededf4]'
            }`}
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            Add PDFs…
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="hidden"
            onChange={(e) => void handleAddFiles(e)}
          />
        </div>

        <div
          className={`max-h-56 overflow-y-auto pdf-scroll rounded-lg border divide-y ${
            dark
              ? 'border-[#32323e] divide-[#2d2d38] bg-[#18181d]'
              : 'border-[#e0e0ea] divide-[#ebebf2] bg-[#fafafa]'
          }`}
        >
          {files.length === 0 ? (
            <div className="p-6 text-center opacity-60">
              No files selected yet. Click &ldquo;Add PDFs…&rdquo; to begin.
            </div>
          ) : (
            files.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="flex items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0">
                  <div className="font-medium truncate">{f.name}</div>
                  <div className="text-[10px] opacity-55">{formatFileSize(f.bytes.byteLength)}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    className="p-1 rounded opacity-70 hover:opacity-100 disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    disabled={idx === files.length - 1}
                    onClick={() => move(idx, 1)}
                    className="p-1 rounded opacity-70 hover:opacity-100 disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 rounded opacity-70 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className={`px-3 py-1.5 rounded-md border cursor-pointer ${
              dark ? 'border-[#3a3a46]' : 'border-[#d6d6e0]'
            }`}
          >
            Cancel
          </button>
          <button
            disabled={files.length < 2}
            onClick={() => {
              onCombine(files);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-medium bg-[#b70228] hover:bg-[#9c0222] text-white disabled:opacity-40 cursor-pointer"
          >
            <Files className="w-3.5 h-3.5" />
            Combine ({files.length})
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------------- Watermark Modal ---------------- */

interface WatermarkModalProps {
  dark: boolean;
  onClose: () => void;
  onApply: (text: string, opacity: number) => void;
}

export const WatermarkModal: React.FC<WatermarkModalProps> = ({ dark, onClose, onApply }) => {
  const [text, setText] = useState('CONFIDENTIAL');
  const [opacity, setOpacity] = useState(0.22);

  return (
    <ModalShell title="Add Watermark" dark={dark} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onApply(text.trim(), opacity);
          onClose();
        }}
        className="space-y-4 text-xs"
      >
        <label className="block">
          <span className="opacity-70 block mb-1">Watermark text</span>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className={`w-full px-2.5 py-1.5 rounded-md border outline-none ${
              dark ? 'bg-[#17171c] border-[#343440]' : 'bg-[#f9f9fb] border-[#d6d6e0]'
            }`}
          />
        </label>
        <label className="block">
          <span className="opacity-70 block mb-1">Opacity ({Math.round(opacity * 100)}%)</span>
          <input
            type="range"
            min={0.08}
            max={0.65}
            step={0.02}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
            className="w-full accent-[#b70228]"
          />
        </label>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className={`px-3 py-1.5 rounded-md border cursor-pointer ${
              dark ? 'border-[#3a3a46]' : 'border-[#d6d6e0]'
            }`}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-medium bg-[#b70228] hover:bg-[#9c0222] text-white cursor-pointer"
          >
            <Stamp className="w-3.5 h-3.5" />
            Apply to All Pages
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ---------------- Comment Input Modal ---------------- */

interface CommentPromptModalProps {
  dark: boolean;
  kind: 'note' | 'freetext';
  onClose: () => void;
  onSubmit: (text: string) => void;
}

export const CommentPromptModal: React.FC<CommentPromptModalProps> = ({
  dark,
  kind,
  onClose,
  onSubmit,
}) => {
  const [text, setText] = useState('');
  return (
    <ModalShell
      title={kind === 'note' ? 'Add Sticky Note' : 'Add Text Box'}
      dark={dark}
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onSubmit(text.trim());
          onClose();
        }}
        className="space-y-3 text-xs"
      >
        <textarea
          autoFocus
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={kind === 'note' ? 'Write your review comment…' : 'Enter text to place on page…'}
          className={`w-full px-2.5 py-2 rounded-md border outline-none resize-none ${
            dark ? 'bg-[#17171c] border-[#343440]' : 'bg-[#f9f9fb] border-[#d6d6e0]'
          }`}
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className={`px-3 py-1.5 rounded-md border cursor-pointer ${
              dark ? 'border-[#3a3a46]' : 'border-[#d6d6e0]'
            }`}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-md font-medium bg-[#b70228] hover:bg-[#9c0222] text-white cursor-pointer"
          >
            Place on Page
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
