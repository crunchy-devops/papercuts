import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Command, Search } from 'lucide-react';
import { ALL_COMMANDS } from '../data/catalog';

interface CommandPaletteProps {
  open: boolean;
  dark: boolean;
  hasDoc: boolean;
  onClose: () => void;
  onSelect: (command: string) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  dark,
  hasDoc,
  onClose,
  onSelect,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_COMMANDS.filter((c) => {
      if (c.requiresDoc && !hasDoc) return false;
      if (!q) return true;
      return (
        c.label.toLowerCase().includes(q) ||
        c.groupLabel.toLowerCase().includes(q) ||
        c.command.toLowerCase().includes(q)
      );
    });
  }, [query, hasDoc]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      onSelect(filtered[activeIdx].command);
      onClose();
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-start justify-center pt-[14vh] px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className={`w-full max-w-lg rounded-xl border shadow-2xl overflow-hidden ${
          dark
            ? 'bg-[#202026] border-[#383846] text-zinc-100'
            : 'bg-white border-[#d6d6e0] text-zinc-900'
        }`}
      >
        <div
          className={`flex items-center gap-2.5 px-3.5 py-3 border-b ${
            dark ? 'border-[#32323e]' : 'border-[#e6e6ee]'
          }`}
        >
          <Search className="w-4 h-4 opacity-50 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            placeholder="Search PdfCraft commands and tools…"
            className="flex-1 bg-transparent outline-none text-sm"
          />
          <span className="inline-flex items-center gap-1 text-[10px] font-mono opacity-50">
            <Command className="w-3 h-3" />K
          </span>
        </div>

        <div className="max-h-72 overflow-y-auto pdf-scroll p-1.5">
          {filtered.length === 0 ? (
            <div className="py-6 text-center text-xs opacity-60">No matching commands.</div>
          ) : (
            filtered.map((cmd, idx) => {
              const selected = idx === activeIdx;
              return (
                <button
                  key={cmd.id}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => {
                    onSelect(cmd.command);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-xs text-left cursor-pointer ${
                    selected
                      ? 'bg-[#b70228] text-white'
                      : dark
                        ? 'text-zinc-200 hover:bg-[#2c2c36]'
                        : 'text-zinc-800 hover:bg-[#f0f0f6]'
                  }`}
                >
                  <div>
                    <div className="font-medium">{cmd.label}</div>
                    <div className={`text-[10px] ${selected ? 'text-white/80' : 'opacity-55'}`}>
                      {cmd.groupLabel}
                    </div>
                  </div>
                  {cmd.shortcut && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                        selected ? 'bg-white/20' : 'bg-current/10 opacity-70'
                      }`}
                    >
                      {cmd.shortcut}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
