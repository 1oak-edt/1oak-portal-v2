import type { jsPDF } from "jspdf";
import { safeFilename, saveBlob } from "./download";
import {
  FIELDS,
  fieldRaw,
  formatQuoteDate,
  quoteTagline,
  structureById,
  termById,
  termText,
  type FieldDef,
  type FieldKey,
  type SoftQuoteData,
} from "./softQuote";

// US Letter, matching the 1Oak soft quote template: dark header and footer bands with a gold rule, cream body.
const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 54;
const HEADER_H = 96;
const FOOTER_H = 50;
const BODY_TOP = HEADER_H + 24;
const BODY_BOTTOM = PAGE_H - FOOTER_H - 14;

const DARK: [number, number, number] = [25, 31, 16];
const GOLD: [number, number, number] = [228, 195, 134];
const PAPER: [number, number, number] = [250, 250, 248];
const BAND: [number, number, number] = [243, 240, 235];
const FIELD: [number, number, number] = [246, 241, 228];
const RULE: [number, number, number] = [176, 190, 146];
const MUTED: [number, number, number] = [110, 112, 100];
const CREAM: [number, number, number] = [250, 250, 248];

const LABEL_X = MARGIN + 10;
const VALUE_X = 204;
const VALUE_W = PAGE_W - MARGIN - VALUE_X - 6;

export function softQuoteFileName(data: SoftQuoteData): string {
  const street = (data.values.property ?? "").split(",")[0].trim();
  return `${safeFilename(`1Oak Capital - Soft Quote${street ? ` (${street})` : ""}`)}.pdf`;
}

type Doc = jsPDF & { setCharSpace?: (n: number) => void };

export async function buildSoftQuotePdf(data: SoftQuoteData, markImage?: string): Promise<jsPDF> {
  const { jsPDF: JsPDF } = await import("jspdf");
  const doc: Doc = new JsPDF({ unit: "pt", format: "letter" });
  const structure = structureById(data.structure);

  const mono = (size: number, color = MUTED, space = 0.6) => {
    doc.setFont("courier", "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.setCharSpace?.(space);
  };
  const plain = (size: number, bold = false, color: [number, number, number] = DARK) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.setCharSpace?.(0);
  };
  const serif = (size: number, bold = false, color: [number, number, number] = DARK) => {
    doc.setFont("times", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.setCharSpace?.(0);
  };

  function drawChrome() {
    doc.setFillColor(...PAPER);
    doc.rect(0, 0, PAGE_W, PAGE_H, "F");

    doc.setFillColor(...DARK);
    doc.rect(0, 0, PAGE_W, HEADER_H, "F");
    doc.setFillColor(...GOLD);
    doc.rect(0, HEADER_H, PAGE_W, 3, "F");
    if (markImage) doc.addImage(markImage, "PNG", MARGIN, 25, 40.5, 46, "soft-quote-mark", "MEDIUM");
    serif(22, true, CREAM);
    doc.text("1Oak Capital, LLC", 108, 50);
    mono(7.5, GOLD, 0.9);
    doc.text("CAPITAL SOLUTIONS REDEFINED", 108, 64);

    mono(8, GOLD, 0.9);
    doc.text("SOFT QUOTE", PAGE_W - MARGIN, 40, { align: "right" });
    plain(9, false, [205, 205, 195]);
    doc.text("Summary of Quoted Terms", PAGE_W - MARGIN, 54, { align: "right" });
    doc.text(quoteTagline(structure), PAGE_W - MARGIN, 67, { align: "right" });

    doc.setFillColor(...DARK);
    doc.rect(0, PAGE_H - FOOTER_H, PAGE_W, FOOTER_H, "F");
    doc.setFillColor(...GOLD);
    doc.rect(0, PAGE_H - FOOTER_H - 3, PAGE_W, 3, "F");
    serif(11, true, CREAM);
    doc.text("1Oak Capital, LLC", MARGIN, PAGE_H - 28);
    plain(7.5, false, [165, 165, 150]);
    doc.text("P.O. Box 393, Farmington, NM 87499", MARGIN, PAGE_H - 15);
    plain(7.5, false, [205, 205, 195]);
    doc.text("(720) 555-0100 · originations@example.com · 1oaklending.com", PAGE_W - MARGIN, PAGE_H - 30, { align: "right" });
    mono(6.5, GOLD, 0.7);
    doc.text("STRATEGIC CAPITAL. CREATIVE SOLUTIONS. INVESTOR DRIVEN.", PAGE_W - MARGIN, PAGE_H - 17, { align: "right" });
  }

  let y = BODY_TOP;
  drawChrome();

  function need(height: number) {
    if (y + height > BODY_BOTTOM) {
      doc.addPage();
      drawChrome();
      y = BODY_TOP;
    }
  }

  const wrap = (text: string, width: number, size: number, bold = false): string[] => {
    plain(size, bold);
    return doc.splitTextToSize(text, width) as string[];
  };

  const fieldText = (key: FieldKey): string => {
    const raw = fieldRaw(data, key);
    if (!raw) return "";
    if ((FIELDS[key] as FieldDef).kind === "date") return formatQuoteDate(raw);
    return raw;
  };

  // A filled-in header line: small mono label, tinted field with an underline.
  function headerField(label: string, key: FieldKey, x: number, width: number, labelWidth: number) {
    mono(7, MUTED, 0.6);
    doc.text(label, x, y + 10);
    const fx = x + labelWidth;
    doc.setFillColor(...FIELD);
    doc.rect(fx, y, width - labelWidth, 17, "F");
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.6);
    doc.line(fx, y + 17, fx + width - labelWidth, y + 17);
    plain(9.5);
    const text = fieldText(key) || `[${(FIELDS[key] as FieldDef).placeholder}]`;
    doc.text(doc.splitTextToSize(text, width - labelWidth - 8)[0] as string, fx + 4, y + 12);
  }

  // First-page heading and the reference block.
  mono(7.5, MUTED, 0.8);
  doc.text("INDICATIVE TERMS · NON-BINDING", MARGIN, y + 6);
  serif(30);
  doc.text("Quoted Terms", MARGIN, y + 36);
  y += 54;

  const contentW = PAGE_W - MARGIN * 2;
  headerField("PROPERTY", "property", MARGIN, contentW, 92);
  y += 25;
  headerField("QUOTE DATE", "quoteDate", MARGIN, 262, 92);
  headerField("QUOTE NO.", "quoteNo", MARGIN + 288, contentW - 288, 70);
  y += 25;
  headerField("FROM", "from", MARGIN, contentW, 92);
  y += 25;
  headerField("PROVIDED TO", "providedTo", MARGIN, contentW, 92);
  y += 36;

  plain(10);
  const intro = wrap(
    "The terms below summarize the economics 1Oak Capital, LLC has quoted for the referenced transaction. Only the quoted economics are shown; full terms will follow in a formal Term Sheet.",
    contentW,
    10
  );
  intro.forEach((line) => {
    doc.text(line, MARGIN, y + 9);
    y += 14;
  });
  y += 10;

  // Term table.
  mono(7, MUTED, 0.8);
  doc.text("TERM", LABEL_X, y + 8);
  doc.text("QUOTED", VALUE_X - 6, y + 8);
  y += 14;
  doc.setDrawColor(...DARK);
  doc.setLineWidth(0.8);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);

  let stripe = 0;
  for (const id of data.enabled) {
    const term = termById(id);
    if (!term) continue;
    const labelLines = wrap(term.label, VALUE_X - LABEL_X - 14, 10.5, true);
    const valueLines = wrap(termText(term, data), VALUE_W, 10.5);
    const lines = Math.max(labelLines.length, valueLines.length);
    const rowH = Math.max(32, lines * 13.5 + 17);
    need(rowH);
    if (stripe++ % 2 === 0) {
      doc.setFillColor(...BAND);
      doc.rect(MARGIN, y, PAGE_W - MARGIN * 2, rowH, "F");
    }
    const top = y + (rowH - lines * 13.5) / 2 + 10;
    plain(10.5, true);
    labelLines.forEach((l, i) => doc.text(l, LABEL_X, top + i * 13.5));
    plain(10.5);
    valueLines.forEach((l, i) => doc.text(l, VALUE_X, top + i * 13.5));
    y += rowH;
  }
  doc.setDrawColor(...DARK);
  doc.setLineWidth(0.8);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 16;

  // Other terms.
  const other = data.otherTerms.map((t) => t.trim()).filter(Boolean);
  if (other.length) {
    need(24);
    plain(10.5, true);
    doc.text("Other terms", LABEL_X, y + 10);
    other.forEach((text) => {
      const lines = wrap(text, VALUE_W, 10);
      const h = lines.length * 13 + 8;
      need(h + 4);
      doc.setFillColor(...FIELD);
      doc.rect(VALUE_X - 6, y, VALUE_W + 6, h, "F");
      doc.setDrawColor(...RULE);
      doc.setLineWidth(0.6);
      doc.line(VALUE_X - 6, y + h, VALUE_X + VALUE_W, y + h);
      plain(10);
      lines.forEach((l, i) => doc.text(l, VALUE_X, y + 12 + i * 13));
      y += h + 6;
    });
    y += 8;
  }

  // Items needed before the term sheet goes out: only what is still outstanding.
  const outstanding = data.includeItems ? data.items.filter((it) => !it.received) : [];
  if (outstanding.length) {
    need(54);
    mono(7.5, MUTED, 0.8);
    doc.text("ITEMS REQUIRED", MARGIN, y + 6);
    serif(16);
    doc.text("Needed Prior to Term Sheet Submittal", MARGIN, y + 24);
    y += 36;
    outstanding.forEach((it) => {
      const lines = wrap(it.label, contentW - 26, 10);
      need(lines.length * 13 + 4);
      doc.setFillColor(...GOLD);
      doc.rect(MARGIN + 4, y + 4, 4, 4, "F");
      plain(10);
      lines.forEach((l, i) => doc.text(l, MARGIN + 18, y + 9 + i * 13));
      y += lines.length * 13 + 4;
    });
    y += 10;
  }

  // Disclaimer, pinned low on the final page when there is room.
  const note =
    "This soft quote is a non-binding indication of terms and is not a commitment to lend. Any loan remains subject to satisfactory underwriting, appraisal, title, sponsor review and final credit approval, and to execution of a formal Term Sheet and loan documents. Quoted terms may change based on due diligence or market conditions.";
  const noteLines = wrap(note, contentW - 36, 8.5);
  const noteH = 30 + noteLines.length * 11;
  need(noteH);
  y = Math.max(y + 6, BODY_BOTTOM - noteH);
  doc.setFillColor(...BAND);
  doc.rect(MARGIN, y, contentW, noteH, "F");
  doc.setFillColor(...GOLD);
  doc.rect(MARGIN, y, 3.5, noteH, "F");
  mono(7, MUTED, 0.8);
  doc.text("PLEASE NOTE", MARGIN + 18, y + 16);
  plain(8.5, false, MUTED);
  noteLines.forEach((l, i) => doc.text(l, MARGIN + 18, y + 30 + i * 11));

  const property = (data.values.property ?? "").trim();
  doc.setProperties({
    title: `Soft Quote${property ? ` - ${property}` : ""}`,
    subject: "1Oak Capital indicative loan terms",
    author: "1Oak Capital, LLC",
    creator: "1Oak Tracker",
  });
  return doc;
}

async function toDataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function downloadSoftQuotePdf(data: SoftQuoteData): Promise<void> {
  const { default: markUrl } = await import("../assets/1oak-mark-light.png");
  const doc = await buildSoftQuotePdf(data, await toDataUrl(markUrl));
  saveBlob(doc.output("blob"), softQuoteFileName(data));
}
