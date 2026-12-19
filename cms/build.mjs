// Netlify build: pull the PUBLISHED content from Sanity and bake it into the pages.
// If Sanity can't be reached, the last saved copy (cms/snapshot.json) is used, so a build never breaks the site.
import {parseHTML} from 'linkedom';
import fs from 'node:fs/promises';
import path from 'node:path';
import {protect} from './protect.mjs';
import {renderHome, renderProject, renderAll, ALL_PATH, paths, hasPage, slugOf, PROJECT_ID, DATASET} from './render.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'dist');
// The public address: set SITE_URL in the host's build settings when the own domain is ready (no code change needed).
const SITE = (process.env.SITE_URL || process.env.URL || 'https://suvit-portfolio.be-creatives008.workers.dev').replace(/\/$/, '');
const QUERY = `{"home": *[_id == "homePage"][0], "settings": *[_id == "siteSettings"][0], "projects": *[_type == "project" && !(_id in path("drafts.**"))]{..., "palette": showcaseImage.asset->metadata.palette, "tagNames": tags[]->title}, "tags": *[_type == "tag" && !(_id in path("drafts.**"))] | order(_createdAt asc){_id, title}}`;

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
const ctx = {...data, site: SITE};
const P = paths(data.settings || {});

// main page
await fs.writeFile(path.join(OUT, 'index.html'), html(renderHome(await page('index.html'), ctx)));
// one page per ready project, at its own address
const ready = (data.projects || []).filter((p) => hasPage(p) && slugOf(p));
for (const p of ready) {
  const dir = path.join(OUT, slugOf(p));
  await fs.mkdir(dir, {recursive: true});
  await fs.writeFile(path.join(dir, 'index.html'), html(renderProject(await page('templates/project.html'), {...ctx, project: p})));
}
// the All projects page
await fs.mkdir(path.join(OUT, ALL_PATH), {recursive: true});
await fs.writeFile(path.join(OUT, ALL_PATH, 'index.html'), html(renderAll(await page('templates/projects.html'), ctx)));
// addresses: the main page's sections, old project addresses forwarded to new ones
// the section addresses are real files (about-me.html ...), so every host serves them at /about-me with no rewrite rule
const mainHtml = await fs.readFile(path.join(OUT, 'index.html'), 'utf8');
for (const name of [P.about, P.showcase, P.connect]) await fs.writeFile(path.join(OUT, `${name}.html`), mainHtml);
const lines = [];
for (const p of ready) {
  for (const old of p.oldSlugs || []) if (old && old !== slugOf(p)) lines.push(`/${old}  /${slugOf(p)}  301`);
}
const tanishq = ready.find((p) => p._id === 'project-tanishq'); if (tanishq) lines.push(`/tanishq.html  /${slugOf(tanishq)}  301`);
await fs.writeFile(path.join(OUT, '_redirects'), lines.join('\n') + '\n');
// for Google: a list of the pages, and a note that crawling is welcome
const today = new Date().toISOString().slice(0, 10);
const pages = [SITE + '/', `${SITE}/${ALL_PATH}/`, ...ready.map((p) => `${SITE}/${slugOf(p)}`)];
await fs.writeFile(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
// normal search engines are welcome; the known AI-training and AI-copying crawlers are asked to stay out
const AI_BOTS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-Web', 'anthropic-ai', 'CCBot', 'Google-Extended', 'PerplexityBot', 'Perplexity-User', 'Bytespider', 'Amazonbot', 'Applebot-Extended', 'cohere-ai', 'Meta-ExternalAgent', 'FacebookBot', 'Diffbot', 'ImagesiftBot', 'Omgilibot', 'Timpibot', 'img2dataset'];
await fs.writeFile(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /preview.html\n\n${AI_BOTS.map(b => `User-agent: ${b}\nDisallow: /\n`).join('\n')}\nSitemap: ${SITE}/sitemap.xml\n`);
// draft preview needs the templates and the renderer in the browser
await fs.mkdir(path.join(OUT, '_tpl'), {recursive: true});
await fs.copyFile(path.join(ROOT, 'templates', 'project.html'), path.join(OUT, '_tpl', 'project.html'));
await fs.copyFile(path.join(ROOT, 'index.html'), path.join(OUT, '_tpl', 'index.html'));
await fs.mkdir(path.join(OUT, 'cms'), {recursive: true});
await fs.copyFile(path.join(ROOT, 'cms', 'render.mjs'), path.join(OUT, 'cms', 'render.mjs'));
await protect(OUT, {projectSlugs: [...ready.map(slugOf), ALL_PATH], sectionNames: [P.about, P.showcase, P.connect]});
console.log(`✓ Built from ${source}: main page + ${ready.length} project page(s): ${ready.map((p) => '/' + slugOf(p)).join(', ')}`);
