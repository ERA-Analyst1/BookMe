import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import { Platform } from 'react-native';

import type { Book, Chapter } from './api';
import { styleLabel } from './styles';

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const paragraphs = (content: string) =>
  content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeXml(p).replace(/\n/g, '<br/>')}</p>`)
    .join('\n');

const safeFileName = (title: string) => title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'book';

const BOOK_CSS = `
body { font-family: Georgia, 'Times New Roman', serif; line-height: 1.6; color: #2b2118; margin: 0 6%; }
h1.book-title { text-align: center; font-size: 2.4em; margin-top: 30%; }
p.subtitle { text-align: center; font-style: italic; color: #7a6650; }
h2 { text-align: center; margin-top: 2.5em; font-size: 1.5em; }
h2 small { display: block; font-size: 0.6em; letter-spacing: 0.2em; text-transform: uppercase; color: #9a8468; }
p { text-indent: 1.5em; margin: 0 0 0.6em; text-align: justify; }
.chapter { page-break-before: always; }
`;

export function bookToHtml(book: Book, chapters: Chapter[]): string {
  const body = chapters
    .map(
      (c, i) => `<section class="chapter"><h2><small>Chapter ${i + 1}</small>${escapeXml(c.title)}</h2>
${paragraphs(c.content)}</section>`,
    )
    .join('\n');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${escapeXml(book.title)}</title>
<style>${BOOK_CSS}</style></head><body>
<h1 class="book-title">${escapeXml(book.title)}</h1>
<p class="subtitle">${escapeXml(styleLabel(book.style))} · Written with Book Me</p>
${body}
</body></html>`;
}

export async function exportPdf(book: Book, chapters: Chapter[]): Promise<void> {
  const html = bookToHtml(book, chapters);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  const target = new File(Paths.cache, `${safeFileName(book.title)}.pdf`);
  if (target.exists) target.delete();
  new File(uri).move(target);
  await Sharing.shareAsync(target.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}

export async function buildEpub(book: Book, chapters: Chapter[]): Promise<Uint8Array> {
  const zip = new JSZip();
  const id = `urn:uuid:${book.id}`;
  const title = escapeXml(book.title);
  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

  // The mimetype file must be first and uncompressed.
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`,
  );
  zip.file('OEBPS/style.css', BOOK_CSS);

  const xhtml = (heading: string, inner: string) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><meta charset="utf-8"/><title>${heading}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>${inner}</body></html>`;

  zip.file(
    'OEBPS/title.xhtml',
    xhtml(title, `<h1 class="book-title">${title}</h1><p class="subtitle">${escapeXml(styleLabel(book.style))}</p>`),
  );
  chapters.forEach((c, i) => {
    zip.file(
      `OEBPS/chapter-${i + 1}.xhtml`,
      xhtml(escapeXml(c.title), `<h2><small>Chapter ${i + 1}</small>${escapeXml(c.title)}</h2>\n${paragraphs(c.content)}`),
    );
  });

  const navItems = chapters
    .map((c, i) => `<li><a href="chapter-${i + 1}.xhtml">${escapeXml(c.title)}</a></li>`)
    .join('\n');
  zip.file(
    'OEBPS/nav.xhtml',
    xhtml('Contents', `<nav epub:type="toc" id="toc"><h2>Contents</h2><ol>${navItems}</ol></nav>`),
  );

  const manifest = chapters
    .map((_, i) => `<item id="ch${i + 1}" href="chapter-${i + 1}.xhtml" media-type="application/xhtml+xml"/>`)
    .join('\n    ');
  const spine = chapters.map((_, i) => `<itemref idref="ch${i + 1}"/>`).join('\n    ');
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${id}</dc:identifier>
    <dc:title>${title}</dc:title>
    <dc:language>en</dc:language>
    <dc:creator>Book Me</dc:creator>
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="css" href="style.css" media-type="text/css"/>
    <item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>
    ${manifest}
  </manifest>
  <spine>
    <itemref idref="title"/>
    <itemref idref="nav"/>
    ${spine}
  </spine>
</package>`,
  );

  return zip.generateAsync({ type: 'uint8array', mimeType: 'application/epub+zip' });
}

export async function exportEpub(book: Book, chapters: Chapter[]): Promise<void> {
  const bytes = await buildEpub(book, chapters);
  const name = `${safeFileName(book.title)}.epub`;

  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/epub+zip' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(bytes);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/epub+zip', UTI: 'org.idpf.epub-container' });
}
