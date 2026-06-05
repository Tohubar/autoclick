// lib/file-parser.js — Parse uploaded files into AI-readable format

window.parseFile = async function parseFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  switch (ext) {
    case 'xlsx': case 'xls': return parseExcel(file);
    case 'csv': return parseCsv(file);
    case 'txt': return parseText(file);
    case 'json': return parseJson(file);
    case 'pdf': return parsePdf(file);
    case 'png': case 'jpg': case 'jpeg': case 'gif': case 'webp': return parseImage(file);
    default: return parseText(file);
  }
};

async function parseExcel(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheets = {};
  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    const json = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    const csv = XLSX.utils.sheet_to_csv(sheet);
    sheets[name] = { rows: json, csv: csv.slice(0, 5000), rowCount: json.length };
  }
  return {
    type: 'excel', filename: file.name, sheets, sheetNames: workbook.SheetNames,
    totalRows: Object.values(sheets).reduce((s, d) => s + d.rowCount, 0),
    summary: Object.entries(sheets).map(([n, d]) =>
      `Sheet "${n}": ${d.rowCount} rows, columns: ${Object.keys(d.rows[0] || {}).join(', ')}`
    ).join('\n'),
  };
}

async function parseCsv(file) {
  const text = await file.text();
  return new Promise(resolve => {
    Papa.parse(text, {
      header: true, skipEmptyLines: true,
      complete: (result) => resolve({
        type: 'csv', filename: file.name, rows: result.data,
        headers: result.meta.fields, rowCount: result.data.length,
        summary: `CSV: ${result.data.length} rows, columns: ${result.meta.fields?.join(', ')}`,
      }),
    });
  });
}

async function parseText(file) {
  const text = await file.text();
  return { type: 'text', filename: file.name, content: text, charCount: text.length,
    summary: `Text: ${text.length} characters` };
}

async function parseJson(file) {
  const text = await file.text();
  try {
    const data = JSON.parse(text);
    return { type: 'json', filename: file.name, data,
      summary: `JSON: ${Array.isArray(data) ? `${data.length} items` : 'object'} with keys: ${Object.keys(Array.isArray(data) ? data[0] || {} : data).join(', ')}` };
  } catch {
    return { type: 'json', filename: file.name, error: 'Invalid JSON', raw: text.slice(0, 1000) };
  }
}

async function parsePdf(file) {
  // Basic PDF text extraction — will be enhanced with pdf.js when vendor is loaded
  if (typeof pdfjsLib !== 'undefined') {
    try {
      const buffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      let text = '';
      for (let i = 1; i <= Math.min(pdf.numPages, 20); i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        text += content.items.map(item => item.str).join(' ') + '\n';
      }
      return { type: 'pdf', filename: file.name, text, pageCount: pdf.numPages,
        summary: `PDF: ${pdf.numPages} pages, ${text.length} chars extracted` };
    } catch (e) {
      return { type: 'pdf', filename: file.name, text: '', error: e.message,
        summary: 'PDF: could not extract text' };
    }
  }
  return { type: 'pdf', filename: file.name, text: '',
    summary: 'PDF uploaded. Install pdf.js vendor for text extraction.' };
}

async function parseImage(file) {
  const dataUrl = await new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.readAsDataURL(file);
  });
  return { type: 'image', filename: file.name, dataUrl, mimeType: file.type, size: file.size,
    summary: `Image: ${file.name} (${(file.size / 1024).toFixed(1)}KB)` };
}
