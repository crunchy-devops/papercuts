export type LayoutMode = 'continuous' | 'single' | 'two-up';

export type WorkspaceMode = 'view' | 'organize';

export type ActiveAnnotationTool =
  | null
  | 'note'
  | 'highlight'
  | 'freetext'
  | 'stamp'
  | 'checkmark'
  | 'image';

export type InspectorTab = 'pages' | 'bookmarks' | 'comments' | 'text';

export interface CommentReply {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface PdfComment {
  id: string;
  pageIndex: number; // 0-based
  type: 'note' | 'highlight' | 'freetext' | 'stamp' | 'checkmark' | 'image';
  /** Normalized 0..1 coordinates on the page */
  x: number;
  y: number;
  width?: number;
  height?: number;
  imageDataUrl?: string;
  imagePngBytes?: Uint8Array;
  text: string;
  author: string;
  color: string;
  createdAt: string;
  replies: CommentReply[];
}

export interface DocMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  pdfVersion: string;
  pageSizeLabel: string;
  fileSizeBytes: number;
}

export interface OutlineItem {
  title: string;
  pageNumber: number | null; // 1-based
  items: OutlineItem[];
}

export interface HistoryEntry {
  label: string;
  bytes: Uint8Array;
  comments: PdfComment[];
}

export interface PdfTab {
  id: string;
  name: string;
  bytes: Uint8Array;
  revision: number;
  pageCount: number;
  currentPage: number; // 1-based
  zoom: number; // 1 = 100%
  layoutMode: LayoutMode;
  workspaceMode: WorkspaceMode;
  readMode: boolean;
  viewRotation: number; // 0, 90, 180, 270
  dirty: boolean;
  metadata: DocMetadata;
  outline: OutlineItem[];
  pageTexts: string[];
  comments: PdfComment[];
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
}

export interface SearchMatch {
  pageNumber: number; // 1-based
  snippet: string;
  countOnPage: number;
}

export interface ToolCatalogItem {
  id: string;
  label: string;
  groupId: string;
  groupLabel: string;
  command: string;
  shortcut?: string;
  requiresDoc?: boolean;
}

export interface ToolCatalogGroup {
  id: string;
  label: string;
  accent: string;
  items: {
    label: string;
    command: string;
    shortcut?: string;
    requiresDoc?: boolean;
  }[];
}
