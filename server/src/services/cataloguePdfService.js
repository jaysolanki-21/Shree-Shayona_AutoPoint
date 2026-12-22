const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const PDFDocument = require('pdfkit');
const Vehicle = require('../models/Vehicle');
const WebsiteSettings = require('../models/WebsiteSettings');
const env = require('../config/env');
const { formatDateTimeIST, formatINR } = require('../utils/exportUtils');

const isJpegOrPng = (buf) => {
  if (!Buffer.isBuffer(buf) || buf.length < 8) return false;
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47;
  return isJpg || isPng;
};

const toPdfSafeImageUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) return '';
  if (trimmed.includes('ik.imagekit.io')) {
    const sep = trimmed.includes('?') ? '&' : '?';
    return `${trimmed}${sep}tr=w-480,c-at_max,f-jpg,q-82`;
  }
  return trimmed;
};

const fetchImageBuffer = (url, timeoutMs = 2500, redirects = 0) =>
  new Promise((resolve) => {
    if (!url || redirects > 2) return resolve(null);
    let settled = false;
    const finish = (val) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };

    try {
      const client = url.startsWith('https://') ? https : http;
      const req = client.get(url, { timeout: timeoutMs }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return finish(fetchImageBuffer(res.headers.location, timeoutMs, redirects + 1));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return finish(null);
        }
        const chunks = [];
        let totalBytes = 0;
        res.on('data', (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes > 5 * 1024 * 1024) {
            req.destroy();
            return finish(null);
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          finish(isJpegOrPng(buf) ? buf : null);
        });
        res.on('error', () => finish(null));
      });
      req.on('timeout', () => {
        req.destroy();
        finish(null);
      });
      req.on('error', () => finish(null));
    } catch {
      finish(null);
    }
  });

const resolveShowroomLogoBuffer = async (settings) => {
  if (settings?.logo?.url) {
    const remoteBuf = await fetchImageBuffer(toPdfSafeImageUrl(settings.logo.url), 2500);
    if (remoteBuf) return remoteBuf;
  }

  const candidates = [
    path.resolve(__dirname, '../../../client/public/assets/logo.png'),
    path.resolve(__dirname, '../../../logo.png'),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const buf = fs.readFileSync(filePath);
        if (isJpegOrPng(buf)) return buf;
      }
    } catch {
      // ignore missing local logo
    }
  }
  return null;
};

const formatOwnershipLabel = (own) => {
  if (!own) return '—';
  if (own === '1') return '1st Owner';
  if (own === '2') return '2nd Owner';
  if (own === '3') return '3rd Owner';
  if (own === '4') return '4th Owner';
  return '5+ Owners';
};

const PUBLIC_CATALOGUE_SELECT =
  'brand category model variant slug manufactureYear registrationYear price isNegotiable engineCC kmDriven fuelType transmission colour ownership description location status images';

const generateVehicleCataloguePdf = async () => {
  const [settingsDoc, rawVehicles] = await Promise.all([
    WebsiteSettings.findOne({ singletonKey: 'main' }).lean(),
    Vehicle.find({
      isDeleted: false,
      isPublished: true,
      status: { $in: ['available', 'reserved'] },
    })
      .select(PUBLIC_CATALOGUE_SELECT)
      .populate('brand', 'name isActive')
      .populate('category', 'name isActive')
      .sort({ isFeatured: -1, status: 1, createdAt: -1 })
      .limit(500)
      .lean(),
  ]);

  const vehicles = rawVehicles.filter(
    (v) => v.brand?.isActive !== false && v.category?.isActive !== false
  );

  const shopName = settingsDoc?.shopName || 'SHREE SHAYONA AUTO POINT';
  const address =
    settingsDoc?.address ||
    'Shop No. 2/4, Sardar Complex, Near New Police Station, Katargam, Surat, Gujarat - 395004';
  const phone = settingsDoc?.phone ? `+91 ${String(settingsDoc.phone).replace(/^\+?91/, '')}` : '+91 80008 77000';
  const hours = settingsDoc?.hours || 'Open Daily: 10:00 AM - 8:00 PM';
  const websiteUrl = env.frontendUrl || 'https://shreeshayonaauto.in';
  const generatedText = `${formatDateTimeIST(new Date())} IST`;

  const logoBuffer = await resolveShowroomLogoBuffer(settingsDoc);

  // Pre-fetch primary thumbnails with capped concurrency (4 at a time)
  const imageBuffers = new Array(vehicles.length).fill(null);
  const CONCURRENCY = 4;
  for (let i = 0; i < vehicles.length; i += CONCURRENCY) {
    const batch = vehicles.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map((v) => {
        const mainImg = (v.images || []).find((img) => img.isMain) || (v.images || [])[0];
        return mainImg?.url ? fetchImageBuffer(toPdfSafeImageUrl(mainImg.url), 2500) : Promise.resolve(null);
      })
    );
    results.forEach((buf, offset) => {
      imageBuffers[i + offset] = buf;
    });
  }

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 36,
        bufferPages: true,
        info: {
          Title: `${shopName} — Vehicle Catalogue`,
          Author: shopName,
          Subject: 'Available New & Second-Hand Two-Wheelers',
        },
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const startX = doc.page.margins.left;
      const bottomLimit = doc.page.height - doc.page.margins.bottom - 24;

      const drawBannerHeader = () => {
        const y0 = doc.page.margins.top;
        doc.rect(startX, y0, pageWidth, 82).fill('#111214');

        let textX = startX + 14;
        if (logoBuffer) {
          try {
            doc.image(logoBuffer, startX + 12, y0 + 13, { fit: [56, 56], align: 'center', valign: 'center' });
            textX = startX + 80;
          } catch {
            // fallback to text-only header
          }
        }

        doc
          .fillColor('#FFFFFF')
          .font('Helvetica-Bold')
          .fontSize(15)
          .text(shopName, textX, y0 + 12, { width: pageWidth - (textX - startX) - 140 });

        doc
          .fillColor('#E5E7EB')
          .font('Helvetica')
          .fontSize(8)
          .text(address.replace(/–/g, '-'), textX, y0 + 33, {
            width: pageWidth - (textX - startX) - 140,
          })
          .text(`Call / WhatsApp: ${phone}  |  ${hours}`, textX, y0 + 56, {
            width: pageWidth - (textX - startX) - 12,
          });

        doc
          .fillColor('#FCA5A5')
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .text('VEHICLE CATALOGUE', startX + pageWidth - 138, y0 + 14, {
            width: 126,
            align: 'right',
          });
        doc
          .fillColor('#D1D5DB')
          .font('Helvetica')
          .fontSize(7.5)
          .text(`Generated: ${generatedText}`, startX + pageWidth - 148, y0 + 29, {
            width: 136,
            align: 'right',
          })
          .text(websiteUrl, startX + pageWidth - 148, y0 + 41, {
            width: 136,
            align: 'right',
          });

        doc.y = y0 + 96;
      };

      drawBannerHeader();

      doc
        .fillColor('#1B1D21')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(`Available & Reserved Two-Wheelers (${vehicles.length})`, startX, doc.y);
      doc
        .fillColor('#6B6F76')
        .font('Helvetica')
        .fontSize(8.5)
        .text(
          'All vehicles are subject to in-person inspection and final confirmation at our Katargam showroom.',
          startX,
          doc.y + 2
        );
      doc.y += 14;

      if (vehicles.length === 0) {
        doc.roundedRect(startX, doc.y, pageWidth, 60, 6).fillAndStroke('#F5F5F4', '#E4E4E1');
        doc
          .fillColor('#6B6F76')
          .font('Helvetica')
          .fontSize(10)
          .text('No publicly listed vehicles available right now. Please contact our showroom.', startX, doc.y + 23, {
            width: pageWidth,
            align: 'center',
          });
      } else {
        const cardGap = 10;

        vehicles.forEach((v, idx) => {
          const cleanDescription =
            typeof v.description === 'string'
              ? v.description.replace(/\s+/g, ' ').trim()
              : '';
          const cardHeight = cleanDescription ? 126 : 112;

          if (doc.y + cardHeight > bottomLimit) {
            doc.addPage();
            drawBannerHeader();
          }

          const cardY = doc.y;
          doc.roundedRect(startX, cardY, pageWidth, cardHeight, 6).fillAndStroke('#FFFFFF', '#E4E4E1');

          // Left image box (145 x 92+) preserving aspect ratio
          const imgX = startX + 10;
          const imgY = cardY + 10;
          const imgW = 145;
          const imgH = cardHeight - 20;
          doc.roundedRect(imgX, imgY, imgW, imgH, 4).fill('#F5F5F4');

          const buf = imageBuffers[idx];
          if (buf) {
            try {
              doc.image(buf, imgX, imgY, {
                fit: [imgW, imgH],
                align: 'center',
                valign: 'center',
              });
            } catch {
              doc
                .fillColor('#6B6F76')
                .font('Helvetica')
                .fontSize(8)
                .text('Photo at Showroom', imgX, imgY + Math.floor(imgH / 2) - 4, {
                  width: imgW,
                  align: 'center',
                });
            }
          } else {
            doc
              .fillColor('#6B6F76')
              .font('Helvetica')
              .fontSize(8)
              .text('Photos Coming Soon', imgX, imgY + Math.floor(imgH / 2) - 4, {
                width: imgW,
                align: 'center',
              });
          }

          const infoX = imgX + imgW + 14;
          const infoW = pageWidth - imgW - 34;

          const brandName = v.brand?.name || '';
          const categoryName = v.category?.name || '';
          const yearSuffix = v.manufactureYear ? ` (${v.manufactureYear})` : '';
          const vehicleTitle = `${brandName} ${v.model}${v.variant ? ` ${v.variant}` : ''}${yearSuffix}`.trim();

          doc
            .fillColor('#111214')
            .font('Helvetica-Bold')
            .fontSize(11.5)
            .text(vehicleTitle, infoX, cardY + 12, { width: infoW - 95, ellipsis: true });

          const statusUpper = String(v.status || 'available').toUpperCase();
          const statusColor = statusUpper === 'RESERVED' ? '#2563EB' : '#16A34A';
          doc
            .fillColor(statusColor)
            .font('Helvetica-Bold')
            .fontSize(8)
            .text(statusUpper, infoX + infoW - 90, cardY + 14, { width: 90, align: 'right' });

          const hasValidPrice = typeof v.price === 'number' && v.price > 0;
          doc
            .fillColor('#E5391F')
            .font('Helvetica-Bold')
            .fontSize(hasValidPrice ? 13 : 10.5)
            .text(
              hasValidPrice ? formatINR(v.price, { ascii: true }) : 'Contact Showroom for Price',
              infoX,
              cardY + 30
            );

          if (hasValidPrice && v.isNegotiable) {
            doc
              .fillColor('#6B6F76')
              .font('Helvetica')
              .fontSize(8)
              .text('Negotiable at showroom', infoX + 115, cardY + 34);
          }

          const specsLine1 = [
            categoryName ? `Category: ${categoryName}` : null,
            v.engineCC ? `Engine: ${v.engineCC} CC` : null,
            v.fuelType ? `Fuel: ${v.fuelType}` : null,
            v.transmission ? `Transmission: ${v.transmission}` : null,
          ]
            .filter(Boolean)
            .join('   |   ');

          const specsLine2 = [
            v.kmDriven !== undefined && v.kmDriven !== null
              ? `Driven: ${Number(v.kmDriven || 0).toLocaleString('en-IN')} km`
              : null,
            `Ownership: ${formatOwnershipLabel(v.ownership)}`,
            v.colour ? `Colour: ${v.colour}` : null,
            v.location ? `Showroom: ${v.location}` : null,
          ]
            .filter(Boolean)
            .join('   |   ');

          doc
            .fillColor('#1B1D21')
            .font('Helvetica')
            .fontSize(8.5)
            .text(specsLine1, infoX, cardY + 52, { width: infoW, ellipsis: true });

          doc
            .fillColor('#4B5563')
            .font('Helvetica')
            .fontSize(8.5)
            .text(specsLine2, infoX, cardY + 67, { width: infoW, ellipsis: true });

          if (cleanDescription) {
            doc
              .fillColor('#4B5563')
              .font('Helvetica')
              .fontSize(8)
              .text(cleanDescription, infoX, cardY + 83, {
                width: infoW,
                height: 22,
                ellipsis: true,
              });
          }

          doc
            .fillColor('#6B6F76')
            .font('Helvetica')
            .fontSize(7.5)
            .text(`View online: ${websiteUrl}/vehicles/${v.slug}`, infoX, cardY + cardHeight - 20, {
              width: infoW,
              ellipsis: true,
            });

          doc.y = cardY + cardHeight + cardGap;
        });
      }

      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i += 1) {
        doc.switchToPage(i);
        const footerY = doc.page.height - 28;
        doc
          .fillColor('#6B6F76')
          .font('Helvetica')
          .fontSize(7.5)
          .text(`${shopName} | ${phone} | ${websiteUrl}`, startX, footerY, {
            width: pageWidth * 0.72,
            align: 'left',
          })
          .text(`Page ${i + 1} of ${range.count}`, startX + pageWidth * 0.72, footerY, {
            width: pageWidth * 0.28,
            align: 'right',
          });
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};

module.exports = {
  generateVehicleCataloguePdf,
};
