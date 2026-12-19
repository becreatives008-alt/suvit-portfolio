// Protection steps that run after the pages are built (cms/build.mjs calls protect()).
// Every step is optional: if one fails, the site is still built, just without that step.
//  1. web-size images: no picture is sent bigger than 1600px wide
//  2. download watermark: each project picture gets a "© Suvit Dashora" copy in /wm/.
//     Visitors only ever see the clean picture; "Save image" / "Download image" hands over the watermarked copy.
//  3. scrambled code: the page scripts are compressed and renamed so they are hard to read or reuse
//  4. security headers (the _headers file): no framing by other sites, no content sniffing, etc.
import fs from 'node:fs/promises';
import path from 'node:path';

const MAX_W = 1600;
const IMG_RE = /https:\/\/cdn\.sanity\.io\/images\/[a-z0-9]+\/[a-z0-9_-]+\/([a-f0-9]+)-(\d+)x(\d+)\.(png|jpe?g|webp)(\?[^"'\s)<>]*)?/g;

async function htmlFiles(dir, skip = []) {
  const out = [];
  for (const e of await fs.readdir(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!skip.includes(e.name)) out.push(...await htmlFiles(p, skip)); }
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

// 1. cap the width asked from Sanity's image service
function capSizes(html) {
  return html.replace(IMG_RE, (u) => u.replace(/([?&])w=(\d+)(&h=(\d+))?/, (m, sep, w, hp, h) => {
    w = +w; if (w <= MAX_W) return m;
    const k = MAX_W / w;
    return `${sep}w=${MAX_W}` + (h ? `&h=${Math.round(+h * k)}` : '');
  }));
}

// 2. watermarked copies
function markSvg(w, h) {
  const fs_ = Math.round(Math.max(w, h) / 22), step = fs_ * 7, rows = [];
  for (let y = -h; y < h * 2; y += fs_ * 4.2) for (let x = -w; x < w * 2; x += step)
    rows.push(`<text x="${x}" y="${y}">© Suvit Dashora</text>`);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <g transform="rotate(-28 ${w / 2} ${h / 2})" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${fs_}" fill="#fff" fill-opacity=".38" stroke="#000" stroke-opacity=".18" stroke-width="${Math.max(1, fs_ / 40)}">${rows.join('')}</g>
  <rect x="0" y="${h - fs_ * 1.9}" width="${w}" height="${fs_ * 1.9}" fill="#000" fill-opacity=".55"/>
  <text x="${w / 2}" y="${h - fs_ * .62}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${Math.round(Math.min(fs_ * .78, w / 22))}" fill="#fff">© Suvit Dashora · not for reuse</text>
</svg>`);
}

async function watermarks(OUT, files) {
  let sharp;
  try { sharp = (await import('sharp')).default; } catch { console.warn('⚠ sharp not installed: no download watermarks this build'); return {}; }
  const ids = new Map();
  for (const f of files) for (const m of (await fs.readFile(f, 'utf8')).matchAll(IMG_RE)) {
    const [url, id, w, h] = m;
    if (Math.min(+w, +h) >= 800 && !ids.has(id)) ids.set(id, url.split('?')[0]);
  }
  await fs.mkdir(path.join(OUT, 'wm'), {recursive: true});
  const map = {};
  await Promise.all([...ids].map(async ([id, base]) => {
    try {
      const r = await fetch(`${base}?w=1200&fm=jpg&q=78`, {signal: AbortSignal.timeout(30000)});
      if (!r.ok) throw new Error(r.status);
      const img = sharp(Buffer.from(await r.arrayBuffer())).flatten({background: '#ffffff'});
      const {width, height} = await img.metadata();
      await img.composite([{input: markSvg(width, height), top: 0, left: 0}]).jpeg({quality: 74}).toFile(path.join(OUT, 'wm', id + '.jpg'));
      map[id] = '/wm/' + id + '.jpg';
    } catch (e) { console.warn('⚠ watermark skipped for', id, e.message); }
  }));
  return map;
}

// 3. scramble inline scripts
async function scramble(html, minify) {
  const parts = [];
  let last = 0;
  for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1] || '', code = m[2];
    parts.push(html.slice(last, m.index));
    last = m.index + m[0].length;
    if (/\bsrc=|application\/(ld\+)?json|importmap/i.test(attrs) || !code.trim()) { parts.push(m[0]); continue; }
    const module = /type=["']?module/i.test(attrs);
    try {
      const r = await minify(code, {module, compress: {passes: 2}, mangle: true, format: {comments: false}});
      parts.push(`<script${attrs}>${r.code.replace(/<\/script/gi, '<\\/script')}</script>`);
    } catch (e) { console.warn('⚠ script left as is:', e.message.slice(0, 80)); parts.push(m[0]); }
  }
  parts.push(html.slice(last));
  return parts.join('')
    .replace(/<!--(?!\[if)[\s\S]*?-->/g, '')                                   // html notes
    .replace(/<style([^>]*)>([\s\S]*?)<\/style>/gi, (m, a, css) => `<style${a}>${css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s+/g, '\n')}</style>`);
}

export async function protect(OUT, {projectSlugs = [], sectionNames = []} = {}) {
  const pages = await htmlFiles(OUT, ['_tpl', 'wm']);
  // 1
  for (const f of pages) await fs.writeFile(f, capSizes(await fs.readFile(f, 'utf8')));
  // 2
  let map = {};
  try { map = await watermarks(OUT, pages); } catch (e) { console.warn('⚠ watermarks failed:', e.message); }
  const inject = `<script>window.__WM=${JSON.stringify(map)}</script>`;
  for (const f of pages) {
    let s = await fs.readFile(f, 'utf8');
    if (s.includes('id="sd-guard"')) s = s.replace('<script id="sd-guard">', inject + '<script id="sd-guard">');
    await fs.writeFile(f, s);
  }
  // 3 (also the copies kept for the live preview)
  let minify = null;
  try { ({minify} = await import('terser')); } catch { console.warn('⚠ terser not installed: code left readable this build'); }
  if (minify) {
    for (const f of await htmlFiles(OUT, ['wm'])) await fs.writeFile(f, await scramble(await fs.readFile(f, 'utf8'), minify));
    for (const f of [path.join(OUT, 'cms', 'render.mjs')]) {
      try { const r = await minify(await fs.readFile(f, 'utf8'), {module: true, compress: true, mangle: true}); await fs.writeFile(f, r.code); } catch (e) { console.warn('⚠', f, e.message); }
    }
  }
  // 4
  const strict = ['/', '/index.html', ...sectionNames.flatMap((n) => [`/${n}`, `/${n}.html`]), ...projectSlugs.flatMap((s) => [`/${s}`, `/${s}/`])];
  const headers = [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    '  Strict-Transport-Security: max-age=31536000',
    '  X-Robots-Tag: noai, noimageai',
    '',
    // the real pages may not be shown inside another site's frame (the Studio preview page stays framable)
    ...strict.flatMap((p) => [p, '  X-Frame-Options: DENY', "  Content-Security-Policy: frame-ancestors 'none'", '']),
    '/wm/*',
    '  X-Robots-Tag: noindex, noimageindex',
    '',
  ].join('\n');
  await fs.writeFile(path.join(OUT, '_headers'), headers);
  console.log(`✓ Protected: ${Object.keys(map).length} watermarked download copies, scripts ${minify ? 'scrambled' : 'not scrambled'}, headers written`);
}
