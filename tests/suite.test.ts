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
import { extractFontUrlsFromCss } from '../src/renderer/lib/hub/tauriFontBridge';
import { buildChannelLut256, buildCombinedCurvesRgba, createDefaultCurves } from '../src/renderer/components/photo/engine/photoCurvesLut';
import { buildNdcToDocMatrix, buildTileToNdcMatrix } from '../src/renderer/components/photo/engine/photoMatrixUtils';
import {
  createAdjustmentLayer,
  createBlankDocument,
  createDefaultEffects,
  createGradientLayer,
  createGroupLayer,
  createShapeLayer,
  createSolidLayer,
  createTextLayer,
} from '../src/renderer/components/photo/state/photoDefaults';
import { computeDynamicLayerKey, computeEffectPadding } from '../src/renderer/components/photo/engine/photoDynamicRaster';
import { measureTextLayerBounds } from '../src/renderer/components/photo/engine/photoTextMeasure';
import {
  addEffectToLayer,
  getEffectiveGpuAdjustments,
  removeEffectFromLayer,
  toggleEffectInStack,
} from '../src/renderer/components/photo/state/photoEffectOps';
import {
  createLassoSelection,
  createMagicWandSelection,
  createMarqueeSelection,
  invertSelectionMask,
} from '../src/renderer/components/photo/engine/photoSelectionEngine';
import {
  buildPenShapeLayer,
  penPathToSelection,
} from '../src/renderer/components/photo/engine/photoPenUtils';
import { PhotoRetouchStrokeSession } from '../src/renderer/components/photo/engine/photoRetouchEngine';
import {
  applyCropToDocument,
  deleteLayerById,
  duplicateLayerById,
  hasActiveEffects,
  hasNonDefaultAdjustments,
  insertLayerAboveSelected,
  isTransformableLayer,
  patchActiveAdjustment,
  reorderLayer,
} from '../src/renderer/components/photo/state/photoLayerOps';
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

  // 2. DOCX binary generation produces valid ZIP archive (including links, highlights, nested lists, page breaks)
  {
    const richHtml = [
      '<h1>Hello</h1>',
      '<p style="line-height: 1.5; margin-left: 24px">Visit <a href="https://example.com">Example</a> and <mark data-color="#fef08a">note</mark>.</p>',
      '<p></p>',
      '<ul><li><p>Parent</p><ul><li><p>Nested child</p></li></ul></li></ul>',
      '<div data-page-break="true" class="page-break-divider"></div>',
      '<p>Page 2</p>',
    ].join('');
    const buf = await createDocxFromHtml(richHtml);
    assert.ok(buf.length > 100, 'DOCX output unexpectedly small');
    assert.equal(buf[0], 0x50, 'DOCX missing PK header byte 0');
    assert.equal(buf[1], 0x4b, 'DOCX missing PK header byte 1');
    results.push('docxConverter binary PKZip output (links, highlights, nested lists, page breaks)');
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

  // 8. Google Fonts CSS binary extraction (.ttf and .woff2)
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

  // 9. Solstice Photo curves LUT, GPU matrices, and non-destructive layer/crop ops
  {
    const linearLut = buildChannelLut256([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ]);
    assert.equal(linearLut[0], 0);
    assert.equal(linearLut[128], 128);
    assert.equal(linearLut[255], 255);

    const liftedCurves = createDefaultCurves();
    liftedCurves.master = [
      { x: 0, y: 0 },
      { x: 0.5, y: 0.75 },
      { x: 1, y: 1 },
    ];
    const rgbaLut = buildCombinedCurvesRgba(liftedCurves);
    assert.equal(rgbaLut.length, 256 * 4);
    assert.ok(rgbaLut[128 * 4] > 175 && rgbaLut[128 * 4] < 205, 'Midtone lift curve should map 0.5 near 0.75');

    // Verify top-left NDC (-1, +1) maps to document UV (0, 0) when pan=0, zoom=1
    const ndcToDoc = buildNdcToDocMatrix({ panX: 0, panY: 0, zoom: 1 }, 1000, 500, 1000, 500);
    const uTopLeft = ndcToDoc[0] * -1 + ndcToDoc[6];
    const vTopLeft = ndcToDoc[4] * 1 + ndcToDoc[7];
    assert.ok(Math.abs(uTopLeft) < 1e-5 && Math.abs(vTopLeft) < 1e-5, 'NDC top-left must map to doc UV (0,0)');

    const tileMat = buildTileToNdcMatrix(
      { x: 0, y: 0, width: 1000, height: 500, rotation: 0, flipX: false, flipY: false },
      0, 0, 1000, 500, 1000, 500,
      { panX: 0, panY: 0, zoom: 1 }, 1000, 500
    );
    assert.ok(Math.abs(tileMat[6] - -1) < 1e-5 && Math.abs(tileMat[7] - 1) < 1e-5, 'Tile (0,0) must map to NDC (-1,+1)');

    let doc = createBlankDocument({ title: 'Test', width: 1000, height: 800, background: 'transparent' });
    const grp = createGroupLayer('Backdrop');
    doc = insertLayerAboveSelected(doc, grp);
    const fill = createSolidLayer(1000, 800, '#3b82f6', 'Sky');
    fill.parentId = grp.id;
    doc = { ...doc, layers: [fill, ...doc.layers], selectedLayerId: fill.id };
    doc = duplicateLayerById(doc, fill.id);
    assert.equal(doc.layers.length, 3);
    doc = reorderLayer(doc, doc.layers[2].id, 0);
    assert.equal(doc.layers[0].id, grp.id);

    // Per-layer adjustment when a specific layer is selected
    doc = patchActiveAdjustment(doc, { exposure: 1.25 });
    const adjTarget = doc.layers.find((l) => l.id === doc.selectedLayerId);
    assert.ok(adjTarget && adjTarget.adjustments?.exposure === 1.25 && hasNonDefaultAdjustments(adjTarget.adjustments));

    // Global adjustment layer when no layer is selected
    const docWithGlobal = patchActiveAdjustment({ ...doc, selectedLayerId: null }, { contrast: 25 });
    assert.ok(docWithGlobal.layers.some((l) => l.kind === 'adjustment' && l.adjustments?.contrast === 25));

    const cropped = applyCropToDocument(doc, { x: 100, y: 50, width: 600, height: 400, straightenDeg: 0 });
    assert.equal(cropped.width, 600);
    assert.equal(cropped.height, 400);
    const movedFill = cropped.layers.find((l) => l.id === fill.id);
    assert.equal(movedFill?.transform.x, -100);
    assert.equal(movedFill?.transform.y, -50);

    const afterDeleteGrp = deleteLayerById(doc, grp.id);
    assert.ok(!afterDeleteGrp.layers.some((l) => l.id === grp.id || l.parentId === grp.id));

    // Wave 2A: Text, Shape, Gradient factories, effect padding, and cache key stability
    const txt = createTextLayer(1200, 800, { text: 'Golden hour', fontFamily: 'Playfair Display' });
    const shp = createShapeLayer('polygon', { x: 40, y: 50, width: 200, height: 200 }, { sides: 6 });
    const grad = createGradientLayer(1200, 800, { angle: 135 });
    assert.ok(isTransformableLayer(txt) && isTransformableLayer(shp) && isTransformableLayer(grad));
    assert.equal(hasActiveEffects(txt), false);
    const fx = createDefaultEffects();
    fx.dropShadow!.enabled = true;
    fx.dropShadow!.blur = 20;
    fx.dropShadow!.offsetY = 10;
    txt.effects = fx;
    assert.equal(hasActiveEffects(txt), true);
    assert.ok(computeEffectPadding(txt.effects) >= 54, 'Drop shadow padding should accommodate blur + offset');
    const k1 = computeDynamicLayerKey(txt, 0);
    const k2 = computeDynamicLayerKey(txt, 1);
    assert.notEqual(k1, k2, 'Dynamic layer cache key should invalidate when new fonts load');

    const shortBounds = measureTextLayerBounds(txt.textData!);
    const longBounds = measureTextLayerBounds({ ...txt.textData!, text: 'Golden hour at sunset over the lake' });
    const multiLineBounds = measureTextLayerBounds({ ...txt.textData!, text: 'Line 1\nLine 2\nLine 3' });
    assert.ok(longBounds.width > shortBounds.width, 'Longer text should expand box width automatically');
    assert.ok(multiLineBounds.height > shortBounds.height * 2, 'Multi-line text should expand box height automatically');

    // Modular After Effects-style effect stack & empty Adjustment Layer
    let efDoc = createBlankDocument({ title: 'FX', width: 800, height: 600, background: 'transparent' });
    const emptyAdj = createAdjustmentLayer();
    assert.equal(emptyAdj.effectStack?.length, 0);
    assert.equal(getEffectiveGpuAdjustments(emptyAdj), null);
    efDoc = insertLayerAboveSelected(efDoc, emptyAdj);
    efDoc = addEffectToLayer(efDoc, emptyAdj.id, 'blur');
    assert.equal(getEffectiveGpuAdjustments(efDoc.layers[0])?.blur, 4);
    efDoc = toggleEffectInStack(efDoc, emptyAdj.id, 'blur');
    assert.equal(getEffectiveGpuAdjustments(efDoc.layers[0]), null, 'Disabled effect should not render on GPU');
    efDoc = removeEffectFromLayer(efDoc, emptyAdj.id, 'blur');
    assert.equal(efDoc.layers[0].effectStack?.length, 0);

    // Wave 2B: Selection engine (Marquee, Lasso, Magic Wand flood-fill, Invert)
    const rectSel = createMarqueeSelection(200, 100, 'rect', { x: 20, y: 10, w: 60, h: 40 }, 'replace', null, 0);
    assert.ok(rectSel && rectSel.data[25 * 200 + 40] === 255 && rectSel.data[5 * 200 + 5] === 0);
    const invSel = invertSelectionMask(rectSel!);
    assert.ok(invSel && invSel.data[25 * 200 + 40] === 0 && invSel.data[5 * 200 + 5] === 255);

    const lassoSel = createLassoSelection(
      100,
      100,
      [{ x: 10, y: 10 }, { x: 90, y: 10 }, { x: 50, y: 90 }],
      'replace',
      null,
      0
    );
    assert.ok(lassoSel && lassoSel.data[30 * 100 + 50] === 255 && lassoSel.data[85 * 100 + 10] === 0);

    // Magic Wand flood-fill on a 20x20 image with a 10x10 bright square inside dark background
    const wandRgba = new Uint8Array(20 * 20 * 4);
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 20; x++) {
        const o = (y * 20 + x) * 4;
        const inside = x >= 5 && x < 15 && y >= 5 && y < 15;
        wandRgba[o] = inside ? 240 : 20;
        wandRgba[o + 1] = inside ? 240 : 20;
        wandRgba[o + 2] = inside ? 240 : 20;
        wandRgba[o + 3] = 255;
      }
    }
    const wandSel = createMagicWandSelection(wandRgba, 20, 20, 20, 20, 10, 10, 25, true, 'replace', null, 0);
    assert.ok(wandSel && wandSel.data[10 * 20 + 10] === 255 && wandSel.data[2 * 20 + 2] === 0);

    // Wave 2C: Cubic Bezier Pen path -> normalized Vector Shape & Selection mask
    const penPts = [
      { x: 100, y: 100, inX: 100, inY: 100, outX: 150, outY: 80 },
      { x: 200, y: 100, inX: 150, inY: 80, outX: 220, outY: 150 },
      { x: 150, y: 200, inX: 180, inY: 200, outX: 120, outY: 200 },
    ];
    const penLayer = buildPenShapeLayer(penPts, true, {
      fillColor: '#ffffff',
      strokeColor: '#000000',
      strokeWidth: 4,
      fillEnabled: true,
    });
    assert.ok(penLayer && penLayer.shapeData?.shapeKind === 'path' && penLayer.shapeData.pathPoints?.length === 3);
    assert.ok(penLayer.transform.width >= 90 && penLayer.transform.height >= 90);
    const penSel = penPathToSelection(300, 300, penPts, 0);
    assert.ok(penSel && penSel.data[140 * 300 + 150] === 255 && penSel.data[20 * 300 + 20] === 0);

    // 300px Blur & Sharpen brush correctness + fast-drag remainder benchmark on checkerboard
    const bw = 600;
    const bh = 600;
    const checker = new Uint8ClampedArray(bw * bh * 4);
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const v = (x + y) % 2 === 0 ? 240 : 20;
        const o = (y * bw + x) * 4;
        checker[o] = v;
        checker[o + 1] = v;
        checker[o + 2] = v;
        checker[o + 3] = 255;
      }
    }
    const blurSess = new PhotoRetouchStrokeSession({
      rgbaData: checker,
      width: bw,
      height: bh,
      mode: 'blur',
      sizePx: 300,
      hardness: 50,
      strength: 90,
      layerTransform: { x: 0, y: 0, width: bw, height: bh, rotation: 0, flipX: false, flipY: false },
    });
    const t0 = performance.now();
    const d1 = blurSess.addPoint(100, 300);
    const d2 = blurSess.addPoint(500, 300); // fast 400px drag
    const d3 = blurSess.addPoint(520, 300); // short follow-up move must NOT get stuck!
    const elapsedMs = performance.now() - t0;
    assert.ok(d1 && d2 && d3, '300px Blur stroke must return valid dirty rects across fast & slow moves');
    const midVal = blurSess.workData[(300 * bw + 300) * 4];
    assert.ok(midVal > 80 && midVal < 180, `Blurred checkerboard pixel should soften toward mid-grey (got ${midVal})`);
    assert.ok(elapsedMs < 150, `300px Blur stroke took ${elapsedMs.toFixed(1)}ms (expected <150ms)`);

    results.push('Solstice Photo curves LUT, GPU matrices, Wave 2A/2B/2C full tool suite & layer ops');
  }

  console.log(`Passed ${results.length} TypeScript unit test suites:`);
  for (const name of results) {
    console.log(`  ✓ ${name}`);
  }
}
