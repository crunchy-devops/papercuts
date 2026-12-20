import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import type { DocMetadata, OutlineItem, PdfComment } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type PdfJsDoc = pdfjsLib.PDFDocumentProxy;

/**
 * Loads a PDF byte buffer with PDF.js and extracts metadata, bookmarks/outline,
 * page dimensions, and reading-order text per page.
 */
export async function inspectPdfBytes(bytes: Uint8Array): Promise<{
  pdfDoc: PdfJsDoc;
  pageCount: number;
  metadata: DocMetadata;
  outline: OutlineItem[];
  pageTexts: string[];
}> {
  // Pass a copy because PDF.js transfers the underlying ArrayBuffer to its worker.
  const copy = bytes.slice();
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const pdfDoc = await loadingTask.promise;

  const pageCount = pdfDoc.numPages;

  // Read page 1 dimensions for properties display
  let pageSizeLabel = 'Letter (8.5 × 11 in)';
  if (pageCount > 0) {
    const firstPage = await pdfDoc.getPage(1);
    const vp = firstPage.getViewport({ scale: 1 });
    const wIn = (vp.width / 72).toFixed(2);
    const hIn = (vp.height / 72).toFixed(2);
    pageSizeLabel = `${Math.round(vp.width)} × ${Math.round(vp.height)} pt (${wIn} × ${hIn} in)`;
  }

  // Extract metadata
  const rawMeta = await pdfDoc.getMetadata().catch(() => null);
  const info = (rawMeta?.info ?? {}) as Record<string, unknown>;
  const metadata: DocMetadata = {
    title: typeof info.Title === 'string' ? info.Title : '',
    author: typeof info.Author === 'string' ? info.Author : '',
    subject: typeof info.Subject === 'string' ? info.Subject : '',
    keywords: typeof info.Keywords === 'string' ? info.Keywords : '',
    creator: typeof info.Creator === 'string' ? info.Creator : '',
    producer: typeof info.Producer === 'string' ? info.Producer : '',
    pdfVersion: typeof info.PDFFormatVersion === 'string' ? info.PDFFormatVersion : '1.7',
    pageSizeLabel,
    fileSizeBytes: bytes.byteLength,
  };

  // Extract bookmarks / outline recursively
  const rawOutline = await pdfDoc.getOutline().catch(() => null);
  const resolveOutline = async (
    items: Awaited<ReturnType<PdfJsDoc['getOutline']>> | null,
  ): Promise<OutlineItem[]> => {
    if (!items || items.length === 0) return [];
    const result: OutlineItem[] = [];
    for (const entry of items) {
      let pageNumber: number | null = null;
      try {
        let dest = entry.dest;
        if (typeof dest === 'string') {
          dest = await pdfDoc.getDestination(dest);
        }
        if (Array.isArray(dest) && dest[0]) {
          const ref = dest[0];
          const idx =
            typeof ref === 'number'
              ? ref
              : await pdfDoc.getPageIndex(ref as Parameters<PdfJsDoc['getPageIndex']>[0]);
          pageNumber = idx + 1;
        }
      } catch {
        pageNumber = null;
      }
      result.push({
        title: entry.title || 'Untitled bookmark',
        pageNumber,
        items: await resolveOutline(entry.items ?? []),
      });
    }
    return result;
  };
  const outline = await resolveOutline(rawOutline);

  // Extract text for each page (reading order)
  const pageTexts: string[] = [];
  for (let i = 1; i <= pageCount; i++) {
    try {
      const page = await pdfDoc.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items
        .map((it) => ('str' in it ? it.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      pageTexts.push(strings);
    } catch {
      pageTexts.push('');
    }
  }

  return { pdfDoc, pageCount, metadata, outline, pageTexts };
}

/**
 * Generates the built-in multi-page "PdfCraft Showcase.pdf" specimen document
 * using pdf-lib so users can immediately explore reading, searching, organizing,
 * annotating, combining, and splitting without uploading a file first.
 */
export async function generateShowcasePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('PdfCraft Showcase');
  doc.setAuthor('PdfCraft Workbench');
  doc.setSubject('Multi-page specimen document demonstrating reading, search, organize, and markup');
  doc.setKeywords(['pdfcraft', 'specimen', 'workbench', 'pdf']);
  doc.setCreator('PdfCraft Web');
  doc.setProducer('PdfCraft (pdf-lib)');

  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const times = await doc.embedFont(StandardFonts.TimesRoman);
  const timesItalic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const courier = await doc.embedFont(StandardFonts.Courier);

  const crimson = rgb(0.718, 0.008, 0.157); // #b70228
  const ink = rgb(0.086, 0.129, 0.231);
  const muted = rgb(0.38, 0.42, 0.5);
  const paper = rgb(0.984, 0.973, 0.949);
  const rule = rgb(0.86, 0.84, 0.79);
  const blue = rgb(0.165, 0.435, 0.859);
  const teal = rgb(0.102, 0.62, 0.56);

  const drawChrome = (
    page: ReturnType<PDFDocument['addPage']>,
    section: string,
    pageNum: number,
    total: number,
  ) => {
    const { width, height } = page.getSize();
    page.drawRectangle({ x: 0, y: 0, width, height, color: paper });
    // Running header
    page.drawText('PDFCRAFT SHOWCASE', {
      x: 60,
      y: height - 42,
      size: 7.5,
      font: helveticaBold,
      color: muted,
    });
    page.drawText(section.toUpperCase(), {
      x: width - 60 - helvetica.widthOfTextAtSize(section.toUpperCase(), 7.5),
      y: height - 42,
      size: 7.5,
      font: helvetica,
      color: muted,
    });
    page.drawLine({
      start: { x: 60, y: height - 50 },
      end: { x: width - 60, y: height - 50 },
      thickness: 0.6,
      color: rule,
    });
    // Running footer
    page.drawLine({
      start: { x: 60, y: 50 },
      end: { x: width - 60, y: 50 },
      thickness: 0.6,
      color: rule,
    });
    page.drawText('Private by design — processed locally in your browser', {
      x: 60,
      y: 34,
      size: 8,
      font: helvetica,
      color: muted,
    });
    const folio = `${pageNum} / ${total}`;
    page.drawText(folio, {
      x: width - 60 - helveticaBold.widthOfTextAtSize(folio, 8.5),
      y: 34,
      size: 8.5,
      font: helveticaBold,
      color: ink,
    });
  };

  const totalPages = 5;

  // --- Page 1: Cover ---
  {
    const p = doc.addPage([612, 792]);
    p.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: paper });
    p.drawRectangle({ x: 0, y: 560, width: 612, height: 232, color: crimson });
    p.drawText('PDFCRAFT WORKBENCH', {
      x: 64,
      y: 726,
      size: 10,
      font: helveticaBold,
      color: rgb(0.98, 0.85, 0.85),
    });
    p.drawText('The PdfCraft Showcase', {
      x: 64,
      y: 664,
      size: 38,
      font: helveticaBold,
      color: rgb(1, 1, 1),
    });
    p.drawText('A five-page interactive specimen PDF for reading, organizing, commenting, and splitting.', {
      x: 64,
      y: 622,
      size: 12,
      font: helvetica,
      color: rgb(0.97, 0.9, 0.9),
    });

    p.drawText('CONTENTS', { x: 64, y: 508, size: 9, font: helveticaBold, color: crimson });
    const toc = [
      ['01', 'Cover & Specimen Overview', 'Page 1'],
      ['02', 'Reading, Zoom & Full-Document Search', 'Page 2'],
      ['03', 'Organize Pages Like Cards on a Table', 'Page 3'],
      ['04', 'Review, Comments & Markup Workflow', 'Page 4'],
      ['05', 'Combine, Split, Export & Document Properties', 'Page 5'],
    ];
    toc.forEach(([num, title, pg], idx) => {
      const y = 472 - idx * 36;
      p.drawText(num, { x: 64, y, size: 12, font: helveticaBold, color: crimson });
      p.drawText(title, { x: 100, y, size: 13, font: times, color: ink });
      p.drawText(pg, { x: 492, y, size: 10, font: helvetica, color: muted });
      p.drawLine({ start: { x: 64, y: y - 10 }, end: { x: 548, y: y - 10 }, thickness: 0.5, color: rule });
    });

    p.drawRectangle({ x: 64, y: 120, width: 484, height: 112, color: rgb(0.94, 0.93, 0.9), borderColor: rule, borderWidth: 1 });
    p.drawText('Quick tips to try right now', { x: 84, y: 204, size: 12, font: helveticaBold, color: ink });
    p.drawText('• Press Ctrl+F (or Cmd+F) and search for "specimen" or "typography" across all pages.', {
      x: 84,
      y: 180,
      size: 10,
      font: helvetica,
      color: ink,
    });
    p.drawText('• Click "Organize pages" in the left panel to rotate, reorder, duplicate, or split pages.', {
      x: 84,
      y: 162,
      size: 10,
      font: helvetica,
      color: ink,
    });
    p.drawText('• Press Ctrl+K (or Cmd+K) to open the command palette and run any workbench action.', {
      x: 84,
      y: 144,
      size: 10,
      font: helvetica,
      color: ink,
    });
  }

  // --- Page 2: Reading & Search ---
  {
    const p = doc.addPage([612, 792]);
    drawChrome(p, 'Reading & Typography', 2, totalPages);
    p.drawText('CHAPTER ONE', { x: 60, y: 704, size: 8.5, font: helveticaBold, color: crimson });
    p.drawText('Read Anything, Clearly', { x: 60, y: 668, size: 28, font: helveticaBold, color: ink });
    p.drawText('Continuous scroll, single-page, two-up facing pages, and distraction-free Read mode.', {
      x: 60,
      y: 640,
      size: 12,
      font: timesItalic,
      color: muted,
    });

    const paragraphs = [
      'PdfCraft renders pages at high pixel density so typography stays sharp at every zoom level. Switch between continuous scrolling, single-page stepping, and two-up facing spreads from the top toolbar.',
      'Full-document search indexes every page in reading order. Try searching for the word "typography", "undo", or "incremental" to step through matches across the showcase.',
      'All processing happens right inside your browser with zero uploads and zero accounts. Open any local PDF by dragging it onto the window or clicking Open PDF in the toolbar.',
    ];
    let y = 590;
    for (const para of paragraphs) {
      const words = para.split(' ');
      let line = '';
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (times.widthOfTextAtSize(test, 11.5) > 490) {
          p.drawText(line, { x: 60, y, size: 11.5, font: times, color: ink });
          y -= 18;
          line = w;
        } else {
          line = test;
        }
      }
      if (line) {
        p.drawText(line, { x: 60, y, size: 11.5, font: times, color: ink });
        y -= 30;
      }
    }

    // Code block box
    p.drawRectangle({ x: 60, y: 240, width: 492, height: 132, color: rgb(0.11, 0.12, 0.16) });
    p.drawText('// Keyboard shortcuts supported in PdfCraft Web', {
      x: 78,
      y: 344,
      size: 9.5,
      font: courier,
      color: rgb(0.55, 0.65, 0.78),
    });
    const lines = [
      'Ctrl/Cmd + K    Open command palette',
      'Ctrl/Cmd + F    Find text across all pages',
      'Ctrl/Cmd + Z    Undo last page or document edit',
      'Ctrl/Cmd + S    Save / download updated PDF',
      'Left / Right    Previous / next page',
    ];
    lines.forEach((l, i) => {
      p.drawText(l, { x: 78, y: 318 - i * 16, size: 9.5, font: courier, color: rgb(0.92, 0.94, 0.97) });
    });
  }

  // --- Page 3: Organize Pages ---
  {
    const p = doc.addPage([612, 792]);
    drawChrome(p, 'Organize Pages', 3, totalPages);
    p.drawText('CHAPTER TWO', { x: 60, y: 704, size: 8.5, font: helveticaBold, color: teal });
    p.drawText('Organize Pages Like Cards', { x: 60, y: 668, size: 28, font: helveticaBold, color: ink });
    p.drawText('Rotate, reorder, insert blank pages, duplicate, delete, extract, and reverse with deep undo.', {
      x: 60,
      y: 640,
      size: 12,
      font: timesItalic,
      color: muted,
    });

    const cards = [
      { title: 'Rotate & Reorder', desc: 'Turn sideways scans 90° clockwise or counter-clockwise, and move pages earlier or later.' },
      { title: 'Insert & Duplicate', desc: 'Add blank separator pages anywhere in the document or duplicate existing layouts.' },
      { title: 'Extract & Split', desc: 'Pull selected pages into a brand-new tab or split a long document every N pages.' },
      { title: 'Fearless Undo', desc: 'Every page edit is recorded as a named step in your undo history, even after saving.' },
    ];
    cards.forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 60 + col * 256;
      const y = 450 - row * 150;
      p.drawRectangle({ x, y, width: 236, height: 128, color: rgb(1, 1, 1), borderColor: rule, borderWidth: 1 });
      p.drawRectangle({ x, y: y + 122, width: 236, height: 6, color: idx % 2 === 0 ? teal : blue });
      p.drawText(c.title, { x: x + 16, y: y + 92, size: 13, font: helveticaBold, color: ink });
      const words = c.desc.split(' ');
      let line = '';
      let ly = y + 68;
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (helvetica.widthOfTextAtSize(test, 9.5) > 204) {
          p.drawText(line, { x: x + 16, y: ly, size: 9.5, font: helvetica, color: muted });
          ly -= 14;
          line = w;
        } else {
          line = test;
        }
      }
      if (line) p.drawText(line, { x: x + 16, y: ly, size: 9.5, font: helvetica, color: muted });
    });
  }

  // --- Page 4: Review & Comments ---
  {
    const p = doc.addPage([612, 792]);
    drawChrome(p, 'Review & Markup', 4, totalPages);
    p.drawText('CHAPTER THREE', { x: 60, y: 704, size: 8.5, font: helveticaBold, color: rgb(0.91, 0.54, 0.1) });
    p.drawText('Comments & Markup', { x: 60, y: 668, size: 28, font: helveticaBold, color: ink });
    p.drawText('Place sticky notes, highlights, text callouts, checkmarks, and stamps directly on the page.', {
      x: 60,
      y: 640,
      size: 12,
      font: timesItalic,
      color: muted,
    });

    p.drawRectangle({ x: 60, y: 460, width: 492, height: 140, color: rgb(1, 0.99, 0.92), borderColor: rgb(0.92, 0.8, 0.35), borderWidth: 1 });
    p.drawText('SAMPLE REVIEW PARAGRAPH', { x: 80, y: 572, size: 9, font: helveticaBold, color: rgb(0.7, 0.45, 0.05) });
    p.drawText('Select Sticky Note, Highlight, Text Box, or Stamp from "Add comments" in the', {
      x: 80,
      y: 544,
      size: 11.5,
      font: times,
      color: ink,
    });
    p.drawText('left Tools panel, then click anywhere on this page to place an annotation.', {
      x: 80,
      y: 526,
      size: 11.5,
      font: times,
      color: ink,
    });
    p.drawText('Inspect every comment thread in the right-hand Comments panel, add replies,', {
      x: 80,
      y: 508,
      size: 11.5,
      font: times,
      color: ink,
    });
    p.drawText('or click "Burn annotations into PDF" to embed them permanently before saving.', {
      x: 80,
      y: 490,
      size: 11.5,
      font: times,
      color: ink,
    });

    // Stamp preview box
    p.drawRectangle({ x: 356, y: 340, width: 196, height: 56, borderColor: teal, borderWidth: 2.5 });
    p.drawText('APPROVED', { x: 392, y: 360, size: 22, font: helveticaBold, color: teal });
  }

  // --- Page 5: Combine, Split & Properties ---
  {
    const p = doc.addPage([612, 792]);
    drawChrome(p, 'Combine, Split & Export', 5, totalPages);
    p.drawText('CHAPTER FOUR', { x: 60, y: 704, size: 8.5, font: helveticaBold, color: blue });
    p.drawText('Combine, Split & Inspect', { x: 60, y: 668, size: 28, font: helveticaBold, color: ink });
    p.drawText('Merge multiple documents, edit metadata, add watermarks, and export to PNG, TXT, or HTML.', {
      x: 60,
      y: 640,
      size: 12,
      font: timesItalic,
      color: muted,
    });

    const rows = [
      ['Combine files', 'Merge any number of PDF files in custom order into a single document.'],
      ['Split document', 'Divide a multi-page PDF into evenly sized chunks (every N pages).'],
      ['Document properties', 'Inspect page size, file size, PDF version, and edit Title, Author, Subject, and Keywords.'],
      ['Watermarks', 'Stamp translucent diagonal text across every page in one undoable step.'],
      ['Export formats', 'Download the modified PDF, render any page as high-DPI PNG, or export plain text / HTML.'],
    ];
    rows.forEach(([k, v], i) => {
      const y = 560 - i * 68;
      p.drawText(k, { x: 60, y, size: 12, font: helveticaBold, color: ink });
      p.drawText(v, { x: 60, y: y - 18, size: 10.5, font: times, color: muted });
      p.drawLine({ start: { x: 60, y: y - 34 }, end: { x: 552, y: y - 34 }, thickness: 0.5, color: rule });
    });
  }

  return await doc.save();
}

export async function createBlankPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Untitled Document');
  doc.setCreator('PdfCraft Web');
  doc.addPage([612, 792]);
  return await doc.save();
}

export async function rotatePagesInPdf(
  bytes: Uint8Array,
  pageIndices: number[],
  deltaDegrees: number,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const pages = doc.getPages();
  for (const idx of pageIndices) {
    const page = pages[idx];
    if (!page) continue;
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + deltaDegrees + 360) % 360));
  }
  return await doc.save();
}

export async function deletePagesInPdf(
  bytes: Uint8Array,
  pageIndices: number[],
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const total = doc.getPageCount();
  const unique = Array.from(new Set(pageIndices))
    .filter((i) => i >= 0 && i < total)
    .sort((a, b) => b - a);
  if (unique.length >= total) {
    throw new Error('Cannot delete all pages from a document.');
  }
  for (const idx of unique) {
    doc.removePage(idx);
  }
  return await doc.save();
}

export async function duplicatePagesInPdf(
  bytes: Uint8Array,
  pageIndices: number[],
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const sorted = Array.from(new Set(pageIndices)).sort((a, b) => b - a);
  for (const idx of sorted) {
    const [copied] = await doc.copyPages(doc, [idx]);
    doc.insertPage(idx + 1, copied);
  }
  return await doc.save();
}

export async function reversePagesInPdf(bytes: Uint8Array): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes);
  const out = await PDFDocument.create();
  const indices = Array.from({ length: src.getPageCount() }, (_, i) => src.getPageCount() - 1 - i);
  const copied = await out.copyPages(src, indices);
  for (const p of copied) out.addPage(p);
  copyBasicMeta(src, out);
  return await out.save();
}

export async function movePageInPdf(
  bytes: Uint8Array,
  fromIndex: number,
  toIndex: number,
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes);
  const count = src.getPageCount();
  if (fromIndex < 0 || fromIndex >= count || toIndex < 0 || toIndex >= count || fromIndex === toIndex) {
    return bytes;
  }
  const order = Array.from({ length: count }, (_, i) => i);
  const [moved] = order.splice(fromIndex, 1);
  order.splice(toIndex, 0, moved);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, order);
  for (const p of copied) out.addPage(p);
  copyBasicMeta(src, out);
  return await out.save();
}

export async function insertBlankPageInPdf(
  bytes: Uint8Array,
  afterIndex: number,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const refPage = doc.getPages()[Math.max(0, Math.min(afterIndex, doc.getPageCount() - 1))];
  const { width, height } = refPage ? refPage.getSize() : { width: 612, height: 792 };
  doc.insertPage(Math.min(afterIndex + 1, doc.getPageCount()), [width, height]);
  return await doc.save();
}

export async function extractPagesFromPdf(
  bytes: Uint8Array,
  pageIndices: number[],
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes);
  const out = await PDFDocument.create();
  const sorted = Array.from(new Set(pageIndices))
    .filter((i) => i >= 0 && i < src.getPageCount())
    .sort((a, b) => a - b);
  const copied = await out.copyPages(src, sorted);
  for (const p of copied) out.addPage(p);
  copyBasicMeta(src, out);
  return await out.save();
}

export async function combinePdfFiles(
  files: { name: string; bytes: Uint8Array }[],
): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  out.setTitle('Combined Document');
  out.setCreator('PdfCraft Web');
  for (const file of files) {
    const src = await PDFDocument.load(file.bytes);
    const copied = await out.copyPages(src, src.getPageIndices());
    for (const p of copied) out.addPage(p);
  }
  return await out.save();
}

export async function splitPdfEveryN(
  bytes: Uint8Array,
  baseName: string,
  everyN: number,
): Promise<{ name: string; bytes: Uint8Array }[]> {
  const src = await PDFDocument.load(bytes);
  const total = src.getPageCount();
  const step = Math.max(1, Math.floor(everyN));
  const stem = baseName.replace(/\.pdf$/i, '');
  const results: { name: string; bytes: Uint8Array }[] = [];

  for (let start = 0; start < total; start += step) {
    const end = Math.min(total, start + step);
    const indices = Array.from({ length: end - start }, (_, i) => start + i);
    const chunk = await PDFDocument.create();
    const copied = await chunk.copyPages(src, indices);
    for (const p of copied) chunk.addPage(p);
    copyBasicMeta(src, chunk);
    const partBytes = await chunk.save();
    const label =
      start + 1 === end ? `p${start + 1}` : `p${start + 1}-${end}`;
    results.push({ name: `${stem}_${label}.pdf`, bytes: partBytes });
  }
  return results;
}

export async function updatePdfMetadata(
  bytes: Uint8Array,
  fields: { title: string; author: string; subject: string; keywords: string },
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  doc.setTitle(fields.title);
  doc.setAuthor(fields.author);
  doc.setSubject(fields.subject);
  doc.setKeywords(
    fields.keywords
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
  return await doc.save();
}

export async function addWatermarkToPdf(
  bytes: Uint8Array,
  text: string,
  opacity: number,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const clamped = Math.max(0.05, Math.min(0.85, opacity));
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const fontSize = Math.max(28, Math.min(72, width * 0.095));
    const textWidth = font.widthOfTextAtSize(text, fontSize);
    page.drawText(text, {
      x: width / 2 - textWidth * 0.35,
      y: height / 2 - fontSize * 0.35,
      size: fontSize,
      font,
      color: rgb(0.718, 0.008, 0.157),
      opacity: clamped,
      rotate: degrees(35),
    });
  }
  return await doc.save();
}

export async function burnCommentsIntoPdf(
  bytes: Uint8Array,
  comments: PdfComment[],
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();

  for (const c of comments) {
    const page = pages[c.pageIndex];
    if (!page) continue;
    const { width, height } = page.getSize();
    const px = c.x * width;
    const py = height - c.y * height;

    if (c.type === 'highlight') {
      const rw = (c.width ?? 0.28) * width;
      const rh = (c.height ?? 0.032) * height;
      page.drawRectangle({
        x: px,
        y: py - rh,
        width: rw,
        height: rh,
        color: rgb(1, 0.92, 0.25),
        opacity: 0.42,
      });
    } else if (c.type === 'stamp') {
      const label = (c.text || 'APPROVED').toUpperCase();
      const tw = bold.widthOfTextAtSize(label, 14);
      page.drawRectangle({
        x: px,
        y: py - 24,
        width: tw + 20,
        height: 26,
        borderColor: rgb(0.1, 0.62, 0.56),
        borderWidth: 2,
      });
      page.drawText(label, {
        x: px + 10,
        y: py - 16,
        size: 14,
        font: bold,
        color: rgb(0.1, 0.62, 0.56),
      });
    } else if (c.type === 'checkmark') {
      page.drawLine({
        start: { x: px, y: py - 8 },
        end: { x: px + 5, y: py - 14 },
        thickness: 2.2,
        color: rgb(0.18, 0.62, 0.36),
      });
      page.drawLine({
        start: { x: px + 5, y: py - 14 },
        end: { x: px + 14, y: py - 2 },
        thickness: 2.2,
        color: rgb(0.18, 0.62, 0.36),
      });
    } else if (c.type === 'freetext') {
      page.drawText(c.text || 'Text', {
        x: px,
        y: py - 12,
        size: 11,
        font,
        color: rgb(0.09, 0.13, 0.23),
      });
    } else if (c.type === 'image' && c.imagePngBytes) {
      const embedded = await doc.embedPng(c.imagePngBytes);
      const imgW = (c.width ?? 0.32) * width;
      const aspect = embedded.height / Math.max(1, embedded.width);
      const imgH = c.height ? c.height * height : imgW * aspect;
      page.drawImage(embedded, {
        x: px,
        y: py - imgH,
        width: imgW,
        height: imgH,
      });
    } else if (c.type === 'note') {
      const label = `${c.author}: ${c.text}`;
      const clipped = label.length > 60 ? `${label.slice(0, 57)}...` : label;
      const boxW = Math.min(260, font.widthOfTextAtSize(clipped, 8.5) + 16);
      page.drawRectangle({
        x: px,
        y: py - 22,
        width: boxW,
        height: 22,
        color: rgb(1, 0.96, 0.72),
        borderColor: rgb(0.88, 0.68, 0.12),
        borderWidth: 1,
      });
      page.drawText(clipped, {
        x: px + 8,
        y: py - 14,
        size: 8.5,
        font,
        color: rgb(0.2, 0.16, 0.05),
      });
    }
  }
  return await doc.save();
}

/**
 * Decodes any browser-supported image file (PNG, JPEG, WebP, GIF, BMP)
 * into clean PNG bytes + data URL + natural dimensions for reliable pdf-lib embedding.
 */
export async function imageFileToPng(file: File): Promise<{
  dataUrl: string;
  pngBytes: Uint8Array;
  width: number;
  height: number;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });
    const maxDim = 2000;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed.'))), 'image/png');
    });
    const pngBytes = new Uint8Array(await blob.arrayBuffer());
    const dataUrl = canvas.toDataURL('image/png');
    return { dataUrl, pngBytes, width, height };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function copyBasicMeta(src: PDFDocument, dst: PDFDocument) {
  const title = src.getTitle();
  const author = src.getAuthor();
  const subject = src.getSubject();
  if (title) dst.setTitle(title);
  if (author) dst.setAuthor(author);
  if (subject) dst.setSubject(subject);
}

export function downloadBlob(data: BlobPart, filename: string, mimeType: string) {
  const blob = new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
