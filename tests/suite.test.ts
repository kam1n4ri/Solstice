import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { encryptPDF } from '@pdfsmaller/pdf-encrypt';
import { decryptPdf } from '../src/shared/pdf/decryptPdf';
import { htmlToMarkdown, markdownToHtml } from '../src/shared/formatConverter';
import { createDocxFromHtml } from '../src/shared/docx/docxConverter';
import { findMatchesInDoc } from '../src/renderer/components/docs/docsSearchHelper';
import { compareVersions, selectPlatformDownloadUrl } from '../src/renderer/lib/hub/updatesService';
import { sortByNaturalFileName } from '../src/renderer/lib/pdf/pdfFileOrder';
import {
  baseToViewport,
  viewportToBase,
  rectBaseToViewport,
} from '../src/renderer/components/pdf/annotations/pdfRotationGeometry';
import { embedAnnotationsIntoPdf } from '../src/renderer/components/pdf/annotations/PdfAnnotationSaver';
import {
  clampCropRect,
  computeSnapPosition,
  hitTestLayers,
} from '../src/renderer/components/photo/engine/photoHitTest';
import { createBlankProject, createShapeLayer } from '../src/renderer/components/photo/engine/photoDefaults';
import { buildFilterString } from '../src/renderer/components/photo/engine/photoRenderer';
import { extractFontUrlsFromCss } from '../src/renderer/lib/hub/tauriFontBridge';
import { Schema } from '@tiptap/pm/model';

export async function runAllTests(): Promise<void> {
  const results: string[] = [];

  // 1. Markdown <-> HTML & XSS sanitization
  {
    const sampleHtml =
      '<table><tr><th>Col</th></tr><tr><td>Val</td></tr></table><ol><li>One</li><li>Two</li></ol><ul data-type="taskList"><li data-checked="true"><p>Done</p></li></ul>';
    const md = htmlToMarkdown(sampleHtml);
    assert.ok(md.includes('| Col |'), 'Markdown table missing');
    assert.ok(md.includes('1. One') && md.includes('2. Two'), 'Ordered list missing');
    assert.ok(md.includes('- [x] Done'), 'Task list checkbox missing');

    const unsafeMd =
      '# Title\n\n<script>alert(1)</script><img src="x" onerror="alert(2)">[bad](javascript:alert(3)) [ok](https://example.com)';
    const safeHtml = markdownToHtml(unsafeMd);
    assert.ok(!safeHtml.includes('<script'), 'Script tag was not stripped');
    assert.ok(!safeHtml.includes('onerror='), 'Inline event handler was not stripped');
    assert.ok(!safeHtml.includes('javascript:'), 'javascript: link was not stripped');
    assert.ok(safeHtml.includes('https://example.com'), 'Safe HTTPS link was removed');
    results.push('formatConverter + markdown XSS sanitization');
  }

  // 2. DOCX binary generation produces valid ZIP archive
  {
    const buf = await createDocxFromHtml('<h1>Hello</h1><p>World</p>');
    assert.ok(buf.length > 100, 'DOCX output unexpectedly small');
    assert.equal(buf[0], 0x50, 'DOCX missing PK header byte 0');
    assert.equal(buf[1], 0x4b, 'DOCX missing PK header byte 1');
    results.push('docxConverter binary PKZip output');
  }

  // 3. Docs Find & Replace helper (whitespace, non-overlapping, sentinel across inline atoms)
  {
    const schema = new Schema({
      nodes: {
        doc: { content: 'block+' },
        paragraph: { group: 'block', content: 'inline*', toDOM: () => ['p', 0] },
        text: { group: 'inline' },
        image: { group: 'inline', inline: true, atom: true, toDOM: () => ['img'] },
      },
    });
    const doc = schema.node('doc', null, [
      schema.node('paragraph', null, [
        schema.text('aaaa  foo'),
        schema.node('image'),
        schema.text('bar'),
      ]),
    ]);

    const nonOverlap = findMatchesInDoc(doc, 'aa', false);
    assert.equal(nonOverlap.length, 2, 'aa in aaaa should yield 2 non-overlapping matches');

    const spaces = findMatchesInDoc(doc, '  ', false);
    assert.equal(spaces.length, 1, 'Whitespace-only search should match double spaces');

    const acrossImg = findMatchesInDoc(doc, 'foobar', false);
    assert.equal(acrossImg.length, 0, 'Search must not match across inline non-text nodes');
    results.push('docsSearchHelper non-overlapping + whitespace + sentinel');
  }

  // 4. PDF Encrypt -> Decrypt round-trip & wrong-password rejection
  {
    const doc = await PDFDocument.create();
    doc.addPage([200, 200]).drawText('Secret Page');
    const plainBytes = await doc.save();
    const encryptedBytes = await encryptPDF(plainBytes, 'pass123');

    await assert.rejects(
      () => decryptPdf(encryptedBytes, 'wrongpass'),
      /password|decrypt/i,
      'Wrong password should be rejected'
    );

    const unlocked = await decryptPdf(encryptedBytes, 'pass123');
    assert.equal(unlocked.wasEncrypted, true, 'Expected PDF to report wasEncrypted=true');
    const reloaded = await PDFDocument.load(unlocked.bytes);
    assert.equal(reloaded.getPageCount(), 1, 'Unlocked PDF page count mismatch');
    results.push('PDF encrypt -> decrypt round-trip');
  }

  // 5. Hub Updates version comparison & release asset selection
  {
    assert.ok(compareVersions('v0.2.0', 'v0.1.9') > 0);
    assert.ok(compareVersions('v0.2.0-beta.1', 'v0.2.0') < 0);
    assert.equal(compareVersions('v0.1.0', '0.1.0'), 0);

    const assets = [
      { name: 'Solstice_0.2.0_amd64.AppImage', browser_download_url: 'https://example.com/app.AppImage' },
      { name: 'Solstice_0.2.0_x64-setup.exe', browser_download_url: 'http://insecure.example.com/setup.exe' },
    ];
    const selected = selectPlatformDownloadUrl(assets);
    assert.equal(selected, 'https://example.com/app.AppImage');
    results.push('updatesService semver + asset filtering');
  }

  // 6. Natural numeric filename ordering for Images to PDF / PDF Merge
  {
    const reversed = Array.from({ length: 27 }, (_, i) => ({
      fileName: `${String(27 - i).padStart(4, '0')}.png`,
    }));
    const sorted = sortByNaturalFileName(reversed);
    assert.equal(sorted[0].fileName, '0001.png');
    assert.equal(sorted[26].fileName, '0027.png');

    const mixedNums = [{ fileName: 'page10.jpg' }, { fileName: 'page2.jpg' }, { fileName: 'page1.jpg' }];
    const mixedSorted = sortByNaturalFileName(mixedNums).map((x) => x.fileName);
    assert.deepEqual(mixedSorted, ['page1.jpg', 'page2.jpg', 'page10.jpg']);
    results.push('pdfFileOrder natural numeric sort');
  }

  // 7. PDF annotation rotation geometry + persisted rotation in embedAnnotationsIntoPdf
  {
    for (const rot of [0, 90, 180, 270] as const) {
      const vp = baseToViewport(0.2, 0.3, rot);
      const back = viewportToBase(vp.x, vp.y, rot);
      assert.ok(Math.abs(back.x - 0.2) < 1e-9 && Math.abs(back.y - 0.3) < 1e-9, `Round-trip failed at ${rot}`);
    }

    const rotatedRect = rectBaseToViewport(
      { xRatio: 0.1, yRatio: 0.2, widthRatio: 0.3, heightRatio: 0.1 },
      90
    );
    assert.ok(Math.abs(rotatedRect.xRatio - 0.7) < 1e-9);
    assert.ok(Math.abs(rotatedRect.yRatio - 0.1) < 1e-9);
    assert.ok(Math.abs(rotatedRect.widthRatio - 0.1) < 1e-9);
    assert.ok(Math.abs(rotatedRect.heightRatio - 0.3) < 1e-9);

    const doc = await PDFDocument.create();
    doc.addPage([200, 300]);
    const orig = await doc.save();
    const out = await embedAnnotationsIntoPdf(
      orig,
      [
        {
          id: 'txt-1',
          type: 'text',
          pageNumber: 1,
          xRatio: 0.25,
          yRatio: 0.25,
          widthRatio: 0.4,
          text: 'Reviewed θ = ω²r OK',
          fontSize: 14,
          color: '#141416',
        },
        {
          id: 'pen-1',
          type: 'pen',
          pageNumber: 1,
          points: [{ xRatio: 0.1, yRatio: 0.1 }, { xRatio: 0.2, yRatio: 0.2 }],
          color: '#141416',
          width: 2.5,
        },
      ],
      90
    );
    const reloaded = await PDFDocument.load(out);
    assert.equal(reloaded.getPage(0).getRotation().angle, 90, 'Expected reader rotation to persist in saved PDF');
    assert.ok(out.byteLength > orig.byteLength, 'Expected embedded text & pen annotations to increase PDF size');
    // Verify second save onto an already-90-deg-rotated page works with Unicode text cleanly
    const out2 = await embedAnnotationsIntoPdf(
      out,
      [{ id: 'txt-2', type: 'text', pageNumber: 1, xRatio: 0.3, yRatio: 0.4, text: 'Rotated π check', fontSize: 16, color: '#e11d48' }],
      0
    );
    assert.ok(out2.byteLength > out.byteLength, 'Expected rotated-page Unicode note to embed without throwing');
    results.push('pdfRotationGeometry + text/rotation annotation persistence');
  }

  // 8. Solstice Photo hit-test, snapping, crop clamping & filter builder
  {
    const blank = createBlankProject('Test', 1000, 800);
    const shape = createShapeLayer(1000, 800, 'rect');
    const layers = [...blank.layers, shape];

    const hitInside = hitTestLayers(layers, 500, 400);
    assert.equal(hitInside?.id, shape.id, 'Center point should hit centered shape');
    assert.equal(hitTestLayers(layers, 20, 20), null, 'Corner outside empty paint layer should miss');

    const snapped = computeSnapPosition(404, 302, 200, 200, 1000, 800);
    assert.equal(snapped.x, 400);
    assert.equal(snapped.y, 300);
    assert.equal(snapped.guides.length, 2);

    const clamped = clampCropRect({ x: -20, y: 790, width: 1400, height: 100 }, 1000, 800);
    assert.equal(clamped.x, 0);
    assert.equal(clamped.width, 1000);
    assert.equal(clamped.height, 24);

    assert.equal(buildFilterString({ ...shape.adjustments }), 'none');
    assert.ok(buildFilterString({ ...shape.adjustments, brightness: 120, saturation: 80 }).includes('brightness(120%)'));
    results.push('photoHitTest + snap + crop clamp + filter builder');
  }

  // 9. Google Fonts CSS binary extraction (.ttf and .woff2)
  {
    const ttfCss = `
      @font-face {
        font-family: 'Poppins';
        font-weight: 400;
        src: url(https://fonts.gstatic.com/s/poppins/v24/reg.ttf) format('truetype');
      }
      @font-face {
        font-family: 'Poppins';
        font-weight: 700;
        src: url(https://fonts.gstatic.com/s/poppins/v24/bold.ttf) format('truetype');
      }
    `;
    const parsedTtf = extractFontUrlsFromCss(ttfCss, 'Poppins');
    assert.equal(parsedTtf.regularExt, 'ttf');
    assert.equal(parsedTtf.regularUrl, 'https://fonts.gstatic.com/s/poppins/v24/reg.ttf');
    assert.equal(parsedTtf.boldExt, 'ttf');
    assert.equal(parsedTtf.boldUrl, 'https://fonts.gstatic.com/s/poppins/v24/bold.ttf');

    const woff2Css = `
      /* latin */
      @font-face {
        font-family: 'Plus Jakarta Sans';
        font-weight: 200 800;
        src: url(https://fonts.gstatic.com/s/plusjakartasans/v12/var.woff2) format('woff2');
      }
    `;
    const parsedWoff2 = extractFontUrlsFromCss(woff2Css, 'Plus Jakarta Sans');
    assert.equal(parsedWoff2.regularExt, 'woff2');
    assert.equal(parsedWoff2.regularUrl, 'https://fonts.gstatic.com/s/plusjakartasans/v12/var.woff2');
    results.push('tauriFontBridge CSS extraction (.ttf + .woff2)');
  }

  console.log(`Passed ${results.length} TypeScript unit test suites:`);
  for (const name of results) {
    console.log(`  ✓ ${name}`);
  }
}
