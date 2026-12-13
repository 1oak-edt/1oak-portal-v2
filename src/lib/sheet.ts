// Reading an uploaded sheet (.xlsx or .csv) in the browser, for the prospect and campaign importers
import readXlsxFile from 'read-excel-file/browser'

export type Sheet = { file: string; headers: string[]; rows: string[][] }

// Minimal CSV reader: handles quoted cells, escaped quotes and commas or newlines inside quotes
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += ch
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows
}

export async function readSheet(file: File, prefer = /prospect/i): Promise<Sheet> {
  // In a workbook, read the tab whose name matches `prefer` if there is one, otherwise the first tab
  const pickSheet = async () => { const all = await readXlsxFile(file); return (all.find((x) => prefer.test(x.sheet)) ?? all[0])?.data ?? [] }
  const raw = /\.csv$/i.test(file.name) ? parseCsv(await file.text()) : (await pickSheet()).map((r) => r.map((c) => (c == null ? '' : c instanceof Date ? c.toLocaleDateString('en-US') : String(c))))
  const rows = raw.map((r) => r.map((c) => String(c).trim())).filter((r) => r.some(Boolean))
  // Skip title rows above the real header: the header is the first row with at least three filled cells
  const head = rows.findIndex((r) => r.filter(Boolean).length >= 3)
  if (head < 0 || rows.length - head < 2) throw new Error('That sheet needs a header row and at least one row of prospects.')
  return { file: file.name, headers: rows[head], rows: rows.slice(head + 1) }
}

export const SHEET_ERROR = "That file couldn't be read. Upload an Excel (.xlsx) or CSV file with a header row."
