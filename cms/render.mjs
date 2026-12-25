// Fills the page templates with content from Sanity.
// Used by the Netlify build (cms/build.mjs, published content) and by /preview.html (drafts, in the browser),
// so a draft preview looks exactly like the live page will.
export const PROJECT_ID = '6g3io49l', DATASET = 'production';

// ---------- images: Sanity CDN, cropped to the slot's shape around the focus point you set ----------
export function img(image, {w, h, fit = 'crop', q = 82} = {}) {
  if (image?.local) return {url: image.local, full: image.full, w: image.w, h: image.h, alt: image.alt || ''};      // a picture taken out of a PDF by the build
  const ref = image && image.asset && image.asset._ref;
  if (!ref) return null;
  const [, id, dims, ext] = ref.split('-');
  const [ow, oh] = dims.split('x').map(Number);
  let u = `https://cdn.sanity.io/images/${PROJECT_ID}/${DATASET}/${id}-${dims}.${ext}?auto=format&q=${q}`;
  if (w) u += `&w=${Math.min(w, ow)}`;
  if (w && h) {
    u += `&h=${Math.round(Math.min(w, ow) * h / w)}&fit=${fit}`;
    if (fit === 'crop') {
      const hs = image.hotspot;
      u += hs ? `&crop=focalpoint&fp-x=${hs.x.toFixed(3)}&fp-y=${hs.y.toFixed(3)}` : '&crop=center';
    }
  }
  return {url: u, w: ow, h: oh, alt: image.alt || ''};
}

// ---------- text helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export function highlight(text, phrases = []) {
  let out = esc(text);
  [...(phrases || [])].filter(Boolean).sort((a, b) => b.length - a.length).forEach((p) => {
    const e = esc(p); const i = out.indexOf(e);
    if (i >= 0 && !out.slice(0, i).endsWith('class="hl">')) out = out.slice(0, i) + `<span class="hl">${e}</span>` + out.slice(i + e.length);
  });
  return out;
}
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).map((w) => `<i>${esc(w)}</i>`).join(' ');
const rgb = (hex, fb) => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || ''); return m ? m.slice(1).map((x) => parseInt(x, 16)).join(',') : fb; };
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n - 1); return c.slice(0, c.lastIndexOf(' ') > 40 ? c.lastIndexOf(' ') : c.length).replace(/[,;:.\s]+$/, '') + '…'; };
const set = (el, html) => { if (el && html != null) el.innerHTML = html; };
const txt = (el, t) => { if (el && t != null && t !== '') el.textContent = t; };

export const paths = (settings = {}) => ({
  about: settings.aboutPath?.current || 'about-me',
  showcase: settings.showcasePath?.current || 'showcase',
  connect: settings.connectPath?.current || 'lets-connect',
});
// a project has a page once its Hero section heading is filled in; its address is made from that heading unless you set one
export const slugify = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
export const hasPage = (p) => !!(p && (p.heroHeading || p.hero?.bigWord));
export const slugOf = (p) => (p ? p.slug?.current || slugify(p.heroHeading || [p.hero?.bigWord, p.hero?.title].filter(Boolean).join(' ')) : '');
export const projectUrl = (p) => (hasPage(p) && slugOf(p) ? '/' + slugOf(p) + '/' : null);
// folder colours: set by me, else taken from the project's image (Sanity reads its colours when it is uploaded)
const pal = (p, which) => p.palette?.[which]?.background;
export const folderColors = (p) => ({light: p.colorLight || pal(p, 'lightVibrant') || pal(p, 'vibrant') || '#d6a680', dark: p.colorDark || pal(p, 'darkVibrant') || pal(p, 'darkMuted') || '#6e4329'});
const shortName = (p) => { if (p.folderName) return p.folderName; let out = ''; for (const w of String(p.showcaseTitle || '').split(/\s+/)) { if ((out + ' ' + w).trim().length > 14) break; out = (out + ' ' + w).trim(); } return out || String(p.showcaseTitle || '').slice(0, 14); };

function meta(doc, {title, description, image, url}) {
  const head = doc.head;
  if (title) { let t = doc.querySelector('title'); if (!t) { t = doc.createElement('title'); head.appendChild(t); } t.textContent = title; }
  const put = (attr, key, val) => {
    if (!val) return;
    let m = doc.querySelector(`meta[${attr}="${key}"]`);
    if (!m) { m = doc.createElement('meta'); m.setAttribute(attr, key); head.appendChild(m); }
    m.setAttribute('content', val);
  };
  put('name', 'description', description);
  put('property', 'og:type', 'website'); put('property', 'og:title', title); put('property', 'og:description', description);
  put('property', 'og:image', image); put('property', 'og:url', url);
  put('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
  put('name', 'twitter:title', title); put('name', 'twitter:description', description); put('name', 'twitter:image', image);
  if (url) { let l = doc.querySelector('link[rel="canonical"]'); if (!l) { l = doc.createElement('link'); l.setAttribute('rel', 'canonical'); head.appendChild(l); } l.setAttribute('href', url); }
}

function footer(doc, home = {}, settings = {}) {
  txt(doc.querySelector('.fs2-kick'), home.footerKicker);
  if (home.footerTitle1 || home.footerTitle2) set(doc.querySelector('.fs2-title'), `${esc(home.footerTitle1 || '')}<br><em>${esc(home.footerTitle2 || '')}</em>`);
  txt(doc.querySelector('.fs2-sub'), home.footerSub);
  const links = [...doc.querySelectorAll('.fs2-social a')], urls = [home.footerBehance || settings.behance, home.footerLinkedin || settings.linkedin, home.footerInstagram || settings.instagram], names = ['Behance', 'LinkedIn', 'Instagram'];
  links.forEach((a, i) => { if (urls[i]) { a.setAttribute('href', urls[i]); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); a.setAttribute('aria-label', names[i]); } else a.remove(); });   // no link yet = no dead button
}

function injectSD(doc, data) {
  const s = doc.createElement('script');
  s.textContent = 'window.SD=' + JSON.stringify(data).replace(/</g, '\\u003c') + ';';
  doc.head.insertBefore(s, doc.head.firstChild);
}


// structured data: a note in the page's code that tells Google what the page is
function graph(doc, items) {
  const old = doc.querySelector('script[type="application/ld+json"]'); if (old) old.remove();
  const el = doc.createElement('script'); el.setAttribute('type', 'application/ld+json');
  el.textContent = JSON.stringify({'@context': 'https://schema.org', '@graph': items}).replace(/</g, '\\u003c');
  doc.head.appendChild(el);
}
const crumbs = (site, list) => ({'@type': 'BreadcrumbList', itemListElement: list.map(([name, url], i) => ({'@type': 'ListItem', position: i + 1, name, item: site + url}))});
const byline = (site) => ({'@type': 'Person', '@id': site + '/#suvit', name: 'Suvit Dashora', url: site + '/'});
export const designName = (n) => (/packaging|design/i.test(n) ? n : `${n} Packaging Design`);
// For Google: a hidden note that says who this site is about (name, job, links). Visitors never see it.
function personData(doc, {home = {}, settings = {}, site = '', image}) {
  const [name, job] = String(settings.siteTitle || '').split(/\s+[—–-]\s+/);
  const sameAs = [home.footerBehance || settings.behance, home.footerLinkedin || settings.linkedin, home.footerInstagram || settings.instagram].filter(Boolean);
  const person = {'@type': 'Person', name: name || 'Suvit Dashora', jobTitle: job || 'Packaging Designer'};
  if (site) person.url = site + '/';
  if (settings.siteDescription) person.description = settings.siteDescription;
  if (sameAs.length) person.sameAs = sameAs;
  if (image) person.image = image;
  person['@id'] = (site || '') + '/#suvit'; person.knowsAbout = ['Packaging design', 'Gift box design', 'Pouch design', 'Food packaging', 'Brand identity', 'Graphic design'];
  graph(doc, [person, {'@type': 'WebSite', '@id': (site || '') + '/#site', name: settings.siteTitle || person.name, ...(site ? {url: site + '/'} : {}), inLanguage: 'en', author: {'@id': person['@id']}}]);
}

// ---------- All projects page ----------
export const ALL_PATH = 'projects';
// hand-made project pages (not from Sanity): each one is a folder in the repo with its own index.html
export const EXTRA = [{title: 'Calm Within Tea Packaging', slug: 'calm-within', thumb: '/assets/calm-within/cover.webp', small: '/assets/calm-within/cover_s.webp', alt: 'Two lavender Calm Within tea pouches', tags: [], challenge: true, wide: '/assets/calm-within/cover_w.webp'}];
// every project page gets its own colours and one moving moment behind the pack: [word in the address, page, glow, accent, card, moment, big heading word]
const WORLDS = [
  ['tanishq', '#061a28', '#125378', '#8fd3f5', '#0d2a3d', 'facets', '#17597f'],
  ['creme', '#1c0a2b', '#56248a', '#e8c26a', '#2c1541', 'mandala', '#5f2f99'],
  ['puffkins', '#3a0710', '#a81c2c', '#ffc27a', '#520f1a', 'pop', '#a02432'],
  ['marwar', '#3a1602', '#b4560a', '#ffcf4a', '#532205', 'powder', '#a84f0b'],
  ['calm', '#120d26', '#3f2f8c', '#cbb6ff', '#1c1538', 'petal', '#5a4ab6'],
  ['diwali', '#1b0b45', '#5a1fa8', '#ffe600', '#2b1562', 'sparks', '#5f2cb8'],
];
const shade = (hex, k) => '#' + rgb(hex, '60,60,70').split(',').map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('');
// a new project takes its colours from its own pack: one hue, used for the light, the big words, the cards and the highlighted words
const hsl = (h, s, l) => { const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
export function autoLook(p) {
  const pk = p.heroPalette || p.palette || {}, hex = p.colorDark || pk.vibrant?.background || pk.darkVibrant?.background || pk.dominant?.background || folderColors(p).dark;
  const [r, g, b] = rgb(hex, '90,70,160').split(',').map((v) => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m;
  let h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  if (M < .08 || d / (M || 1) < .14) h = 258; else if (h > 72 && h < 172) h = 42;      // grey packs: lavender, green packs: gold (the site uses no green)
  const a = h; if (h > 28 && h <= 72) h = 26 + (h - 28) * .12;      // yellow turns olive when it is dark, so the light goes amber and only the words stay yellow
  return {base: ['#0b0b0d', hsl(h, .62, .30), hsl(a, .85, .78), hsl(h, .30, .10), 'plain', hsl(h, .55, .40)],
    vars: `;--cd:${hsl(h, .28, .09)};--bw:${hsl(h, .55, .40)};--mt:${hsl(h, .14, .76)};--ln:${hsl(a, .85, .78)}38;--lit:${hsl(h, .62, .20)};--fl:${hsl(h, .62, .34)}`};
}
export function world(p) { const s = slugOf(p), w = WORLDS.find((x) => s.includes(x[0])); return w ? w.slice(1) : autoLook(p).base; }
export const isChallenge = (p) => p?.section === 'challenge' || (p?.tagNames || []).some((t) => /design\s*challenge/i.test(t || ''));   // set in Sanity: interview assignments, shown in their own part
// every project: the 3 on the iPad first (in iPad order), then the rest (newest first)
export function allProjects(projects = [], home = {}) {
  const fids = (home.featured || []).map((r) => r._ref);
  const list = projects.filter((p) => p.showcaseTitle || p.heroHeading);
  const rank = (p) => { const k = fids.indexOf(p._id); return k < 0 ? 99 : k; };
  return list.slice().sort((a, b) => rank(a) - rank(b) || String(b._createdAt || '').localeCompare(String(a._createdAt || '')))
    .map((p) => { const t = img(p.showcaseImage, {w: 900, h: 1125});
      const ts = img(p.showcaseImage, {w: 480, h: 600});
      return {about: p.showcaseDescription, title: p.showcaseTitle || p.heroHeading, thumb: t && t.url, small: ts && ts.url, alt: (t && t.alt) || `${designName(p.showcaseTitle || p.heroHeading)} by Suvit Dashora`, url: projectUrl(p) || undefined, tags: (p.tagNames || []).filter(Boolean), challenge: isChallenge(p) || undefined, featured: fids.slice(0, 3).includes(p._id)}; })
    .concat(EXTRA.map((e) => ({title: e.title, thumb: e.thumb, small: e.small, alt: e.alt, url: `/${e.slug}/`, tags: e.tags, challenge: e.challenge, wide: e.wide, featured: false})));
}
export function renderAll(doc, {home = {}, settings = {}, projects = [], tags = [], site = ''}) {
  const list = allProjects(projects, home);
  const used = new Set(list.filter((p) => !p.challenge).flatMap((p) => p.tags));
  injectSD(doc, {paths: paths(settings), projects: list, tags: (tags || []).map((t) => t.title).filter((t) => t && used.has(t)), slide: Math.min(3, (home.featured || []).length)});
  meta(doc, {title: 'All Projects · ' + (settings.siteTitle || 'Suvit Dashora'), description: clip(`Packaging design projects by Suvit Dashora: ${list.filter((p) => !p.challenge).map((p) => p.title.replace(/ Packaging$/, '')).join(', ')} and more.`, 155), image: list[0]?.thumb, url: site ? `${site}/${ALL_PATH}/` : ''});
  const tag = (p) => `<a class="tile" href="${esc(p.url || '#')}">${p.thumb ? `<img src="${esc(p.small || p.thumb)}" alt="${esc(p.alt || '')}" loading="lazy">` : ''}<span class="meta"><b>${esc(p.title)}</b></span></a>`;
  set(doc.querySelector('#grid'), list.filter((p) => !p.challenge && p.url).map(tag).join('')); set(doc.querySelector('#chg'), list.filter((p) => p.challenge && p.url).map(tag).join(''));
  if (site) graph(doc, [{'@type': 'CollectionPage', name: 'All Projects', url: `${site}/${ALL_PATH}/`, inLanguage: 'en', author: byline(site), mainEntity: {'@type': 'ItemList', itemListElement: list.filter((p) => p.url).map((p, i) => ({'@type': 'ListItem', position: i + 1, name: p.title, url: site + p.url}))}}, crumbs(site, [['Home', '/'], ['All Projects', `/${ALL_PATH}/`]])]);
  const pb = doc.querySelector('#back'); if (pb) pb.setAttribute('href', '/' + paths(settings).showcase);
  return doc;
}

// ---------- main page ----------
export function renderHome(doc, {home = {}, settings = {}, projects = [], site = ''}) {
  const P = paths(settings);
  const featured = (home.featured || []).map((r) => projects.find((p) => p._id === r._ref)).filter(Boolean).slice(0, 3);
  const SD = {
    paths: P, email: home.connectEmail || settings.email, replyNote: home.connectReply,
    hero: {title: home.heroHeadline, highlight: home.heroRedWords, sub: home.heroSub},
    about: {name: home.aboutName, highlight: home.aboutNameRed, description: home.aboutText, skillsLabel: home.skillsLabel,
      experienceTitle: home.experienceTitle, experience: home.experience, educationTitle: home.educationTitle, education: home.education},
    showcase: {button: home.showcaseButton, projects: featured.map((p) => {
      const t = img(p.showcaseImage, {w: 900, h: 1250});
      return {title: p.showcaseTitle, description: p.showcaseDescription, thumb: t && t.url, url: projectUrl(p) || undefined, alt: (t && t.alt) || `${designName(p.showcaseTitle)} by Suvit Dashora`};
    }),
    // the iPad's 4th screen: the projects that are not on the iPad, and the All projects page
    more: allProjects(projects, home).filter((p) => !p.featured && p.url).sort((a, b) => !!a.challenge - !!b.challenge).map((p) => ({title: p.title, thumb: p.small || p.thumb})),
    total: allProjects(projects, home).filter((p) => p.url).length,   // every project on the All Projects page
    allUrl: '/' + ALL_PATH + '/'},
  };
  // drop empty values so the page keeps its built-in defaults for anything not filled in
  const prune = (o) => { for (const k in o) { const v = o[k]; if (v == null || v === '' || (Array.isArray(v) && !v.length)) delete o[k]; else if (typeof v === 'object' && !Array.isArray(v)) prune(v); } return o; };
  if (SD.showcase.projects.length !== 3) delete SD.showcase.projects;
  injectSD(doc, prune(SD));
  // the words of the page, for Google (the page's own scripts turn them into the animated version)
  { const li = (e) => `<li><b>${esc(e.title)}</b> ${esc(e.place)} ${esc(e.dates)}</li>`;
    if (home.heroHeadline) txt(doc.querySelector('#phTitle'), home.heroHeadline); if (home.heroSub) txt(doc.querySelector('#phSub'), home.heroSub);
    if (home.aboutName) txt(doc.querySelector('#abName'), home.aboutName); if (home.aboutText) txt(doc.querySelector('#abDesc'), home.aboutText);
    if (home.experience) set(doc.querySelector('#abExp'), `<h3>${esc(home.experienceTitle || '')}</h3><ul>${home.experience.map(li).join('')}</ul>`);
    if (home.education) set(doc.querySelector('#abEdu'), `<h3>${esc(home.educationTitle || '')}</h3><ul>${home.education.map(li).join('')}</ul>`);
    set(doc.querySelector('#pjTrack'), allProjects(projects, home).filter((p) => p.url).map((p) => `<article><h3><a href="${esc(p.url)}">${esc(p.title)}</a></h3>${p.about ? `<p>${esc(p.about)}</p>` : ''}</article>`).join('') + `<p><a href="/${ALL_PATH}/">All projects</a></p>`); }
  // About pictures
  const cards = [...doc.querySelectorAll('.ab-card img')];
  (home.skills || []).slice(0, cards.length).forEach((s, i) => { const t = img(s, {w: 400}); if (t) { cards[i].setAttribute('src', t.url); cards[i].setAttribute('alt', s.name || t.alt); } });
  if (home.skills && home.skills.length < cards.length) cards.slice(home.skills.length).forEach((c) => c.closest('.ab-slot')?.remove());
  const ch = img(home.character, {w: 1100}); const chEl = doc.querySelector('#abChar img');
  if (ch && chEl) { chEl.setAttribute('src', ch.url); chEl.setAttribute('alt', ch.alt || chEl.getAttribute('alt')); }
  // email
  const m = doc.querySelector('#lcMailto');
  const mail = home.connectEmail || settings.email;
  if (m && mail) { m.setAttribute('href', 'mailto:' + mail); m.textContent = mail; }
  footer(doc, home, settings);
  const share = img(settings.shareImage, {w: 1200, h: 630}) || (featured[0] && img(featured[0].showcaseImage, {w: 1200, h: 630}));
  meta(doc, {title: settings.siteTitle, description: settings.siteDescription, image: share && share.url, url: site ? site + '/' : ''});
  personData(doc, {home, settings, site, image: share && share.url});
  return doc;
}

// ---------- project page ----------
// ---------- the project page fields (layout of the Sanity form) → what the page needs ----------
// a PDF dropped into a Design Challenge: its pieces fill every part of the page that is still empty in Sanity (what is typed in Sanity always wins)
const plainBlock = (t) => [{children: [{text: t}]}];
export function fillFromPdf(p, d, base) {
  const pic = (x, alt) => x && {asset: {_ref: 'pdf'}, local: base + x.file, full: x.full && base + x.full, w: x.w, h: x.h, alt}, has = (x) => x?.asset?._ref, name = p.heroHeading || p.showcaseTitle || d.title || 'Design Challenge', o = {...p, fromPdf: true, heroHeading: name, showcaseTitle: p.showcaseTitle || name};
  if (!has(o.heroImage)) o.heroImage = pic(d.hero, `${name} by Suvit Dashora`); if (!has(o.storyImage)) o.storyImage = pic(d.story, `${name}, a closer look`); if (!has(o.showcaseImage)) o.showcaseImage = pic(d.thumb, `${name} by Suvit Dashora`);
  if (!richToText(o.heroDescription) && d.lead) o.heroDescription = plainBlock(d.lead);
  if (![1, 2, 3].some((n) => richToText(p[`card${n}Description`])) && d.cards.length) { [1, 2, 3].forEach((n) => { const c = d.cards[n - 1]; o[`card${n}Heading`] = c ? c.title : ''; o[`card${n}Description`] = c ? plainBlock(c.text) : null; }); if (!(p.moreCards || []).length) o.moreCards = d.cards.slice(3).map((c) => ({heading: c.title, description: plainBlock(c.text)})); }
  if (![p.render1, p.render2, p.render3, ...(p.moreRenders || [])].some(has)) { const up = d.shots.filter((x) => x.w / x.h < 1.35), use = (up.length > 1 ? up : d.shots.length ? d.shots : d.slides).slice(0, 6); o.moreRenders = use.map((x, i) => pic(x, `${name}, picture ${i + 1}`)); if (/^Output The final render$/i.test(p.outputHeading || 'Output The final render')) o.outputHeading = 'Output The final design'; }
  if (!(p.processImages || []).some((x) => has(x.image))) { o.processImages = d.slides.map((x, i) => ({image: pic(x, `${name}, slide ${i + 1}`)})); o.processHeading = 'Slides Page by page'; }
  if (/^Story Behind the box$/i.test(p.storyHeading || 'Story Behind the box')) o.storyHeading = 'Story Behind the design';
  if (d.color) { const c = {vibrant: {background: d.color}, lightVibrant: {background: d.color}}; if (!has(p.heroImage)) o.heroPalette = c; if (!p.palette) o.palette = c; }
  return o;
}
const cap = (w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w);
export function splitHeading(text, {section = false} = {}) {          // first word = big grey word, the rest = white line
  const w = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return null;
  const big = cap(w[0]);
  let line = w.slice(1).join(' ') || w[0];
  if (section) { line = cap(line); if (!/[.!?]$/.test(line)) line += '.'; }      // sections: sentence case with a full stop
  else line = line.split(' ').map(cap).join(' ');                                // hero: title case
  return {big, line};
}
export function richToHtml(blocks) {                                   // bold → white
  if (!Array.isArray(blocks)) return null;
  return blocks.map((b) => (b.children || []).map((c) => ((c.marks || []).includes('strong') ? `<span class="hl">${esc(c.text)}</span>` : esc(c.text))).join('')).join(' ');
}
export const richToText = (blocks) => (Array.isArray(blocks) ? blocks.map((b) => (b.children || []).map((c) => c.text || '').join('')).join(' ') : '');
// key words, used only while nothing is marked bold in Sanity for that text (bold in Sanity always wins)
const KEYWORDS = {
  marwar: [['stands out on shelves', 'traditional roots', 'recognisable brand identity'], ['clearly differentiates each spice', 'unified brand identity'], ['bold spice specific colours', 'trust icons'], ['eye catching', 'authentic feel']],
  puffkins: [['flavour-specific packaging', 'health benefits', 'strong shelf appeal'], ['distinguish each flavour', 'consistent visual identity'], ['bold colours', 'appetising visuals'], ['fresh, vibrant and cohesive']],
  diwali: [['festive spirit', 'traditional cultural symbolism'], ['stands out on shelves', 'joy of Diwali'], ['festive motifs', 'striking yellow panel'], ['balanced tradition', 'ideal for gifting']],
  creme: [['everyday bliss', 'cohesive luxury identity'], ['its own identity', 'balance variety with consistency'], ['mandala-inspired patterns', 'gold accents'], ['distinct yet connected', 'luxurious']],
};
const keyed = (p, n, htmlText, blocks) => {
  if (!htmlText || htmlText.includes('class="hl"')) return htmlText;
  const k = Object.keys(KEYWORDS).find((x) => slugOf(p).includes(x)); return k && KEYWORDS[k][n] ? highlight(richToText(blocks), KEYWORDS[k][n]) : htmlText;
};
function readProject(p) {
  const old = p.hero || {};
  const hh = p.heroHeading ? splitHeading(p.heroHeading) : (old.bigWord ? {big: old.bigWord, line: old.title} : null);
  const cards = [1, 2, 3].map((n) => ({title: p[`card${n}Heading`], html: keyed(p, n, richToHtml(p[`card${n}Description`]), p[`card${n}Description`])})).filter((c) => c.title || c.html)
    .concat((p.moreCards || []).map((c) => ({title: c.heading, html: richToHtml(c.description)})));
  return {
    heading: hh,
    descHtml: p.heroDescription ? keyed(p, 0, richToHtml(p.heroDescription), p.heroDescription) : (old.description ? highlight(old.description, old.highlights) : null),
    descText: p.heroDescription ? richToText(p.heroDescription) : old.description,
    image: p.heroImage || old.image,
    closeups: p.closeups || old.closeups || [],
    cards: cards.length ? cards : (p.cards || []).map((c) => ({title: c.title, html: highlight(c.text, c.highlights)})),
    renders: [p.render1, p.render2, p.render3, ...(p.moreRenders || [])].filter((r) => r && r.asset).length
      ? [p.render1, p.render2, p.render3, ...(p.moreRenders || [])].filter((r) => r && r.asset) : (p.renders || []),
    process: (p.processImages || []).filter((r) => r?.image?.asset),
    processHead: p.processHeading ? splitHeading(p.processHeading, {section: true}) : null,
    story: p.storyHeading ? splitHeading(p.storyHeading, {section: true}) : null,
    output: p.outputHeading ? splitHeading(p.outputHeading, {section: true}) : null,
    more: p.moreHeading ? splitHeading(p.moreHeading, {section: true}) : null,
    folders: [1, 2].map((n) => ({ref: p[`folder${n}Project`]?._ref, heading: p[`folder${n}Heading`], image: p[`folder${n}Image`]})),
  };
}

export function processSection(doc, items) {
  const sec = doc.querySelector('#process'); if (!sec) return;
  if (!items.length) { sec.remove(); return; }
  sec.querySelector('.pr-row').innerHTML = items.map((t, i) => `<figure class="pr-i" style="--a:${(t.w / t.h).toFixed(4)}"><button type="button" aria-label="Open process picture ${i + 1} full screen"><img src="${esc(t.url)}" data-full="${esc(t.full || t.url)}" alt="${esc(t.alt || t.caption || 'Process picture ' + (i + 1))}" width="${t.w}" height="${t.h}" loading="lazy"></button>${t.caption ? `<figcaption><b>${String(i + 1).padStart(2, '0')}</b>${esc(t.caption)}</figcaption>` : ''}</figure>`).join('');
}
// old design next to the new one, with a slider, and the points on why the new one is better (left out when there are no two pictures)
export function compareSection(doc, {old, now, heading, title, points = [], last}) {
  const h = splitHeading(heading || 'Redesign Old vs new', {section: true}), pic = (t, alt) => `<img src="${esc(t.url)}" alt="${esc(t.alt || alt)}" width="${t.w}" height="${t.h}" loading="lazy" draggable="false">`;
  const t = doc.createElement('div'), pts = points.filter(Boolean).slice(0, 4);
  t.innerHTML = (old && now ? `<section class="cmp-s" id="compare">
  <h2 class="tx-head"><span class="tx-big" aria-hidden="true" style="--n:${h.big.length}">${esc(h.big)}</span><span class="tx-sub">${words(h.line)}</span></h2>
  <div class="cmp" id="cmp">
    <div class="cmp-l cmp-new">${pic(now, 'The new design')}</div>
    <div class="cmp-l cmp-old">${pic(old, 'The old design')}</div>
    <span class="cmp-t o">Old</span><span class="cmp-t n">New</span>
    <button class="cmp-h" type="button" role="slider" aria-label="Compare the old and new design" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"><i><svg viewBox="0 0 28 28" aria-hidden="true"><path d="M10 7l-7 7 7 7M18 7l7 7-7 7"/></svg></i></button>
  </div>
  <p class="cmp-p">Drag to compare the two designs</p>
</section>` : '') + (pts.length ? `<section class="why" aria-label="${esc(title || 'Why it’s better')}">
  <h3>${esc(title || 'Why it’s better')}</h3>
  <ol>${pts.map((x, i) => `<li><b>${String(i + 1).padStart(2, '0')}</b>${x}</li>`).join('')}</ol>
  ${last ? `<p class="last">${last}</p>` : ''}
</section>` : '');
  const at = doc.querySelector('#process') || doc.querySelector('#output'); [...t.children].forEach((e) => at.before(e));
}
const rich = (t) => [{children: t.split('**').map((x, i) => ({text: x, marks: i % 2 ? ['strong'] : []})).filter((c) => c.text)}];
export function renderCalm(doc, ctx) {
  const A = '/assets/calm-within/', p = {_id: 'calm-within', section: 'challenge', slug: {current: 'calm-within'}, heroHeading: 'Calm Within', outputHeading: 'Output In the real world', storyHeading: 'Story Behind the pack',
    heroDescription: rich('The goal of this redesign was to make the packaging more **clear, calm, and trustworthy** while keeping the **soothing nature of the brand** alive.'),
    card1Heading: 'The Goal', card1Description: rich('This short comparison highlights how the new design improves the **overall communication**, presentation, and **connects better with the product’s purpose**.'),
    card2Heading: 'What Worked', card2Description: rich('**Calming color tones** and a soft gradient. It gives a **nature-inspired look** that connects to the product name “Calm Within.”'),
    card3Heading: 'What Didn’t', card3Description: rich('**No product image** – the biggest drawback. Without a tea cup or tea leaves, it’s hard for buyers to quickly identify it’s a tea product. An **overly scenic illustration** distracts from the message, and it **doesn’t stand out enough** on a retail shelf.'),
    seo: {title: 'Hill Queen Tea, Calm Within — Suvit Dashora', description: 'Packaging redesign for Hill Queen Tea’s Calm Within flower tea by Suvit Dashora: what changed, and why it works better.'}};
  renderProject(doc, {...ctx, project: p});
  const pic = (sel, src, alt, w, h) => { const e = doc.querySelector(sel); e.setAttribute('src', A + src); e.setAttribute('alt', alt); e.setAttribute('width', w); e.setAttribute('height', h); };
  pic('.ph-box img', 'hero.webp', 'Two new Calm Within tea pouches by Hill Queen Tea', 1600, 1600); pic('.pd-box img', 'pouch_old.webp', 'The old Calm Within pouch', 748, 1175);
  doc.querySelectorAll('.shot img').forEach((e) => e.setAttribute('src', A + 'hero.webp'));
  doc.querySelector('.pd-box').setAttribute('style', `--ar:${(748 / 1175).toFixed(4)}`);
  doc.querySelector('.dk-stack').innerHTML = [['pair.webp', 'Two Calm Within pouches side by side'], ['studio.webp', 'Studio shoot of the Calm Within pouch on a wooden table'], ['shelf.webp', 'The Calm Within pouch held in front of a shop shelf']].map(([s, a], i) => `<button class="dk-c" type="button" aria-label="Open picture ${i + 1} full screen"><img src="${A}${s}" alt="${a}"></button>`).join('');
  const li = (t) => richToHtml(rich(t));
  compareSection(doc, {old: {url: A + 'pouch_old.webp', alt: 'Old Calm Within pouch with a lavender field and no tea cup', w: 748, h: 1175}, now: {url: A + 'pouch_new.webp', alt: 'New Calm Within pouch with a cup of tea in the middle', w: 955, h: 1660},
    points: [li('Shows an **actual tea cup**, which instantly tells the customer it’s a tea product.'), li('The **steam from the cup** connects nicely with the “calm” theme.'), li('**Clean and focused composition** removes unnecessary background clutter.'), li('**Easier for first-time buyers** to understand the product and its purpose.')],
    last: li('It helps customers **instantly recognize** what the product is, while keeping the **calm and soothing feel** of the brand intact.')});
  meta(doc, {title: p.seo.title, description: p.seo.description, image: (ctx.site || '') + A + 'cover.webp', url: ctx.site ? `${ctx.site}/calm-within/` : ''});
  if (ctx.site) workData(doc, {name: 'Hill Queen Tea, Calm Within packaging redesign', description: p.seo.description, image: ctx.site + A + 'cover.webp', url: '/calm-within/', site: ctx.site});
  return doc;
}
function workData(doc, {name, description, image, url, site, date}) {
  graph(doc, [{'@type': 'CreativeWork', name, description, url: site + url, ...(image ? {image} : {}), ...(date ? {dateModified: date} : {}), genre: 'Packaging design', inLanguage: 'en', creator: byline(site)}, crumbs(site, [['Home', '/'], ['All Projects', `/${ALL_PATH}/`], [name, url]])]);
}
export function renderProject(doc, {project: p, home = {}, settings = {}, projects = [], site = ''}) {
  const full = p.heroHeading || p.showcaseTitle || '', P = paths(settings), R = readProject(p), h = {bigWord: R.heading?.big, title: R.heading?.line, image: R.image, closeups: R.closeups};
  { const [c0, c1, c2, c3, fx, c4] = world(p), el = doc.documentElement; el.setAttribute('style', `--w0:${c0};--w1:${c1};--w2:${c2};--w3:${c3};--w4:${c4}${fx === 'plain' ? autoLook(p).vars : ''}`); el.setAttribute('data-fx', fx); }
  // hero
  const hb = doc.querySelector('.ph-head .tx-big'), hs = doc.querySelector('.ph-head .tx-sub');
  if (h.bigWord) { txt(hb, h.bigWord); hb.setAttribute('style', `--n:${h.bigWord.length}`); }
  if (h.title) set(hs, words(h.title));
  { const a = h.bigWord || '', b = (h.title || '').trim(); const e = doc.querySelector('.ph-head'); if (e) { e.setAttribute('style', `--mn:${Math.max(3, a.length)};--mm:${Math.max(3, b.length)}`); if (/[gjpqy]/.test(a)) e.classList.add('desc'); } }   // phone title: both lines sized to fit
  doc.querySelector('.ph-head')?.setAttribute('aria-label', [h.bigWord, h.title].filter(Boolean).join(' '));
  if (R.descHtml) set(doc.querySelector('.ph-desc'), R.descHtml);
  const hero = img(h.image, {w: 2000});
  if (hero) {
    const el = doc.querySelector('.ph-box img');
    el.setAttribute('src', hero.url); el.setAttribute('fetchpriority', 'high'); el.setAttribute('alt', hero.alt || `${full} packaging design by Suvit Dashora`); el.setAttribute('width', hero.w); el.setAttribute('height', hero.h);
    const big = img(h.image, {w: 2400});
    [...doc.querySelectorAll('.shot')].forEach((s, i) => {
      s.querySelector('img')?.setAttribute('src', big.url);
      const c = (h.closeups || [])[i]; if (c) s.setAttribute('style', `--x:${c.x}%;--y:${c.y}%;--dx:${i % 2 ? -5 : 5}%;--dy:${i % 2 ? 3 : -2}%`);
    });
  }
  // section headings
  const head = (sel, d) => {
    if (!d) return; const e = doc.querySelector(sel); if (!e) return;
    const b = e.querySelector('.tx-big'); if (d.big) { txt(b, d.big); b.setAttribute('style', `--n:${d.big.length}`); }
    if (d.line) set(e.querySelector('.tx-sub'), words(d.line));
  };
  // the section headings are shared by every project page (Site settings → Project page headings)
  head('#about-project .tx-head', R.story || settings.storyHeading); head('#output .tx-head', R.output || settings.outputHeading); head('#more .tx-head', R.more || settings.moreHeading);
  { // "Click the render…" reads "Tap the render…" on touch screens
    const hint = doc.querySelector('.pf-head p'), ht = p.outputHint || settings.outputHint, m = /^Click\b([\s\S]*)$/.exec(ht || '');
    if (hint && m) set(hint, `<span class="tw-pc">Click</span><span class="tw-m">Tap</span>${esc(m[1])}`); else txt(hint, ht);
  }
  // story cards (the design takes 3; extra cards are cloned from the first)
  const cardEls = [...doc.querySelectorAll('.pd-card')], cards = R.cards.slice(0, 5);
  if (cards.length) {
    while (cardEls.length < cards.length) { const c = cardEls[0].cloneNode(true); cardEls[cardEls.length - 1].after(c); cardEls.push(c); }
    cardEls.slice(cards.length).forEach((c) => c.remove());
    cards.forEach((c, i) => { const e = cardEls[i]; txt(e.querySelector('.n'), String(i + 1).padStart(2, '0')); txt(e.querySelector('h3'), c.title); set(e.querySelector('p'), c.html || ''); });
  }
  const st = img(p.storyImage, {w: 1400});
  if (st && p.storyRect) { const [x, y, w, h] = p.storyRect; st.url = st.url.replace(/&w=\d+/, `&w=${Math.min(1400, w)}`) + `&rect=${x},${y},${w},${h}`; st.w = w; st.h = h; }   // empty space around the pack is trimmed off
  if (st) { const e = doc.querySelector('.pd-box img'); e.setAttribute('src', st.url); e.setAttribute('alt', st.alt || `${full} packaging, front view`); e.setAttribute('width', st.w); e.setAttribute('height', st.h);
    doc.querySelector('.pd-box').setAttribute('style', `--ar:${(st.w / st.h).toFixed(4)}`); }
  // process: sketches and real photos, each in its own shape. No pictures in Sanity = no section
  if (p.compareOld?.asset && p.compareNew?.asset) compareSection(doc, {old: img(p.compareOld, {w: 1200}), now: img(p.compareNew, {w: 1200}), heading: p.compareHeading, points: (p.betterPoints || []).map((x) => richToHtml(x.text)), last: p.betterLast ? richToHtml(p.betterLast) : ''});
  processSection(doc, R.process.slice(0, p.fromPdf ? 24 : 8).map((r) => { const t = img(r.image, {w: 1000}), b = img(r.image, {w: 2000}); return t && {...t, full: t.full || b.url, caption: r.caption}; }).filter(Boolean));
  head('#process .tx-head', R.processHead);
  // final renders: any number, each cropped to the card shape around its focus point
  const stack = doc.querySelector('.dk-stack');
  if (stack && R.renders.length) {
    stack.innerHTML = R.renders.slice(0, 6).map((r, i) => { const t = img(r, {w: 1200, h: 1708}); return t ? `<button class="dk-c" type="button" aria-label="Open render ${i + 1} full screen"><img src="${t.url}" alt="${esc(t.alt || `${full} packaging, final picture ${i + 1}`)}"></button>` : ''; }).join('');
  }
  // folders: the other two Showcase projects
  const featured = (home.featured || []).map((r) => projects.find((x) => x._id === r._ref)).filter(Boolean).slice(0, 3);
  // folders: the projects chosen on this page (Folder 1 / Folder 2), else the other two Showcase projects
  const auto = featured.filter((x) => x._id !== p._id);
  const others = R.folders.map((f, i) => { const o = projects.find((x) => x._id === f.ref) || auto[i]; return o ? {...o, folderName: f.heading || o.folderName, folderImage: f.image?.asset ? f.image : o.folderImage} : null; }).filter(Boolean).slice(0, 2);
  [...doc.querySelectorAll('.gf')].forEach((f, i) => {
    const o = others[i]; if (!o) { f.remove(); return; }
    const t = o.folderImage?.asset ? img(o.folderImage, {w: 1200, h: 1050}) : img(o.showcaseImage, {w: 900, h: 1250}); const u = projectUrl(o);   // picture inside the folder (8:7), else the iPad picture
    const fc = folderColors(o); f.setAttribute('style', `--c1:${rgb(fc.light, '214,166,128')};--c2:${rgb(fc.dark, '110,67,41')}`);
    f.setAttribute('href', u || '/' + P.showcase); f.setAttribute('aria-label', 'Open ' + shortName(o));
    if (u) f.removeAttribute('data-slide'); else f.setAttribute('data-slide', String(featured.indexOf(o)));
    if (u) f.setAttribute('data-url', u);
    txt(f.querySelector('.gf-label'), shortName(o));
    const ci = f.querySelector('.gf-card img'); if (t && ci) { ci.setAttribute('src', t.url); ci.setAttribute('alt', t.alt); }
  });
  // menu links → clean addresses of the main page
  doc.querySelectorAll('a[data-to]').forEach((a) => { const k = a.getAttribute('data-to'); a.setAttribute('href', k === 'top' ? '/' : k === 'showcase' ? '/' + ALL_PATH + '/' : '/' + P[k]); });
  const back = doc.querySelector('.pn-back'); if (back){ back.setAttribute('href', '/' + P.showcase); back.setAttribute('data-zoom', String(Math.max(0, featured.findIndex((x) => x._id === p._id)))); }
  footer(doc, home, settings);
  // Google & sharing: the hero title, the hero intro (trimmed to Google's ~155 letters), the hero box picture
  const seo = p.seo || {};
  const title = seo.title || designName([h.bigWord, h.title].filter(Boolean).join(' ')) + ' — Suvit Dashora';
  const desc = seo.description || clip(R.descText, 155);
  const share = img(seo.image, {w: 1200, h: 630}) || img(h.image, {w: 1200, h: 630, fit: 'fill'}); if (share && share.url[0] === '/') share.url = site + share.url;
  meta(doc, {title, description: desc, image: share && share.url + (share.url.includes('fit=fill') ? '&bg=000000' : ''), url: site && slugOf(p) ? `${site}/${slugOf(p)}/` : ''});
  if (site && slugOf(p)) workData(doc, {name: designName(full), description: desc, image: share && share.url, url: `/${slugOf(p)}/`, site, date: p._updatedAt});
  doc.querySelectorAll('.tx-head .tx-sub').forEach((e) => { if (e.previousSibling?.nodeType !== 3) e.before(' '); }); doc.querySelector('.ph-kick')?.after(' ');   // so the headings read as separate words
  injectSD(doc, {paths: P, email: home.connectEmail || settings.email});
  return doc;
}
