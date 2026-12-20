import React from 'react';
import {
  FilePlus2,
  Files,
  FolderOpen,
  LayoutGrid,
  MessageSquareText,
  Scissors,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface WelcomeHomeProps {
  dark: boolean;
  onOpenFile: () => void;
  onOpenShowcase: () => void;
  onCreateBlank: () => void;
  onOpenCombine: () => void;
}

export const WelcomeHome: React.FC<WelcomeHomeProps> = ({
  dark,
  onOpenFile,
  onOpenShowcase,
  onCreateBlank,
  onOpenCombine,
}) => {
  const cardBg = dark
    ? 'bg-[#222227] border-[#31313a] hover:border-[#4b4b59]'
    : 'bg-white border-[#dfdfe4] hover:border-[#b70228]/50';
  const muted = dark ? 'text-zinc-400' : 'text-zinc-600';

  const quickTools = [
    {
      title: 'Organize pages',
      desc: 'Rotate, reorder, insert, duplicate, extract, and delete pages in a visual grid.',
      icon: LayoutGrid,
      color: '#2D9D5B',
      action: onOpenShowcase,
    },
    {
      title: 'Combine files',
      desc: 'Merge multiple PDF documents together in custom order.',
      icon: Files,
      color: '#3A6FE8',
      action: onOpenCombine,
    },
    {
      title: 'Split document',
      desc: 'Divide a long PDF into evenly sized files every N pages.',
      icon: Scissors,
      color: '#D63B8F',
      action: onOpenShowcase,
    },
    {
      title: 'Comments & Markup',
      desc: 'Place sticky notes, highlights, text callouts, checkmarks, and stamps.',
      icon: MessageSquareText,
      color: '#E88A1A',
      action: onOpenShowcase,
    },
  ];

  return (
    <div className="h-full overflow-y-auto pdf-scroll flex items-center justify-center p-8">
      <div className="max-w-3xl w-full space-y-8">
        {/* Hero Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <img
            src="/pdfcraft-icon.png"
            alt="PdfCraft"
            className="w-16 h-16 rounded-2xl shadow-md shrink-0"
          />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Welcome to PdfCraft</h1>
            <p className={`text-sm mt-1 ${muted}`}>
              The PDF workbench — read, search, organize, annotate, combine, split, and inspect PDFs
              directly in your browser.
            </p>
          </div>
        </div>

        {/* Primary Actions + Drop Zone */}
        <div
          className={`rounded-xl border-2 border-dashed p-6 transition-colors ${
            dark
              ? 'border-[#383844] bg-[#1e1e23]'
              : 'border-[#d4d4dc] bg-white/80'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={onOpenFile}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-white bg-[#b70228] hover:bg-[#9c0222] transition-colors cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              Open PDF…
            </button>
            <button
              onClick={onOpenShowcase}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                dark
                  ? 'border-[#3a3a46] bg-[#28282f] hover:bg-[#32323c] text-zinc-100'
                  : 'border-[#d6d6de] bg-[#f7f7f9] hover:bg-[#ededf2] text-zinc-900'
              }`}
            >
              <Sparkles className="w-4 h-4 text-[#b70228]" />
              Open PdfCraft Showcase
            </button>
            <button
              onClick={onCreateBlank}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                dark
                  ? 'border-[#3a3a46] bg-transparent hover:bg-[#28282f] text-zinc-200'
                  : 'border-[#d6d6de] bg-transparent hover:bg-[#f2f2f5] text-zinc-800'
              }`}
            >
              <FilePlus2 className="w-4 h-4" />
              Blank PDF
            </button>
            <button
              onClick={onOpenCombine}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                dark
                  ? 'border-[#3a3a46] bg-transparent hover:bg-[#28282f] text-zinc-200'
                  : 'border-[#d6d6de] bg-transparent hover:bg-[#f2f2f5] text-zinc-800'
              }`}
            >
              <Files className="w-4 h-4" />
              Combine PDFs…
            </button>
          </div>
          <p className={`text-xs mt-4 ${muted}`}>
            Drop any <span className="font-mono">.pdf</span> file anywhere in this window to open it
            instantly, or press <kbd className="px-1.5 py-0.5 rounded border border-current/20 font-mono text-[11px]">Ctrl+K</kbd> to search all tools.
          </p>
        </div>

        {/* Recommended Tools */}
        <div>
          <h2 className={`text-xs font-semibold uppercase tracking-wider mb-3 ${muted}`}>
            Workbench Tools
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {quickTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.title}
                  onClick={tool.action}
                  className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${cardBg}`}
                >
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: `${tool.color}1a`, color: tool.color }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-sm font-semibold">{tool.title}</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${muted}`}>{tool.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Privacy note */}
        <div
          className={`flex items-center gap-2.5 text-xs rounded-lg px-3.5 py-2.5 border ${
            dark
              ? 'bg-[#1c1c21] border-[#2d2d35] text-zinc-400'
              : 'bg-[#f8f8fa] border-[#e4e4ea] text-zinc-600'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>
            Private by design: documents stay in your browser memory — no account, no cloud upload,
            and no telemetry.
          </span>
        </div>
      </div>
    </div>
  );
};
