const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

const sanitizeSpreadsheetCell = (value) => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : '';
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  const str = String(value).replace(/\r?\n/g, ' ').trim();
  if (!str) return '';
  return FORMULA_PREFIX_RE.test(str) ? `'${str}` : str;
};

const sanitizeCsvField = (value) => {
  const safe = sanitizeSpreadsheetCell(value);
  const str = String(safe);
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
};

const formatDateIST = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

const formatDateTimeIST = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const datePart = formatDateIST(date);
  const timePart = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return `${datePart} ${timePart}`;
};

const formatINR = (amount, { ascii = false } = {}) => {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return '—';
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Number(amount));
  return ascii ? `Rs. ${formatted}` : `₹ ${formatted}`;
};

/**
 * Generates UTF-8 CSV with BOM and optional metadata header comment lines.
 * Neutralizes spreadsheet formula injection on every cell.
 */
const generateCsvBuffer = ({ columns, rows, title = '', filterSummary = '' }) => {
  const lines = [];
  if (title) {
    lines.push(`${sanitizeCsvField(title)}`);
  }
  if (filterSummary) {
    lines.push(`${sanitizeCsvField(`Generated: ${formatDateTimeIST(new Date())} IST | ${filterSummary}`)}`);
  }
  lines.push(columns.map((c) => sanitizeCsvField(c.label)).join(','));

  for (const row of rows) {
    const line = columns
      .map((col) => {
        const raw = typeof col.value === 'function' ? col.value(row) : row[col.key];
        return sanitizeCsvField(raw);
      })
      .join(',');
    lines.push(line);
  }

  // UTF-8 BOM for proper Excel rendering of Indian text & ₹ symbol
  return Buffer.from(`\uFEFF${lines.join('\r\n')}`, 'utf8');
};

/**
 * Generates formatted XLSX buffer using ExcelJS.
 */
const generateXlsxBuffer = async ({
  title,
  sheetName = 'Report',
  columns,
  rows,
  filterSummary = '',
  summaryRows = [],
}) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SHREE SHAYONA AUTO POINT';
  workbook.created = new Date();

  const safeSheetName = String(sheetName || 'Report')
    .replace(/[*?:\\/[\]]/g, ' ')
    .slice(0, 31)
    .trim() || 'Report';

  const sheet = workbook.addWorksheet(safeSheetName, {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  const colCount = Math.max(columns.length, 1);

  // Title Row
  sheet.addRow([sanitizeSpreadsheetCell(title || 'SHREE SHAYONA AUTO POINT Report')]);
  sheet.mergeCells(1, 1, 1, colCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.font = { bold: true, size: 14, color: { argb: 'FF111214' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F4' } };
  sheet.getRow(1).height = 24;

  // Subtitle / Filter Summary Row
  const metaText = `SHREE SHAYONA AUTO POINT | Generated: ${formatDateTimeIST(new Date())} IST${
    filterSummary ? ` | ${filterSummary}` : ''
  }`;
  sheet.addRow([sanitizeSpreadsheetCell(metaText)]);
  sheet.mergeCells(2, 1, 2, colCount);
  sheet.getCell(2, 1).font = { size: 10, color: { argb: 'FF6B6F76' } };
  sheet.getRow(2).height = 18;

  // Spacer row
  sheet.addRow([]);

  // Header row (Row 4)
  const headerRow = sheet.addRow(columns.map((c) => sanitizeSpreadsheetCell(c.label)));
  headerRow.height = 22;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111214' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FFE4E4E1' } },
    };
  });

  // Data rows
  rows.forEach((row, idx) => {
    const values = columns.map((col) => {
      const raw = typeof col.value === 'function' ? col.value(row) : row[col.key];
      return sanitizeSpreadsheetCell(raw);
    });
    const excelRow = sheet.addRow(values);
    excelRow.eachCell((cell, colIndex) => {
      const col = columns[colIndex - 1];
      cell.font = { size: 10, color: { argb: 'FF1B1D21' } };
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAFAF9' } };
      }
      if (col?.type === 'currency' && typeof cell.value === 'number') {
        cell.numFmt = '₹ #,##,##0';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else if (col?.type === 'number' && typeof cell.value === 'number') {
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else {
        cell.alignment = { vertical: 'middle', wrapText: true };
      }
    });
  });

  if (summaryRows.length > 0) {
    sheet.addRow([]);
    summaryRows.forEach((s) => {
      const sRow = sheet.addRow([
        sanitizeSpreadsheetCell(s.label),
        sanitizeSpreadsheetCell(s.value),
      ]);
      sRow.getCell(1).font = { bold: true, size: 10 };
      sRow.getCell(2).font = { bold: true, size: 10 };
    });
  }

  // Column widths
  columns.forEach((col, i) => {
    const column = sheet.getColumn(i + 1);
    column.width = col.width || 18;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
};

/**
 * Generates clean A4 PDF report using PDFKit with repeating headers and page numbers.
 * Uses ASCII-safe "Rs." formatting so built-in Helvetica font never drops currency glyphs.
 */
const generatePdfBuffer = ({
  title,
  subtitle = '',
  filterSummary = '',
  dealership = {},
  columns,
  rows,
  kpiSummary = [],
  orientation,
}) =>
  new Promise((resolve, reject) => {
    try {
      const layout = orientation || (columns.length > 6 ? 'landscape' : 'portrait');
      const doc = new PDFDocument({
        size: 'A4',
        layout,
        margins: { top: 42, bottom: 48, left: 36, right: 36 },
        bufferPages: true,
        info: {
          Title: title || 'Dealership Report',
          Author: dealership.name || 'SHREE SHAYONA AUTO POINT',
        },
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const startX = doc.page.margins.left;
      const bottomLimit = doc.page.height - doc.page.margins.bottom - 24;

      const brandName = dealership.name || 'SHREE SHAYONA AUTO POINT';
      const addressLine = dealership.address || 'Katargam, Surat, Gujarat, India';
      const phoneLine = dealership.phone ? `Phone: ${dealership.phone}` : '';

      // Compute proportional column widths
      const totalWeight = columns.reduce((sum, col) => sum + (col.width || 16), 0);
      const colWidths = columns.map((col) => ((col.width || 16) / totalWeight) * pageWidth);

      const drawHeaderBlock = () => {
        doc
          .rect(startX, doc.y, pageWidth, 4)
          .fill('#E5391F');
        doc.moveDown(0.5);

        doc
          .fillColor('#111214')
          .font('Helvetica-Bold')
          .fontSize(15)
          .text(brandName, startX, doc.y);

        doc
          .fillColor('#6B6F76')
          .font('Helvetica')
          .fontSize(8.5)
          .text([addressLine, phoneLine].filter(Boolean).join('  |  '));

        doc.moveDown(0.5);

        doc
          .fillColor('#111214')
          .font('Helvetica-Bold')
          .fontSize(13)
          .text(title || 'Report');

        if (subtitle) {
          doc.fillColor('#1B1D21').font('Helvetica').fontSize(9).text(subtitle);
        }

        doc
          .fillColor('#6B6F76')
          .font('Helvetica')
          .fontSize(8)
          .text(
            `Generated: ${formatDateTimeIST(new Date())} IST${
              filterSummary ? `  |  Filters: ${filterSummary}` : ''
            }`
          );

        doc.moveDown(0.6);

        if (kpiSummary.length > 0) {
          const boxGap = 8;
          const boxWidth = (pageWidth - boxGap * (kpiSummary.length - 1)) / kpiSummary.length;
          const boxY = doc.y;
          const boxHeight = 36;
          kpiSummary.forEach((kpi, idx) => {
            const x = startX + idx * (boxWidth + boxGap);
            doc
              .roundedRect(x, boxY, boxWidth, boxHeight, 4)
              .fillAndStroke('#F5F5F4', '#E4E4E1');
            doc
              .fillColor('#6B6F76')
              .font('Helvetica')
              .fontSize(7.5)
              .text(String(kpi.label).toUpperCase(), x + 8, boxY + 6, {
                width: boxWidth - 16,
                ellipsis: true,
              });
            doc
              .fillColor('#111214')
              .font('Helvetica-Bold')
              .fontSize(10.5)
              .text(String(kpi.value), x + 8, boxY + 18, {
                width: boxWidth - 16,
                ellipsis: true,
              });
          });
          doc.y = boxY + boxHeight + 12;
        }
      };

      const drawTableHeader = (yPos) => {
        const headerHeight = 22;
        doc.rect(startX, yPos, pageWidth, headerHeight).fill('#111214');
        let x = startX;
        columns.forEach((col, i) => {
          doc
            .fillColor('#FFFFFF')
            .font('Helvetica-Bold')
            .fontSize(8)
            .text(String(col.label), x + 5, yPos + 6, {
              width: colWidths[i] - 10,
              align: col.align || 'left',
              ellipsis: true,
            });
          x += colWidths[i];
        });
        return yPos + headerHeight;
      };

      drawHeaderBlock();

      if (rows.length === 0) {
        doc
          .roundedRect(startX, doc.y, pageWidth, 48, 4)
          .fillAndStroke('#F5F5F4', '#E4E4E1');
        doc
          .fillColor('#6B6F76')
          .font('Helvetica')
          .fontSize(10)
          .text('No matching records found for the selected filters.', startX, doc.y + 18, {
            width: pageWidth,
            align: 'center',
          });
      } else {
        let currentY = drawTableHeader(doc.y);

        rows.forEach((row, rowIndex) => {
          const cells = columns.map((col) => {
            const raw = typeof col.pdfValue === 'function'
              ? col.pdfValue(row)
              : typeof col.value === 'function'
              ? col.value(row)
              : row[col.key];
            if (col.type === 'currency' && typeof raw === 'number') {
              return formatINR(raw, { ascii: true });
            }
            if (raw === null || raw === undefined || raw === '') return '—';
            return String(raw).replace(/₹/g, 'Rs. ').replace(/\r?\n/g, ' ');
          });

          // Estimate row height cleanly
          let maxTextHeight = 14;
          cells.forEach((text, idx) => {
            const h = doc.font('Helvetica').fontSize(8).heightOfString(text, {
              width: colWidths[idx] - 10,
            });
            if (h > maxTextHeight) maxTextHeight = h;
          });
          const rowHeight = Math.min(48, Math.max(20, maxTextHeight + 10));

          if (currentY + rowHeight > bottomLimit) {
            doc.addPage();
            currentY = drawTableHeader(doc.page.margins.top);
          }

          if (rowIndex % 2 === 1) {
            doc.rect(startX, currentY, pageWidth, rowHeight).fill('#FAFAF9');
          }

          let x = startX;
          cells.forEach((text, i) => {
            doc
              .fillColor('#1B1D21')
              .font('Helvetica')
              .fontSize(8)
              .text(text, x + 5, currentY + 5, {
                width: colWidths[i] - 10,
                height: rowHeight - 8,
                align: columns[i].align || 'left',
                ellipsis: true,
              });
            x += colWidths[i];
          });

          doc
            .moveTo(startX, currentY + rowHeight)
            .lineTo(startX + pageWidth, currentY + rowHeight)
            .lineWidth(0.5)
            .strokeColor('#E4E4E1')
            .stroke();

          currentY += rowHeight;
        });
      }

      // Page numbers footer on every page
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i += 1) {
        doc.switchToPage(i);
        const footerY = doc.page.height - 30;
        doc
          .fillColor('#6B6F76')
          .font('Helvetica')
          .fontSize(7.5)
          .text(
            `${brandName} — Confidential Internal Report`,
            startX,
            footerY,
            { width: pageWidth / 2, align: 'left' }
          )
          .text(
            `Page ${i + 1} of ${range.count}`,
            startX + pageWidth / 2,
            footerY,
            { width: pageWidth / 2, align: 'right' }
          );
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });

module.exports = {
  sanitizeSpreadsheetCell,
  formatDateIST,
  formatDateTimeIST,
  formatINR,
  generateCsvBuffer,
  generateXlsxBuffer,
  generatePdfBuffer,
};
