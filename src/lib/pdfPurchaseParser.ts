import * as pdfjsLib from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PurchaseCategory, PurchaseLineItem } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export interface ParsedPurchasePdf {
  fileName: string;
  vendorName?: string;
  vendorGstin?: string;
  vendorPhone?: string;
  vendorInvoiceNumber?: string;
  vendorInvoiceDate?: string;
  category?: PurchaseCategory;
  items: PurchaseLineItem[];
  rawText: string;
  warnings: string[];
}

const OWN_GSTIN = '33AANCR4371D1ZF';

function parseIndianNumber(raw: string): number {
  const cleaned = raw.replace(/[₹,\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function normalizeDateToIso(raw: string): string | undefined {
  const trimmed = raw.trim();
  // YYYY-MM-DD
  let m = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }
  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  m = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    const month = m[2].padStart(2, '0');
    const day = m[1].padStart(2, '0');
    if (Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= 31) {
      return `${year}-${month}-${day}`;
    }
  }
  // DD MMM YYYY (e.g., 15 Dec 2026 or 15-Dec-2026)
  const months: Record<string, string> = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
  };
  m = trimmed.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,9})[\s-,]+(\d{2,4})$/);
  if (m) {
    const mon = months[m[2].slice(0, 3).toLowerCase()];
    if (mon) {
      const year = m[3].length === 2 ? `20${m[3]}` : m[3];
      return `${year}-${mon}-${m[1].padStart(2, '0')}`;
    }
  }
  return undefined;
}

function inferCategory(text: string): PurchaseCategory {
  const t = text.toLowerCase();
  const hasPanel = /(solar\s*panel|pv\s*module|topcon|bifacial|mono\s*perc|\b\d{3}\s*wp\b)/.test(t);
  const hasInv = /(inverter|mppt|string\s*inverter|micro\s*inverter|ongrid|on-grid)/.test(t);
  const hasStruct = /(mounting\s*structure|gi\s*structure|purlin|rafter|square\s*tube|rail|clamp)/.test(t);
  const hasCable = /(ac\s*cable|dc\s*cable|sq\.?\s*mm|acdb|dcdb|mcb|spd|fuse)/.test(t);
  const hasEarth = /(earthing|lightning\s*arrester|\bla\b|earth\s*rod|chemical\s*earthing)/.test(t);

  const count = [hasPanel, hasInv, hasStruct, hasCable, hasEarth].filter(Boolean).length;
  if (count >= 2) return 'Mixed / Full Kit';
  if (hasPanel) return 'Solar Panels';
  if (hasInv) return 'Inverter';
  if (hasStruct) return 'Mounting Structure';
  if (hasCable) return 'AC/DC Cables & Protection';
  if (hasEarth) return 'Earthing & LA';
  return 'BOS & Accessories';
}

function snapGstRate(rate: number): number {
  const allowed = [0, 5, 12, 18, 28];
  let best = 5;
  let bestDiff = Infinity;
  for (const r of allowed) {
    const diff = Math.abs(rate - r);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = r;
    }
  }
  return best;
}

export async function parsePurchaseBillPdf(file: File): Promise<ParsedPurchasePdf> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  const allLines: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    type TextChunk = { str: string; x: number; y: number };
    const chunks: TextChunk[] = [];

    for (const item of content.items) {
      if ('str' in item && item.str.trim()) {
        const tx = item.transform;
        chunks.push({
          str: item.str,
          x: tx[4],
          y: tx[5],
        });
      }
    }

    // Group chunks into horizontal lines using Y coordinate tolerance
    chunks.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows: TextChunk[][] = [];
    for (const c of chunks) {
      const lastRow = rows[rows.length - 1];
      if (lastRow && Math.abs(lastRow[0].y - c.y) <= 3.5) {
        lastRow.push(c);
      } else {
        rows.push([c]);
      }
    }

    for (const row of rows) {
      row.sort((a, b) => a.x - b.x);
      const line = row.map((c) => c.str).join(' ').replace(/\s+/g, ' ').trim();
      if (line) allLines.push(line);
    }
  }

  const rawText = allLines.join('\n');
  const warnings: string[] = [];

  if (rawText.trim().length < 20) {
    warnings.push(
      'No selectable text was found in this PDF (it may be a scanned image). Please enter the bill details manually.'
    );
    return {
      fileName: file.name,
      items: [],
      rawText,
      warnings,
    };
  }

  // 1. Vendor GSTIN (exclude our own GSTIN)
  const gstinMatches = Array.from(
    rawText.matchAll(/\b([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z])\b/g)
  ).map((m) => m[1].toUpperCase());
  const vendorGstin = gstinMatches.find((g) => g !== OWN_GSTIN);

  // 2. Vendor Name
  let vendorName: string | undefined;
  const labeledVendor = rawText.match(
    /(?:Supplier|Vendor|Seller|Sold\s*By|From)\s*[:\-]\s*([^\n]{3,100})/i
  );
  if (labeledVendor) {
    vendorName = labeledVendor[1].trim();
  } else {
    // Pick first meaningful header line that isn't a generic title
    const skipLine = /^(tax\s*invoice|invoice|bill\s*of\s*supply|proforma|original|duplicate|triplicate|gstin|page\s*\d)/i;
    for (const line of allLines.slice(0, 10)) {
      if (
        !skipLine.test(line) &&
        line.length >= 4 &&
        line.length <= 100 &&
        !/revgenpro/i.test(line) &&
        !/^\d+$/.test(line)
      ) {
        vendorName = line.replace(/\s*GSTIN.*$/i, '').trim();
        break;
      }
    }
  }

  // 3. Vendor Phone
  const phoneMatch = rawText.match(/(?:\+91[\s-]?)?([6-9]\d{9})\b/);
  const vendorPhone = phoneMatch ? phoneMatch[0].trim() : undefined;

  // 4. Vendor Invoice / Bill Number
  let vendorInvoiceNumber: string | undefined;
  const invNoMatch = rawText.match(
    /(?:Tax\s*)?(?:Invoice|Bill|Doc(?:ument)?)\s*(?:No\.?|Number|#)\s*[:\-]?\s*([A-Z0-9][A-Z0-9/\-_]{2,35})/i
  );
  if (invNoMatch) {
    vendorInvoiceNumber = invNoMatch[1].trim();
  }

  // 5. Vendor Invoice Date
  let vendorInvoiceDate: string | undefined;
  const dateLabelMatch = rawText.match(
    /(?:Invoice\s*Date|Bill\s*Date|Dated|Date)\s*[:\-]?\s*(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[\s-]+[A-Za-z]{3,9}[\s-,]+\d{2,4})/i
  );
  if (dateLabelMatch) {
    vendorInvoiceDate = normalizeDateToIso(dateLabelMatch[1]);
  }
  if (!vendorInvoiceDate) {
    const anyDate = rawText.match(/\b(\d{1,2}[-/]\d{1,2}[-/]\d{4})\b/);
    if (anyDate) {
      vendorInvoiceDate = normalizeDateToIso(anyDate[1]);
    }
  }

  // 6. Category inference
  const category = inferCategory(rawText);

  // 7. Extract Line Items
  const items: PurchaseLineItem[] = [];
  const unitRegex = /(Nos|No|Pcs|Pc|Set|Sets|Mtrs|Mtr|Meters|Meter|Kg|Kgs|Lot|kW|Units|Unit)/i;

  for (const line of allLines) {
    // Skip summary/total lines
    if (
      /^(sub\s*total|total|grand\s*total|taxable|cgst|sgst|igst|round\s*off|amount\s*in\s*words|net\s*payable|balance)/i.test(
        line
      )
    ) {
      continue;
    }

    // Look for lines containing an HSN/SAC (4-8 digits like 8541, 85414300, 8504, 7308, 8544) and at least 2 numeric columns
    const hsnMatch = line.match(/\b((?:85|73|76|39|99)\d{2,6})\b/);
    if (!hsnMatch) continue;

    const hsnSac = hsnMatch[1];
    const hsnIdx = line.indexOf(hsnSac);
    const descPart = line
      .slice(0, hsnIdx)
      .replace(/^\d{1,2}[.)]?\s+/, '')
      .trim();
    const restPart = line.slice(hsnIdx + hsnSac.length).trim();

    // Extract unit if present
    const unitMatch = restPart.match(unitRegex);
    let unit = 'Nos';
    if (unitMatch) {
      const u = unitMatch[1].toLowerCase();
      if (u.startsWith('set')) unit = 'Set';
      else if (u.startsWith('m')) unit = 'Mtrs';
      else if (u.startsWith('kg')) unit = 'Kg';
      else if (u === 'lot') unit = 'Lot';
      else if (u === 'kw') unit = 'kW';
      else unit = 'Nos';
    }

    // Extract numeric tokens after HSN
    const nums = Array.from(restPart.matchAll(/(\d[\d,]*\.?\d*)\s*%?/g))
      .map((m) => ({
        val: parseIndianNumber(m[1]),
        hasPct: m[0].includes('%'),
      }))
      .filter((n) => n.val > 0);

    if (descPart.length >= 3 && nums.length >= 2) {
      const qty = nums[0].val <= 10000 ? nums[0].val : 1;
      const pctToken = nums.find((n) => n.hasPct && n.val <= 28);
      const gstRatePercent = pctToken ? snapGstRate(pctToken.val) : 5;

      // Determine rate & total
      const nonPctNums = nums.filter((n) => !n.hasPct).map((n) => n.val);
      const lastVal = nonPctNums[nonPctNums.length - 1] || 0;
      let unitPriceInr = nonPctNums.length >= 2 ? nonPctNums[1] : Math.round(lastVal / qty);

      // If lastVal looks like inclusive total and unitPriceInr * qty is close to taxable
      let taxableAmountInr = Math.round(qty * unitPriceInr);
      if (taxableAmountInr === 0 && lastVal > 0) {
        taxableAmountInr = Math.round(lastVal / (1 + gstRatePercent / 100));
        unitPriceInr = Math.round(taxableAmountInr / qty);
      }
      const gstAmountInr = Math.round((taxableAmountInr * gstRatePercent) / 100);
      const totalInr = taxableAmountInr + gstAmountInr;

      items.push({
        id: `pitem-${Date.now()}-${items.length}`,
        description: descPart,
        hsnSac,
        quantity: qty,
        unit,
        unitPriceInr,
        gstRatePercent,
        taxableAmountInr,
        gstAmountInr,
        totalInr,
      });
    }
  }

  // Fallback: if no table rows matched, extract Taxable / GST / Grand Total summary
  if (items.length === 0) {
    const grandMatch = rawText.match(
      /(?:Grand\s*Total|Total\s*Invoice\s*Value|Invoice\s*Total|Net\s*Amount|Total\s*Amount)\s*[:\-₹\s]*([\d,]+\.?\d*)/i
    );
    const taxableMatch = rawText.match(
      /(?:Taxable\s*(?:Value|Amount)|Sub\s*Total|Assessable\s*Value)\s*[:\-₹\s]*([\d,]+\.?\d*)/i
    );
    const gstMatch = rawText.match(
      /(?:Total\s*GST|IGST|Total\s*Tax)\s*(?:@\s*\d+%?)?\s*[:\-₹\s]*([\d,]+\.?\d*)/i
    );

    const grand = grandMatch ? parseIndianNumber(grandMatch[1]) : 0;
    const taxable = taxableMatch ? parseIndianNumber(taxableMatch[1]) : 0;
    const gst = gstMatch ? parseIndianNumber(gstMatch[1]) : 0;

    if (taxable > 0 || grand > 0) {
      const resolvedTaxable =
        taxable > 0
          ? Math.round(taxable)
          : gst > 0 && grand > gst
            ? Math.round(grand - gst)
            : Math.round(grand / 1.05);
      const resolvedGst =
        gst > 0
          ? Math.round(gst)
          : grand > resolvedTaxable
            ? Math.round(grand - resolvedTaxable)
            : Math.round(resolvedTaxable * 0.05);
      const inferredPct =
        resolvedTaxable > 0
          ? snapGstRate((resolvedGst / resolvedTaxable) * 100)
          : 5;

      items.push({
        id: `pitem-${Date.now()}-0`,
        description: `${category} (from ${file.name})`,
        hsnSac: category === 'Inverter' ? '85044090' : '85414300',
        quantity: 1,
        unit: 'Lot',
        unitPriceInr: resolvedTaxable,
        gstRatePercent: inferredPct,
        taxableAmountInr: resolvedTaxable,
        gstAmountInr: Math.round((resolvedTaxable * inferredPct) / 100),
        totalInr: resolvedTaxable + Math.round((resolvedTaxable * inferredPct) / 100),
      });
      warnings.push(
        'Line items could not be separated automatically; a summary item was created from the bill totals. Please verify the item breakdown.'
      );
    } else {
      warnings.push(
        'Could not automatically detect line items or totals from this PDF layout. Please enter the line items below.'
      );
    }
  }

  return {
    fileName: file.name,
    vendorName,
    vendorGstin,
    vendorPhone,
    vendorInvoiceNumber,
    vendorInvoiceDate,
    category,
    items,
    rawText,
    warnings,
  };
}
