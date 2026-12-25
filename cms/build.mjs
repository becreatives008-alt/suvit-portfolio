// Netlify build: pull the PUBLISHED content from Sanity and bake it into the pages.
// If Sanity can't be reached, the last saved copy (cms/snapshot.json) is used, so a build never breaks the site.
import {parseHTML} from 'linkedom';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import {protect} from './protect.mjs';
import {img, fillFromPdf, isChallenge, renderHome, renderProject, renderCalm, renderAll, ALL_PATH, EXTRA, paths, hasPage, slugOf, PROJECT_ID, DATASET} from './render.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'dist');
// The public address: set SITE_URL in the host's build settings when the own domain is ready (no code change needed).
const SITE = (process.env.SITE_URL || process.env.URL || 'https://suvit-portfolio.be-creatives008.workers.dev').replace(/\/$/, '');
const QUERY = `{"home": *[_id == "homePage"][0], "settings": *[_id == "siteSettings"][0], "projects": *[_type == "project" && !(_id in path("drafts.**"))]{..., "palette": showcaseImage.asset->metadata.palette, "heroPalette": heroImage.asset->metadata.palette, "pdfUrl": pdf.asset->url, "tagNames": tags[]->title}, "tags": *[_type == "tag" && !(_id in path("drafts.**"))] | order(_createdAt asc){_id, title}}`;

async function fetchContent() {
  const url = `https://${PROJECT_ID}.api.sanity.io/v2024-01-01/data/query/${DATASET}?query=${encodeURIComponent(QUERY)}&perspective=published`;
  const r = await fetch(url, {signal: AbortSignal.timeout(20000)});
  if (!r.ok) throw new Error('Sanity answered ' + r.status);
  const {result} = await r.json();
  if (!result || !result.home) throw new Error('No content in Sanity yet');
  return result;
}

const SKIP = new Set(['dist', 'node_modules', 'studio', 'README.md', '.git', '.netlify', 'templates', 'cms', 'tanishq.html', 'package.json', 'wrangler.jsonc', 'package-lock.json', 'netlify.toml']);
async function copyStatic(from, to) {
  await fs.mkdir(to, {recursive: true});
  for (const e of await fs.readdir(from, {withFileTypes: true})) {
    if (from === ROOT && (SKIP.has(e.name) || e.name.startsWith('.'))) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) await copyStatic(a, b); else await fs.copyFile(a, b);
  }
}
const page = async (file) => parseHTML(await fs.readFile(path.join(ROOT, file), 'utf8')).document;
const html = (doc) => '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;

let data, source = 'Sanity';
try { data = await fetchContent(); await fs.writeFile(path.join(ROOT, 'cms', 'snapshot.json'), JSON.stringify(data, null, 1)); }
catch (e) { console.warn('⚠ Using the saved copy:', e.message); data = JSON.parse(await fs.readFile(path.join(ROOT, 'cms', 'snapshot.json'), 'utf8')); source = 'saved copy'; }

await fs.rm(OUT, {recursive: true, force: true});
await copyStatic(ROOT, OUT);
// Design Challenges that come as a PDF: the PDF is read here and fills the page
data.projects = (await Promise.all((data.projects || []).map(async (p) => {
  if (!p.pdfUrl || !isChallenge(p)) return p;
  try { const key = p._id.replace(/[^a-z0-9-]/gi, ''); const {readPdf} = await import('./pdf.mjs'); return fillFromPdf(p, await readPdf(p.pdfUrl, path.join(OUT, 'assets', 'pdf', key)), `/assets/pdf/${key}/`); }
  catch (e) { console.warn('⚠ this PDF could not be turned into a page:', p.showcaseTitle || p._id, e.message); return hasPage(p) || p.showcaseImage?.asset ? p : null; }      // nothing to show yet: left out, so no empty tile appears
}))).filter(Boolean);
const ctx = {...data, site: SITE};
const P = paths(data.settings || {});

// main page
await fs.writeFile(path.join(OUT, 'index.html'), html(renderHome(await page('index.html'), ctx)));
// one page per ready project, at its own address
const ready = (data.projects || []).filter((p) => hasPage(p) && slugOf(p));
// story pictures often have a lot of empty space around the pack: find where the pack really is, so it can be shown large
await Promise.all(ready.map(async (p) => {
  try {
    const t = img(p.storyImage, {w: 600}); if (!t || t.url[0] === '/') return;
    const {data, info} = await sharp(Buffer.from(await (await fetch(t.url.replace('auto=format', 'fm=png'))).arrayBuffer())).ensureAlpha().raw().toBuffer({resolveWithObject: true});
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return; const k = t.w / info.width, l = Math.max(0, Math.floor((x0 - 2) * k)), u = Math.max(0, Math.floor((y0 - 2) * k));
    p.storyRect = [l, u, Math.min(t.w - l, Math.ceil((x1 - x0 + 5) * k)), Math.min(t.h - u, Math.ceil((y1 - y0 + 3) * k))];
  } catch (e) { console.warn('story picture not trimmed:', p.heroHeading, e.message); }
}));
// The opening animation has to read the pixels of the pack picture, and browsers only allow that for pictures that live on this site.
// So each pack picture is copied here; the colours of the final renders (for the glow behind them) are worked out here too.
const PACKS = path.join(OUT, 'assets', 'pack');
await fs.mkdir(PACKS, {recursive: true});
const grab = async (url) => { for (let i = 0; ; i++) { try { const r = await fetch(url, {signal: AbortSignal.timeout(30000)}); if (!r.ok) throw new Error('answered ' + r.status); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (i > 1) throw e; } } };
async function ownPictures(doc) {
  const hero = doc.querySelector('.ph-box img'), src = hero && hero.getAttribute('src'), id = (/\/production\/([0-9a-f]{40})-/.exec(src || '') || [])[1];
  if (id) try { await fs.writeFile(path.join(PACKS, id + '.webp'), await grab(src.replace('auto=format', 'fm=webp'))); hero.setAttribute('src', `/assets/pack/${id}.webp`); hero.removeAttribute('srcset'); }
    catch (e) { console.warn('⚠ pack picture not copied, this page opens without its animation:', src, e.message); }
  await Promise.all([...doc.querySelectorAll('.dk-c img')].map(async (el) => { const u = el.getAttribute('src') || ''; if (!u.startsWith('https://cdn.sanity.io/')) return;
    try { const {channels} = await sharp(await grab(u.replace('auto=format', 'fm=jpg').replace(/w=\d+&h=\d+/, 'w=120&h=171'))).stats(); el.setAttribute('data-tint', channels.slice(0, 3).map((c) => Math.round(c.mean)).join(',')); } catch {} }));
  return doc;
}
for (const p of ready) {
  const dir = path.join(OUT, slugOf(p));
  await fs.mkdir(dir, {recursive: true});
  await fs.writeFile(path.join(dir, 'index.html'), html(await ownPictures(renderProject(await page('templates/project.html'), {...ctx, project: p}))));
}
// Calm Within: made from the same template
await fs.mkdir(path.join(OUT, 'calm-within'), {recursive: true});
await fs.writeFile(path.join(OUT, 'calm-within', 'index.html'), html(renderCalm(await page('templates/project.html'), ctx)));
// the All projects page
await fs.mkdir(path.join(OUT, ALL_PATH), {recursive: true});
await fs.writeFile(path.join(OUT, ALL_PATH, 'index.html'), html(renderAll(await page('templates/projects.html'), ctx)));
// addresses: the main page's sections, old project addresses forwarded to new ones
// the section addresses are real files (about-me.html ...), so every host serves them at /about-me with no rewrite rule
const mainHtml = await fs.readFile(path.join(OUT, 'index.html'), 'utf8');
for (const name of [P.about, P.showcase, P.connect]) await fs.writeFile(path.join(OUT, `${name}.html`), mainHtml);
const lines = [];
for (const p of ready) {
  for (const old of p.oldSlugs || []) if (old && old !== slugOf(p)) lines.push(`/${old}  /${slugOf(p)}/  301`);
}
const tanishq = ready.find((p) => p._id === 'project-tanishq'); if (tanishq) lines.push(`/tanishq.html  /${slugOf(tanishq)}/  301`);
await fs.writeFile(path.join(OUT, '_redirects'), lines.join('\n') + '\n');
// for Google: a list of the pages, and a note that crawling is welcome
const today = new Date().toISOString().slice(0, 10);
const pages = [SITE + '/', `${SITE}/${ALL_PATH}/`, ...ready.map((p) => `${SITE}/${slugOf(p)}/`), ...EXTRA.map((e) => `${SITE}/${e.slug}/`)];
const PICS = {}; for (const p of ready) PICS[`${SITE}/${slugOf(p)}/`] = [p.heroImage, p.render1, p.render2, p.render3].map((x) => img(x, {w: 1600})?.url).filter(Boolean).map((x) => x.replace(/&/g, '&amp;'));
await fs.writeFile(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${pages.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod>${(PICS[u] || []).map((x) => `<image:image><image:loc>${x}</image:loc></image:image>`).join('')}</url>`).join('\n')}\n</urlset>\n`);
// normal search engines are welcome; the known AI-training and AI-copying crawlers are asked to stay out
const AI_BOTS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-Web', 'anthropic-ai', 'CCBot', 'Google-Extended', 'PerplexityBot', 'Perplexity-User', 'Bytespider', 'Amazonbot', 'Applebot-Extended', 'cohere-ai', 'Meta-ExternalAgent', 'FacebookBot', 'Diffbot', 'ImagesiftBot', 'Omgilibot', 'Timpibot', 'img2dataset'];
await fs.writeFile(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /preview.html\nDisallow: /_tpl/\nDisallow: /cms/\n\n${AI_BOTS.map(b => `User-agent: ${b}\nDisallow: /\n`).join('\n')}\nSitemap: ${SITE}/sitemap.xml\n`);
// draft preview needs the templates and the renderer in the browser
await fs.mkdir(path.join(OUT, '_tpl'), {recursive: true});
await fs.copyFile(path.join(ROOT, 'templates', 'project.html'), path.join(OUT, '_tpl', 'project.html'));
await fs.copyFile(path.join(ROOT, 'index.html'), path.join(OUT, '_tpl', 'index.html'));
await fs.mkdir(path.join(OUT, 'cms'), {recursive: true});
await fs.copyFile(path.join(ROOT, 'cms', 'render.mjs'), path.join(OUT, 'cms', 'render.mjs'));
await protect(OUT, {projectSlugs: [...ready.map(slugOf), ALL_PATH, ...EXTRA.map((e) => e.slug)], sectionNames: [P.about, P.showcase, P.connect]});
console.log(`✓ Built from ${source}: main page + ${ready.length} project page(s): ${ready.map((p) => '/' + slugOf(p)).join(', ')}`);
