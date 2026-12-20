import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileOutput,
  FilePenLine,
  Files,
  LayoutGrid,
  MessageSquareText,
  PenLine,
} from 'lucide-react';
import { TOOL_GROUPS } from '../data/catalog';
import type { ActiveAnnotationTool } from '../types';

interface ToolsPanelProps {
  dark: boolean;
  hasDoc: boolean;
  activeAnnotationTool: ActiveAnnotationTool;
  workspaceMode: 'view' | 'organize';
  onCommand: (command: string) => void;
}

const GROUP_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  organize: LayoutGrid,
  combine: Files,
  comment: MessageSquareText,
  fill_sign: PenLine,
  edit: FilePenLine,
  export: FileOutput,
};

export const ToolsPanel: React.FC<ToolsPanelProps> = ({
  dark,
  hasDoc,
  activeAnnotationTool,
  workspaceMode,
  onCommand,
}) => {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    organize: true,
    combine: true,
    comment: true,
    fill_sign: false,
    edit: true,
    export: false,
  });

  const toggle = (id: string) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const isCommandActive = (command: string) => {
    if (command === 'page.organize' && workspaceMode === 'organize') return true;
    if (command === 'comment.note' && activeAnnotationTool === 'note') return true;
    if (command === 'comment.highlight' && activeAnnotationTool === 'highlight') return true;
    if (command === 'comment.freetext' && activeAnnotationTool === 'freetext') return true;
    if (command === 'comment.stamp' && activeAnnotationTool === 'stamp') return true;
    if (command === 'sign.fill.check' && activeAnnotationTool === 'checkmark') return true;
    if (command === 'edit.image' && activeAnnotationTool === 'image') return true;
    return false;
  };

  return (
    <aside
      className={`w-60 shrink-0 h-full border-r flex flex-col select-none ${
        dark
          ? 'bg-[#1f1f24] border-[#2e2e36] text-zinc-200'
          : 'bg-[#f7f7f9] border-[#dcdce2] text-zinc-800'
      }`}
    >
      <div
        className={`px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wider border-b ${
          dark ? 'border-[#2e2e36] text-zinc-400' : 'border-[#e2e2e8] text-zinc-500'
        }`}
      >
        All tools
      </div>
      <div className="flex-1 overflow-y-auto pdf-scroll p-2 space-y-1">
        {TOOL_GROUPS.map((group) => {
          const Icon = GROUP_ICONS[group.id] ?? LayoutGrid;
          const isOpen = !!expanded[group.id];
          return (
            <div key={group.id} className="rounded-lg overflow-hidden">
              <button
                onClick={() => toggle(group.id)}
                className={`w-full flex items-center gap-2 px-2.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  dark ? 'hover:bg-[#2a2a32]' : 'hover:bg-[#eaeaef]'
                }`}
              >
                <span
                  className="w-5 h-5 rounded flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${group.accent}22`, color: group.accent }}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="flex-1 text-left truncate">{group.label}</span>
                {isOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                )}
              </button>

              {isOpen && (
                <div className="pl-3 pr-1 py-1 space-y-0.5">
                  {group.items.map((item) => {
                    const disabled = !!item.requiresDoc && !hasDoc;
                    const active = isCommandActive(item.command);
                    return (
                      <button
                        key={`${group.id}-${item.command}-${item.label}`}
                        disabled={disabled}
                        onClick={() => onCommand(item.command)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs text-left transition-colors ${
                          disabled
                            ? 'opacity-40 cursor-not-allowed'
                            : active
                              ? 'bg-[#b70228] text-white font-medium cursor-pointer'
                              : dark
                                ? 'hover:bg-[#2c2c35] text-zinc-300 cursor-pointer'
                                : 'hover:bg-[#e7e7ee] text-zinc-700 cursor-pointer'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        {item.shortcut && (
                          <span className="text-[10px] opacity-60 font-mono shrink-0">
                            {item.shortcut}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
};
