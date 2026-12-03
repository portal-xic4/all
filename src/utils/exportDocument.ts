function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFileName(value: string): string {
  return value
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 100) || 'Light-materi';
}

export async function downloadStudyGuideDocx(title: string, markdown: string): Promise<void> {
  if (!title.trim() || !markdown.trim()) throw new Error('Judul dan isi materi diperlukan untuk ekspor DOCX.');

  const { Document, HeadingLevel, Packer, Paragraph } = await import('docx');
  const content = markdown.split(/\r?\n/).map((line) => {
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      return new Paragraph({
        text: heading[2],
        heading: level === 1 ? HeadingLevel.HEADING_1 : level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3,
      });
    }

    const bullet = /^[-*]\s+(.+)$/.exec(line);
    if (bullet) {
      return new Paragraph({ text: bullet[1], numbering: { reference: 'light-bullets', level: 0 } });
    }

    const numbered = /^\d+[.)]\s+(.+)$/.exec(line);
    if (numbered) {
      return new Paragraph({ text: numbered[1], numbering: { reference: 'light-numbering', level: 0 } });
    }

    return new Paragraph({ text: line || ' ' });
  });

  const document = new Document({
    numbering: {
      config: [{
        reference: 'light-numbering',
        levels: [{
          level: 0,
          format: 'decimal',
          text: '%1.',
          alignment: 'left',
          style: { paragraph: { indent: { left: 720, hanging: 360 } } },
        }],
      }, {
        reference: 'light-bullets',
        levels: [{
          level: 0,
          format: 'bullet',
          text: '•',
          alignment: 'left',
          style: { paragraph: { indent: { left: 720, hanging: 360 } } },
        }],
      }],
    },
    sections: [{
      children: [
        new Paragraph({ text: title.trim(), heading: HeadingLevel.TITLE }),
        new Paragraph({ text: `Disusun dengan Light · ${new Date().toLocaleDateString('id-ID')}` }),
        ...content,
      ],
    }],
  });

  const blob = await Packer.toBlob(document);
  downloadBlob(blob, `${safeFileName(title)}.docx`);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] || character);
}

export function printStudyGuide(title: string, markdown: string): void {
  if (!title.trim() || !markdown.trim()) throw new Error('Judul dan isi materi diperlukan untuk ekspor PDF.');

  const printWindow = window.open('', '_blank');
  if (!printWindow) throw new Error('Jendela cetak diblokir browser. Izinkan pop-up lalu coba lagi.');

  const body = markdown.split(/\r?\n/).map((line) => {
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) return `<h${heading[1].length + 1}>${escapeHtml(heading[2])}</h${heading[1].length + 1}>`;
    const bullet = /^[-*]\s+(.+)$/.exec(line);
    if (bullet) return `<p class="bullet">• ${escapeHtml(bullet[1])}</p>`;
    const numbered = /^\d+[.)]\s+(.+)$/.exec(line);
    if (numbered) return `<p class="bullet">${escapeHtml(line)}</p>`;
    return line.trim() ? `<p>${escapeHtml(line)}</p>` : '<div class="spacer"></div>';
  }).join('');

  printWindow.document.write(`<!doctype html>
    <html lang="id">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>${escapeHtml(title.trim())}</title>
        <style>
          body{font-family:Arial,sans-serif;color:#202034;max-width:780px;margin:40px auto;padding:0 28px;line-height:1.65}
          h1{font-size:28px;color:#4e46dd;border-bottom:2px solid #eeedff;padding-bottom:12px}
          h2{font-size:21px;color:#4e46dd;margin-top:28px;break-after:avoid}
          h3{font-size:17px;margin-top:20px;break-after:avoid}
          p{margin:8px 0;white-space:pre-wrap}
          .bullet{padding-left:20px}
          .spacer{height:8px}
          @page{size:A4;margin:20mm}
          @media print{body{max-width:none;margin:0;padding:0}h1,h2,h3{break-after:avoid}}
        </style>
      </head>
      <body><h1>${escapeHtml(title.trim())}</h1>${body}</body>
    </html>`);
  printWindow.document.close();
  printWindow.focus();
  window.setTimeout(() => printWindow.print(), 250);
}
