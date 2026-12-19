// Fills the page templates with content from Sanity.
// Used by the Netlify build (cms/build.mjs, published content) and by /preview.html (drafts, in the browser),
// so a draft preview looks exactly like the live page will.
export const PROJECT_ID = '6g3io49l', DATASET = 'production';

// ---------- images: Sanity CDN, cropped to the slot's shape around the focus point you set ----------
export function img(image, {w, h, fit = 'crop', q = 82} = {}) {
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
  links.forEach((a, i) => { if (urls[i]) { a.setAttribute('href', urls[i]); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); a.setAttribute('aria-label', names[i]); } });
}

function injectSD(doc, data) {
  const s = doc.createElement('script');
  s.textContent = 'window.SD=' + JSON.stringify(data).replace(/</g, '\\u003c') + ';';
  doc.head.insertBefore(s, doc.head.firstChild);
}


// For Google: a hidden note that says who this site is about (name, job, links). Visitors never see it.
function personData(doc, {home = {}, settings = {}, site = '', image}) {
  const [name, job] = String(settings.siteTitle || '').split(/\s+[—–-]\s+/);
  const sameAs = [home.footerBehance || settings.behance, home.footerLinkedin || settings.linkedin, home.footerInstagram || settings.instagram].filter(Boolean);
  const person = {'@type': 'Person', name: name || 'Suvit Dashora', jobTitle: job || 'Packaging Designer'};
  if (site) person.url = site + '/';
  if (settings.siteDescription) person.description = settings.siteDescription;
  if (sameAs.length) person.sameAs = sameAs;
  const data = {'@context': 'https://schema.org', '@graph': [person, {'@type': 'WebSite', name: settings.siteTitle || person.name, ...(site ? {url: site + '/'} : {}), author: {'@type': 'Person', name: person.name}}]};
  const old = doc.querySelector('script[type="application/ld+json"]'); if (old) old.remove();
  const el = doc.createElement('script'); el.setAttribute('type', 'application/ld+json');
  el.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
  doc.head.appendChild(el);
}

// ---------- All projects page ----------
export const ALL_PATH = 'projects';
// every project: the 3 on the iPad first (in iPad order), then the rest (newest first)
export function allProjects(projects = [], home = {}) {
  const fids = (home.featured || []).map((r) => r._ref);
  const list = projects.filter((p) => p.showcaseTitle || p.heroHeading);
  const rank = (p) => { const k = fids.indexOf(p._id); return k < 0 ? 99 : k; };
  return list.slice().sort((a, b) => rank(a) - rank(b) || String(b._createdAt || '').localeCompare(String(a._createdAt || '')))
    .map((p) => { const t = img(p.showcaseImage, {w: 900, h: 1125});
      return {title: p.showcaseTitle || p.heroHeading, thumb: t && t.url, alt: t && t.alt, url: projectUrl(p) || undefined, tags: (p.tagNames || []).filter(Boolean), featured: fids.slice(0, 3).includes(p._id)}; });
}
export function renderAll(doc, {home = {}, settings = {}, projects = [], tags = [], site = ''}) {
  const list = allProjects(projects, home);
  const used = new Set(list.flatMap((p) => p.tags));
  injectSD(doc, {paths: paths(settings), projects: list, tags: (tags || []).map((t) => t.title).filter((t) => t && used.has(t)), slide: Math.min(3, (home.featured || []).length)});
  meta(doc, {title: 'All Projects · ' + (settings.siteTitle || 'Suvit Dashora'), description: 'Every packaging and branding project by Suvit Dashora, in one place.', url: site ? `${site}/${ALL_PATH}/` : ''});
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
      return {title: p.showcaseTitle, description: p.showcaseDescription, thumb: t && t.url, url: projectUrl(p) || undefined, alt: t && t.alt};
    }),
    // the iPad's 4th screen: the projects that are not on the iPad, and the All projects page
    more: allProjects(projects, home).filter((p) => !p.featured).map((p) => ({title: p.title, thumb: p.thumb})),
    allUrl: '/' + ALL_PATH + '/'},
  };
  // drop empty values so the page keeps its built-in defaults for anything not filled in
  const prune = (o) => { for (const k in o) { const v = o[k]; if (v == null || v === '' || (Array.isArray(v) && !v.length)) delete o[k]; else if (typeof v === 'object' && !Array.isArray(v)) prune(v); } return o; };
  if (SD.showcase.projects.length !== 3) delete SD.showcase.projects;
  injectSD(doc, prune(SD));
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
function readProject(p) {
  const old = p.hero || {};
  const hh = p.heroHeading ? splitHeading(p.heroHeading) : (old.bigWord ? {big: old.bigWord, line: old.title} : null);
  const cards = [1, 2, 3].map((n) => ({title: p[`card${n}Heading`], html: richToHtml(p[`card${n}Description`])})).filter((c) => c.title || c.html)
    .concat((p.moreCards || []).map((c) => ({title: c.heading, html: richToHtml(c.description)})));
  return {
    heading: hh,
    descHtml: p.heroDescription ? richToHtml(p.heroDescription) : (old.description ? highlight(old.description, old.highlights) : null),
    descText: p.heroDescription ? richToText(p.heroDescription) : old.description,
    image: p.heroImage || old.image,
    closeups: p.closeups || old.closeups || [],
    cards: cards.length ? cards : (p.cards || []).map((c) => ({title: c.title, html: highlight(c.text, c.highlights)})),
    renders: [p.render1, p.render2, p.render3, ...(p.moreRenders || [])].filter((r) => r && r.asset).length
      ? [p.render1, p.render2, p.render3, ...(p.moreRenders || [])].filter((r) => r && r.asset) : (p.renders || []),
    story: p.storyHeading ? splitHeading(p.storyHeading, {section: true}) : null,
    output: p.outputHeading ? splitHeading(p.outputHeading, {section: true}) : null,
    more: p.moreHeading ? splitHeading(p.moreHeading, {section: true}) : null,
    folders: [1, 2].map((n) => ({ref: p[`folder${n}Project`]?._ref, heading: p[`folder${n}Heading`], image: p[`folder${n}Image`]})),
  };
}

export function renderProject(doc, {project: p, home = {}, settings = {}, projects = [], site = ''}) {
  const P = paths(settings), R = readProject(p), h = {bigWord: R.heading?.big, title: R.heading?.line, image: R.image, closeups: R.closeups};
  // hero
  const hb = doc.querySelector('.ph-head .tx-big'), hs = doc.querySelector('.ph-head .tx-sub');
  if (h.bigWord) { txt(hb, h.bigWord); hb.setAttribute('style', `--n:${h.bigWord.length}`); }
  if (h.title) set(hs, words(h.title));
  doc.querySelector('.ph-head')?.setAttribute('aria-label', [h.bigWord, h.title].filter(Boolean).join(' '));
  if (R.descHtml) set(doc.querySelector('.ph-desc'), R.descHtml);
  const hero = img(h.image, {w: 2000});
  if (hero) {
    const el = doc.querySelector('.ph-box img');
    el.setAttribute('src', hero.url); el.setAttribute('alt', hero.alt); el.setAttribute('width', hero.w); el.setAttribute('height', hero.h);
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
  if (st) { const e = doc.querySelector('.pd-box img'); e.setAttribute('src', st.url); e.setAttribute('alt', st.alt); e.setAttribute('width', st.w); e.setAttribute('height', st.h);
    doc.querySelector('.pd-box').setAttribute('style', `--story-img:url(${st.url})`); }
  // final renders: any number, each cropped to the card shape around its focus point
  const stack = doc.querySelector('.dk-stack');
  if (stack && R.renders.length) {
    stack.innerHTML = R.renders.slice(0, 6).map((r, i) => { const t = img(r, {w: 1200, h: 1708}); return t ? `<button class="dk-c" type="button" aria-label="Open render ${i + 1} full screen"><img src="${t.url}" alt="${esc(t.alt)}"></button>` : ''; }).join('');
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
  const title = seo.title || [h.bigWord, h.title].filter(Boolean).join(' ') + ' — Suvit Dashora';
  const desc = seo.description || clip(R.descText, 155);
  const share = img(seo.image, {w: 1200, h: 630}) || img(h.image, {w: 1200, h: 630, fit: 'fill'});
  meta(doc, {title, description: desc, image: share && share.url + (share.url.includes('fit=fill') ? '&bg=000000' : ''), url: site && slugOf(p) ? `${site}/${slugOf(p)}` : ''});
  injectSD(doc, {paths: P, email: home.connectEmail || settings.email});
  return doc;
}
