// Turns a presentation PDF into the pieces of a project page: the name, the text cards, the pictures, the slides and the main colour.
// It runs as its own small program (node cms/pdf.mjs file.pdf outFolder), so a broken PDF can never stop the website from building.
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export async function readPdf(url, out) {       // called by the build
  await fs.mkdir(out, {recursive: true});
  const file = path.join(out, 'in.pdf');
  const r = await fetch(url, {signal: AbortSignal.timeout(90000)});
  if (!r.ok) throw new Error('the PDF could not be opened: ' + r.status);
  await fs.writeFile(file, Buffer.from(await r.arrayBuffer()));
  try {
    await new Promise((ok, no) => execFile(process.execPath, [fileURLToPath(import.meta.url), file, out], {timeout: 240000, maxBuffer: 1e7}, (e, so, se) => (e ? no(new Error(String(se || e.message).trim().split('\n').slice(-3).join(' ').slice(0, 300))) : ok())));
    return JSON.parse(await fs.readFile(path.join(out, 'info.json'), 'utf8'));
  } finally { await fs.rm(file, {force: true}); await fs.rm(path.join(out, 'info.json'), {force: true}); }
}

const clean = (s) => s.replace(/\s+/g, ' ').replace(/^[•·▪●◦–-]\s*/, '').trim();
const sentence = (s, n) => { if (s.length <= n) return s; const c = s.slice(0, n), e = Math.max(c.lastIndexOf('. '), c.lastIndexOf('! '), c.lastIndexOf('? ')); return e > n * .45 ? c.slice(0, e + 1) : c.slice(0, c.lastIndexOf(' ')).replace(/[,;:.\s–-]+$/, '') + '…'; };

async function main(file, out) {
  const sharp = (await import('sharp')).default;
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const {PDFiumLibrary} = await import('@hyzyla/pdfium');
  const bytes = await fs.readFile(file);
  const lib = await PDFiumLibrary.init(), pages = await lib.loadDocument(bytes), doc = await pdfjs.getDocument({data: new Uint8Array(bytes), verbosity: 0, isEvalSupported: false}).promise;
  const lines = [], shots = [], slides = []; let n = 0;
  for (const pg of pages.pages()) {
    if (++n > 30) break;
    const {originalWidth: W, originalHeight: H} = pg.getOriginalSize(), scale = Math.min(2000 / W, Math.sqrt(5e7 / (W * H)));
    const pic = await pg.render({scale, render: async (o) => Buffer.from(o.data)}), bw = pic.width, bh = pic.height, k = bw / W;
    const page = await doc.getPage(n), [ox, oy] = page.view;
    const crop = (x, y, w, h) => { x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y)); return sharp(pic.data, {raw: {width: bw, height: bh, channels: 4}, limitInputPixels: false}).extract({left: x, top: y, width: Math.min(bw - x, Math.round(w)), height: Math.min(bh - y, Math.round(h))}); };
    // text, line by line: size, place, words
    const items = (await page.getTextContent()).items.filter((i) => i.str.trim() && Math.abs(i.transform[1]) < .2 * Math.abs(i.transform[0] || 1)).map((i) => { const s = Math.hypot(i.transform[2], i.transform[3]); return {s, x: i.transform[4] - ox, y: H - (i.transform[5] - oy), w: i.width, t: i.str}; }).sort((a, b) => a.y - b.y || a.x - b.x);
    const rows = [];
    for (const i of items) { const r = rows.find((q) => Math.abs(q.y - i.y) < i.s * .35 && Math.abs(q.s - i.s) < 1.5 && i.x - (q.x + q.w) < i.s * 1.6 && q.x - (i.x + i.w) < i.s * 1.6);
      if (r) { const gap = i.x - (r.x + r.w); r.t = i.x < r.x ? i.t + ' ' + r.t : r.t + (gap > i.s * .12 ? ' ' : '') + i.t; const x1 = Math.max(r.x + r.w, i.x + i.w); r.x = Math.min(r.x, i.x); r.w = x1 - r.x; } else rows.push({...i, p: n}); }
    lines.push(...rows);
    // pictures: where each one sits on the page (then cut out of the finished page, so masks and effects are right)
    const ops = await page.getOperatorList(), O = pdfjs.OPS, mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
    let m = [1, 0, 0, 1, 0, 0], clip = [-1e9, -1e9, 1e9, 1e9], want = false; const st = [], box = [];
    const keep = () => st.push([m, clip]), back = () => { const q = st.pop(); if (q) [m, clip] = q; };      // each picture is cut along the shape it sits in
    const within = (q) => { const X = [0, 2].flatMap((i) => [1, 3].map((j) => m[0] * q[i] + m[2] * q[j] + m[4])), Y = [0, 2].flatMap((i) => [1, 3].map((j) => m[1] * q[i] + m[3] * q[j] + m[5])); clip = [Math.max(clip[0], Math.min(...X)), Math.max(clip[1], Math.min(...Y)), Math.min(clip[2], Math.max(...X)), Math.min(clip[3], Math.max(...Y))]; };
    ops.fnArray.forEach((f, i) => { const a = ops.argsArray[i];
      if (f === O.save) keep(); else if (f === O.restore) back(); else if (f === O.transform) m = mul(m, a);
      else if (f === O.clip || f === O.eoClip) want = true; else if (f === O.constructPath) { const q = a[2]; if (want && q && q.length === 4 && Number.isFinite(q[0])) within(q); want = false; }
      else if (f === O.paintFormXObjectBegin) { keep(); if (a[0]) m = mul(m, a[0]); if (a[1]) within(a[1]); } else if (f === O.paintFormXObjectEnd) back();
      else if (f === O.paintImageXObject || f === O.paintInlineImageXObject) { const X = [m[4], m[4] + m[0], m[4] + m[2], m[4] + m[0] + m[2]], Y = [m[5], m[5] + m[1], m[5] + m[3], m[5] + m[1] + m[3]]; const x = Math.max(0, Math.max(clip[0], Math.min(...X)) - ox), y = Math.max(0, H - (Math.min(clip[3], Math.max(...Y)) - oy)), x1 = Math.min(W, Math.min(clip[2], Math.max(...X)) - ox), y1 = Math.min(H, H - (Math.max(clip[1], Math.min(...Y)) - oy)); if (x1 > x && y1 > y) box.push({x, y, w: x1 - x, h: y1 - y}); } });
    const A = (b) => b.w * b.h, inter = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const good = box.filter((b) => b.w > W * .16 && b.h > W * .14 && b.w < W * .86 && b.w / b.h > .45 && b.w / b.h < 2.6).sort((a, b) => A(b) - A(a)), kept = [];
    for (const b of good) if (!kept.some((q) => inter(q, b) > .3 * A(b))) kept.push(b);
    for (const b of kept.slice(0, 12)) { const buf = await crop(b.x * k, b.y * k, b.w * k, b.h * k).removeAlpha().png().toBuffer(); const {channels, entropy} = await sharp(buf).stats(); if (entropy < 3.2 || Math.max(...channels.map((c) => c.stdev)) < 14) continue;      // flat colour areas are not pictures
      const words = rows.filter((r) => r.x + r.w / 2 > b.x && r.x + r.w / 2 < b.x + b.w && r.y > b.y && r.y < b.y + b.h).reduce((s, r) => s + r.t.length, 0); shots.push({buf, w: Math.round(b.w * k), h: Math.round(b.h * k), p: n, y: b.y, a: A(b) / (W * W), words}); }
    // slides: a normal page is one slide; one very long page is cut where the page is calm
    const cuts = [0];
    if (H > W * 1.7) {
      const {data, info} = await sharp(pic.data, {raw: {width: bw, height: bh, channels: 4}, limitInputPixels: false}).removeAlpha().greyscale().resize({width: 240, height: Math.round(bh * 240 / bw), fit: 'fill'}).raw().toBuffer({resolveWithObject: true});
      const e = Array.from({length: info.height}, (_, y) => { let s = 0; for (let x = 1; x < 240; x++) s += Math.min(40, Math.abs(data[y * 240 + x] - data[y * 240 + x - 1])); return s; }), R = 240 / W;
      for (const r of rows) for (let y = Math.max(0, Math.floor((r.y - r.s) * R)); y <= Math.min(e.length - 1, (r.y + r.s * .35) * R); y++) e[y] += 5000;
      let y0 = 0; while (info.height - y0 > 240 * .95) { let best = y0 + 135, v = 1e9; for (let y = y0 + 110; y < Math.min(info.height - 60, y0 + 270); y++) { const near = (e[y - 2] + e[y - 1] + e[y] + e[y + 1] + e[y + 2]) / 5 + Math.abs(y - y0 - 135) * 1.2; if (near < v) { v = near; best = y; } } cuts.push(best / 240 * bw); y0 = best; if (cuts.length > 24) break; }
    }
    cuts.push(bh);
    for (let i = 0; i < cuts.length - 1; i++) { const said = rows.filter((r) => r.y * k > cuts[i] && r.y * k < cuts[i + 1]).map((r) => r.t).join(' '); if (/thank\s*(you|s)/i.test(said) && said.length < 160 && (i || n > 1)) continue;      // the goodbye slide is not needed, the site has its own ending
      const buf = await crop(0, cuts[i], bw, cuts[i + 1] - cuts[i]).removeAlpha().png().toBuffer(), {width: w, height: h} = await sharp(buf).metadata(), {channels} = await sharp(buf).stats(); if (Math.max(...channels.map((c) => c.stdev)) < 3) continue; slides.push({buf, w, h}); }
    pg.destroy?.();
  }
  // the text: the most used size is the body text, clearly bigger lines are headings
  const size = {}; lines.forEach((l) => { const s = Math.round(l.s); size[s] = (size[s] || 0) + l.t.length; });
  const body = +(Object.entries(size).sort((a, b) => b[1] - a[1])[0] || [12])[0];
  const letters = (t) => (t.match(/\p{L}/gu) || []).length, heads = lines.filter((l) => l.s > body * 1.18 && letters(l.t) > 2 && l.t.length < 42), text = lines.filter((l) => l.s <= body * 1.18 && l.s > body * .55);
  const groups = heads.map((h) => ({h, t: []})), loose = [];
  for (const l of text) { let best = null, v = 1e9; for (const g of groups) { const h = g.h; if (h.p !== l.p || h.y > l.y) continue; const dy = l.y - h.y, dx = Math.max(0, h.x - (l.x + l.w), l.x - (h.x + Math.max(h.w, body * 14))); if (dy + dx * 2 < v && dy < body * 26) { v = dy + dx * 2; best = g; } } (best ? best.t : loose).push(l); }
  const join = (t) => { let s = ''; for (const l of t.sort((a, b) => a.y - b.y || a.x - b.x)) { const b = /^\s*[•▪●◦]/.test(l.t), c = clean(l.t); if (!c) continue; if (b && s && !/[.!?:]$/.test(s)) s += '.'; s += (s ? ' ' : '') + c; } return s.replace(/\s+([.,!?])/g, '$1'); };
  const all = groups.map((g) => ({title: clean(g.h.t).replace(/[:.]$/, ''), text: join(g.t), s: g.h.s})).filter((c) => c.text.length > 45 && !/thank\s*you/i.test(c.title));
  const lead = all.find((c) => c.text.length > 80) || all[0], rest = all.filter((c) => c !== lead);
  const top = heads.filter((h) => h.p === 1 && h.y < 2.2 * Math.max(...lines.map((l) => l.x + l.w), 1)).sort((a, b) => b.s - a.s)[0];
  const info = {title: top ? clean(top.t) : '', lead: lead ? sentence(lead.text, 200) : '', cards: (rest.length > 1 ? rest : all).slice(0, 5).map((c) => ({title: c.title.slice(0, 34), text: sentence(c.text, 220)})), slides: [], shots: []};
  // files
  const save = async (buf, name, w, round) => { let s = sharp(buf).resize({width: w, withoutEnlargement: true}); const o = await s.png().toBuffer({resolveWithObject: true}), W = o.info.width, H = o.info.height; s = sharp(o.data);
    if (round) s = s.ensureAlpha().composite([{input: Buffer.from(`<svg width="${W}" height="${H}"><rect width="${W}" height="${H}" rx="${Math.round(Math.min(W, H) * .06)}"/></svg>`), blend: 'dest-in'}]);
    await s.webp({quality: 84}).toFile(path.join(out, name)); return {file: name, w: W, h: H}; };
  for (let i = 0; i < slides.length; i++) info.slides.push({...await save(slides[i].buf, `slide-${i + 1}.webp`, 1000), full: (await save(slides[i].buf, `slide-${i + 1}-full.webp`, 2000)).file});
  shots.sort((a, b) => (a.words > 60) - (b.words > 60) || b.a - a.a); const pick = shots.slice(0, 7);
  for (let i = 0; i < pick.length; i++) info.shots.push(await save(pick[i].buf, `picture-${i + 1}.webp`, 1400));
  const first = pick[0] || slides[0], second = pick[1] || slides[1] || first;
  if (first) { info.hero = await save(first.buf, 'hero.webp', 1600, true); { const f = path.join(out, 'hero.webp'), e = Math.round(info.hero.w * .05), b = await sharp(await fs.readFile(f)).extend({top: e, bottom: e, left: e, right: e, background: {r: 0, g: 0, b: 0, alpha: 0}}).webp({quality: 86}).toBuffer(); await fs.writeFile(f, b); info.hero.w += e * 2; info.hero.h += e * 2; } info.story = await save(second.buf, 'story.webp', 1200, true); info.thumb = await save(await sharp(first.buf).resize({width: 900, height: 1125, fit: 'cover'}).toBuffer(), 'thumb.webp', 900); }
  // the main colour: the hue most of the strong colours share
  const {data} = await sharp((slides[0] || first).buf).resize(80, 80, {fit: 'fill'}).removeAlpha().raw().toBuffer({resolveWithObject: true}), extra = first ? await sharp(first.buf).resize(80, 80, {fit: 'fill'}).removeAlpha().raw().toBuffer() : Buffer.alloc(0), bin = Array.from({length: 24}, () => [0, 0, 0, 0]);
  for (const d of [data, extra]) for (let i = 0; i < d.length; i += 3) { const [r, g, b] = [d[i], d[i + 1], d[i + 2]], M = Math.max(r, g, b), c = M - Math.min(r, g, b); if (c < 34) continue; let h = M === r ? ((g - b) / c + 6) % 6 : M === g ? (b - r) / c + 2 : (r - g) / c + 4; const q = bin[Math.floor(h * 4) % 24], w = c / 255; q[0] += w; q[1] += r * w; q[2] += g * w; q[3] += b * w; }
  const [w, r, g, b] = bin.sort((a, b) => b[0] - a[0])[0]; if (w > 8) info.color = '#' + [r, g, b].map((v) => Math.round(v / w).toString(16).padStart(2, '0')).join('');
  await fs.writeFile(path.join(out, 'info.json'), JSON.stringify(info));
  process.exit(0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv[2], process.argv[3]).catch((e) => { console.error(e && e.stack || e); process.exit(1); });
