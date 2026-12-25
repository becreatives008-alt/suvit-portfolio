import {defineType, defineField, defineArrayMember} from 'sanity'
import type {Rule} from 'sanity'
import {WithDelete} from './WithDelete'
import {maxText, oneWord, imageCheck, hex, altField} from './rules'
const plain = (v: any) => (Array.isArray(v) ? v.map((b: any) => (b.children || []).map((c: any) => c.text || '').join('')).join(' ') : String(v || ''))
const lenText = (min: number, max: number, what: string) => (rule: Rule) => rule.custom((v: unknown) => {
  if (typeof v !== 'string' || !v) return true
  if (v.length < min) return `${what} is ${v.length} characters; at least ${min} fills the design.`
  if (v.length > max) return `${what} is ${v.length} characters; the design fits up to ${max}.`
  return true
}).warning()
const lenRich = (min: number, max: number, what: string) => (rule: Rule) => rule.custom((v: unknown) => {
  const n = plain(v).length
  if (!n) return true
  if (n < min) return `${what} is ${n} characters; at least ${min} fills the design.`
  if (n > max) return `${what} is ${n} characters; the design fits up to ${max}.`
  return true
}).warning()
const richBlock = {type: 'block', styles: [{title: 'Normal', value: 'normal'}], lists: [], marks: {decorators: [{title: 'Bold (shows in white)', value: 'strong'}], annotations: []}}
const hiddenAlt = {...altField, hidden: true}
const pageHidden = ({document}: any) => !document?.hasPage
const pageImg = (name: string, title: string, fieldset: string, spec: Parameters<typeof imageCheck>[0]) =>
  defineField({name, title, type: 'image', group: 'page', fieldset, options: {hotspot: true}, fields: [hiddenAlt], validation: imageCheck(spec)})
const RENDER = {minW: 1200, minH: 1708, ratio: 0.703, label: 'each final image'}
const fixedHeading = (name: string, title: string, value: string, fieldset: string) => defineField({
  name, title: `${title} (same on every project)`, type: 'string', group: 'page', fieldset, initialValue: value,
  description: 'Filled in for you. First word = big grey word, the rest = white line.', validation: lenText(6, 28, 'The heading'),
})
const card = (n: number, heading: string) => [
  defineField({name: `card${n}Heading`, title: `Card ${n} heading (6–18 characters)`, type: 'string', group: 'page', fieldset: `card${n}`, initialValue: heading, validation: lenText(6, 18, 'The card heading')}),
  defineField({name: `card${n}Description`, title: `Card ${n} description (80–220 characters)`, type: 'array', of: [richBlock], group: 'page', fieldset: `card${n}`,
    description: 'Just write the text. I pick the key words and make them bold (shown in white) when I check your draft.', validation: lenRich(80, 220, 'The card description')}),
]
const folder = (n: number) => [
  defineField({name: `folder${n}Heading`, title: `Folder ${n} heading (3–14 characters)`, type: 'string', group: 'page', fieldset: `folder${n}`,
    description: 'Empty = the chosen project\'s short name.', validation: lenText(3, 14, 'The folder heading')}),
  defineField({name: `folder${n}Image`, title: `Folder ${n} image (1600 × 1400 px)`, type: 'image', group: 'page', fieldset: `folder${n}`, options: {hotspot: true}, fields: [hiddenAlt],
    description: 'Empty = the chosen project\'s picture.', validation: imageCheck({minW: 1200, minH: 1050, ratio: 8 / 7, tol: 0.1, label: 'the folder image'})}),
  defineField({name: `folder${n}Project`, title: `Folder ${n} opens this project`, type: 'reference', to: [{type: 'project'}], group: 'page', fieldset: `folder${n}`,
    options: {filter: ({document}: any) => ({filter: '_id != $self && _id != $draft', params: {self: String(document?._id || '').replace(/^drafts\./, ''), draft: 'drafts.' + String(document?._id || '').replace(/^drafts\./, '')}})}}),
]


const img = (name: string, title: string, spec: Parameters<typeof imageCheck>[0], description?: string) =>
  defineField({name, title, type: 'image', description, options: {hotspot: true}, fields: [altField], validation: imageCheck(spec)})

const highlights = (max: number) => defineField({
  name: 'highlights', title: 'Words to show in white', type: 'array', of: [{type: 'string'}],
  description: `Copy phrases exactly as written in the text above (up to ${max}).`,
  validation: (r) => r.max(max).warning(`Up to ${max} highlighted phrases look best.`),
})

const heading = (name: string, title: string, big: string, line: string) => defineField({
  name, title, type: 'object', options: {collapsible: true, collapsed: true},
  fields: [
    defineField({name: 'big', title: 'Big grey word', type: 'string', initialValue: big, validation: (r) => [maxText(8, 'The big word')(r), oneWord(r)]}),
    defineField({name: 'line', title: 'White line over it', type: 'string', initialValue: line, validation: maxText(18, 'The white line')}),
  ],
})

export default defineType({
  name: 'project', title: 'Project', type: 'document',
  groups: [
    {name: 'basics', title: 'Project', default: true},
    {name: 'page', title: 'Project page'},
  ],
  fieldsets: [
    {name: 'ipadText', title: ' ', options: {columns: 2}},
    {name: 'basicsAuto', title: 'Filled in automatically (open only to change)', options: {collapsible: true, collapsed: true}},
    {name: 'hero', title: 'Hero section'},
    {name: 'story', title: 'Description section'},
    {name: 'card1', title: 'Card 1', options: {columns: 2}}, {name: 'card2', title: 'Card 2', options: {columns: 2}}, {name: 'card3', title: 'Card 3', options: {columns: 2}}, {name: 'cardsMore', title: 'Add more cards'},
    {name: 'compare', title: 'Old and new design (optional)', description: 'For redesigns. Add both pictures and the page shows a slider to compare them. Leave them empty and the page skips it.', options: {collapsible: true, collapsed: true}},
    {name: 'process', title: 'Process section (sketches and real photos)', description: 'Shows above the Final section. Leave the pictures empty and the page simply skips it.', options: {collapsible: true, collapsed: false}},
    {name: 'final', title: 'Final section'},
    {name: 'more', title: 'More projects section'},
    {name: 'folder1', title: 'Folder 1', options: {columns: 2}}, {name: 'folder2', title: 'Folder 2', options: {columns: 2}},
    {name: 'advanced', title: 'Filled in automatically (open only to change)', options: {collapsible: true, collapsed: true}},
  ],
  fields: [
    // ---------- PROJECT (the iPad in Showcase) ----------
    defineField({name: 'showcaseImage', title: 'Image (1350 × 1875 px, tall)', type: 'image', group: 'basics', options: {hotspot: true},
      components: {input: WithDelete}, validation: imageCheck({minW: 900, minH: 1250, ratio: 0.72, label: 'this image'}),
      fields: [defineField({name: 'alt', title: 'Alt text (filled in by me: what the picture shows, for Google and screen readers)', type: 'string', validation: maxText(160, 'Alt text')})]}),
    defineField({name: 'showcaseTitle', title: 'Heading (10–28 characters)', type: 'string', group: 'basics', fieldset: 'ipadText',
      components: {input: WithDelete}, validation: (r) => [r.required(), lenText(10, 28, 'The heading')(r)]}),
    defineField({name: 'showcaseDescription', title: 'Description (50–95 characters)', type: 'text', rows: 3, group: 'basics', fieldset: 'ipadText',
      components: {input: WithDelete}, validation: lenText(50, 95, 'The description')}),
    defineField({name: 'section', title: 'Where does it belong?', type: 'string', group: 'basics', initialValue: 'packaging',
      description: 'Design Challenges is for interview assignments. Choose it and a box appears where you can drop your PDF.',
      options: {layout: 'radio', direction: 'horizontal', list: [{title: 'Packaging project', value: 'packaging'}, {title: 'Design Challenge', value: 'challenge'}]}}),
    defineField({name: 'pdf', title: 'Your presentation (PDF)', type: 'file', group: 'basics', options: {accept: 'application/pdf'},
      description: 'Drop the PDF here, type a heading above and press Publish. The site makes the whole page from it, in your website’s style: name, text, pictures, slides and colours. Anything you fill in yourself on the Project page tab is used instead of the PDF. Keep it under 50 MB.',
      hidden: ({document}: any) => document?.section !== 'challenge'}),
    defineField({name: 'challengeNote', type: 'string', hidden: true}),
    // kept for the site, never shown: folder name/picture/colours (filled in by me), the old "own page" switch
    defineField({name: 'tags', title: 'Project type', description: 'Pick one or more. The project shows under these filters on the All projects page. Make new tags under "Project tags".',
      type: 'array', group: 'basics', of: [defineArrayMember({type: 'reference', to: [{type: 'tag'}]})],
      validation: (r) => r.unique()}),
    defineField({name: 'folderName', type: 'string', hidden: true}),
    defineField({name: 'folderImage', type: 'image', hidden: true}),
    defineField({name: 'colorLight', type: 'string', hidden: true}),
    defineField({name: 'colorDark', type: 'string', hidden: true}),
    defineField({name: 'hasPage', type: 'boolean', hidden: true}),
    defineField({name: 'slug', title: 'Page address', type: 'slug', group: 'basics', fieldset: 'basicsAuto',
      description: 'Made from the Hero section heading, e.g. tanishq-diamond-box → yoursite/tanishq-diamond-box. If you change it, the old address keeps working.',
      options: {source: (doc: any) => doc?.heroHeading || '', maxLength: 60}}),
    defineField({name: 'oldSlugs', title: 'Old addresses (forwarded automatically)', type: 'array', of: [{type: 'string'}], group: 'basics', fieldset: 'basicsAuto', readOnly: true}),
    // hero
    // ---------- PROJECT PAGE (in the order of the page) ----------
    defineField({name: 'heroHeading', title: 'Hero section heading (10–24 characters)', type: 'string', group: 'page', fieldset: 'hero',
      description: 'e.g. Tanishq Diamond Box. The first word becomes the big grey word, the rest the white title.', validation: lenText(10, 24, 'The heading')}),
    pageImg('heroImage', 'Hero section image (2400 × 2400 px, PNG with no background)', 'hero', {minW: 1800, minH: 1800, ratio: 1, tol: 0.15, cutout: true, label: 'the hero image'}),
    defineField({name: 'heroDescription', title: 'Hero section description (120–200 characters)', type: 'array', of: [richBlock], group: 'page', fieldset: 'hero',
      description: 'Just write the text. I pick the key words and make them bold (shown in white) when I check your draft. You can change them.', validation: lenRich(120, 200, 'The description')}),

    fixedHeading('storyHeading', 'Description section heading', 'Story Behind the box', 'story'),
    pageImg('storyImage', 'Description section image (2400 × 2070 px, PNG with no background)', 'story', {minW: 1600, minH: 1380, ratio: 1.16, tol: 0.16, cutout: true, label: 'the description image'}),
    ...card(1, 'The Challenge'), ...card(2, 'My Approach'), ...card(3, 'The Outcome'),
    defineField({name: 'moreCards', title: 'Card 4 and Card 5 (optional)', description: 'Click "Add item" to add a card, up to 5 cards in total.', type: 'array', group: 'page', fieldset: 'cardsMore',
      validation: (r) => r.max(2).warning('5 cards is the most the design takes.'),
      of: [defineArrayMember({type: 'object', name: 'card', components: {input: WithDelete}, fields: [
        defineField({name: 'heading', title: 'Card heading (6–18 characters)', type: 'string', validation: lenText(6, 18, 'The card heading')}),
        defineField({name: 'description', title: 'Card description (80–220 characters)', type: 'array', of: [richBlock], description: 'Just write the text. I pick the key words and make them bold (shown in white) when I check your draft.', validation: lenRich(80, 220, 'The card description')}),
      ], preview: {select: {title: 'heading'}}})]}),

    defineField({name: 'compareHeading', title: 'Heading', type: 'string', group: 'page', fieldset: 'compare', initialValue: 'Redesign Old vs new', validation: lenText(6, 28, 'The heading')}),
    defineField({name: 'compareOld', title: 'Old design (PNG with no background)', type: 'image', group: 'page', fieldset: 'compare', fields: [hiddenAlt], validation: imageCheck({minW: 600, minH: 900, cutout: true, label: 'the old design'})}),
    defineField({name: 'compareNew', title: 'New design (PNG with no background, same size as the old one)', type: 'image', group: 'page', fieldset: 'compare', fields: [hiddenAlt], validation: imageCheck({minW: 600, minH: 900, cutout: true, label: 'the new design'})}),
    defineField({name: 'betterPoints', title: 'Why it’s better (4 short points)', type: 'array', group: 'page', fieldset: 'compare', description: 'Make the key words bold: they light up on the page.',
      validation: (r) => r.max(4).warning('4 points is the most the design takes.'),
      of: [defineArrayMember({type: 'object', name: 'betterPoint', title: 'Point', components: {input: WithDelete}, fields: [
        defineField({name: 'text', title: 'Point (30–110 characters)', type: 'array', of: [richBlock], validation: lenRich(30, 110, 'The point')}),
      ], preview: {select: {text: 'text'}, prepare: ({text}: any) => ({title: plain(text) || 'Point'})}})]}),
    defineField({name: 'betterLast', title: 'Last line (optional, 60–160 characters)', type: 'array', of: [richBlock], group: 'page', fieldset: 'compare', validation: lenRich(60, 160, 'The last line')}),

    fixedHeading('processHeading', 'Process section heading', 'Process Sketch to shelf', 'process'),
    defineField({name: 'processImages', title: 'Sketches and real photos (up to 8)', type: 'array', group: 'page', fieldset: 'process',
      description: 'Click "Add item" for each picture. Any shape works, nothing is cropped. Drag to change the order: first sketch first, real photo last.',
      validation: (r) => r.max(8).warning('8 pictures is the most the design takes.'),
      of: [defineArrayMember({type: 'object', name: 'processPicture', title: 'Picture', components: {input: WithDelete}, fields: [
        defineField({name: 'image', title: 'Picture (1600 px or wider)', type: 'image', fields: [hiddenAlt], validation: imageCheck({minW: 1200, minH: 800, label: 'this picture'})}),
        defineField({name: 'caption', title: 'Small text under it (optional, up to 40 characters)', type: 'string', description: 'e.g. First sketch, Paper dummy, Final print', validation: maxText(40, 'The small text')}),
      ], preview: {select: {title: 'caption', media: 'image'}, prepare: ({title, media}: any) => ({title: title || 'Picture', media})}})]}),

    fixedHeading('outputHeading', 'Final section heading', 'Output The final render', 'final'),
    pageImg('render1', 'Final section image 1 (1560 × 2220 px)', 'final', RENDER),
    pageImg('render2', 'Final section image 2 (1560 × 2220 px)', 'final', RENDER),
    pageImg('render3', 'Final section image 3 (1560 × 2220 px)', 'final', RENDER),
    defineField({name: 'moreRenders', title: 'Final section images 4–6 (optional, 1560 × 2220 px each)', description: 'Click "Add item" to add an image, up to 6 images in total.', type: 'array', group: 'page', fieldset: 'final',
      validation: (r) => r.max(3).warning('6 images is the most the design takes.'),
      of: [defineArrayMember({type: 'image', options: {hotspot: true}, fields: [hiddenAlt], components: {input: WithDelete}, validation: imageCheck(RENDER)})]}),

    fixedHeading('moreHeading', 'More projects heading', 'Projects More to explore', 'more'),
    ...folder(1), ...folder(2),

    // filled in automatically; open only if you want to change them
    defineField({name: 'closeups', title: 'Close-up spots for the opening film', type: 'array', group: 'page', fieldset: 'advanced',
      description: 'Where the opening close-ups zoom in, as % across (x) and down (y) the hero image.',
      of: [defineArrayMember({type: 'object', name: 'spot', fields: [
        defineField({name: 'label', title: 'What it shows', type: 'string'}),
        defineField({name: 'x', title: 'Across (0–100 %)', type: 'number', validation: (r) => r.min(0).max(100)}),
        defineField({name: 'y', title: 'Down (0–100 %)', type: 'number', validation: (r) => r.min(0).max(100)}),
      ], preview: {select: {title: 'label', x: 'x', y: 'y'}, prepare: ({title, x, y}: any) => ({title: title || 'Spot', subtitle: `${x ?? '?'}% across, ${y ?? '?'}% down`})}})]}),
    defineField({name: 'seo', title: 'Google & sharing', type: 'object', group: 'page', fieldset: 'advanced',
      description: 'Empty = the hero heading, hero description and hero image are used.', fields: [
        defineField({name: 'title', title: 'Google title', type: 'string', validation: maxText(60, 'The Google title')}),
        defineField({name: 'description', title: 'Google summary', type: 'text', rows: 2, validation: maxText(155, 'The summary')}),
        defineField({name: 'image', title: 'Share picture', type: 'image'}),
      ]}),
  ].map((f: any) => ({...f, components: f.group === 'page' && f.fieldset !== 'advanced' ? {...(f.components || {}), input: WithDelete} : f.components})),
  preview: {select: {title: 'showcaseTitle', media: 'showcaseImage', ready: 'heroHeading', slug: 'slug.current'},
    prepare: ({title, media, ready, slug}: any) => ({title, media, subtitle: ready ? (slug ? `/${slug}` : 'Has a page') : 'Coming soon (no Hero section heading yet)'})},
})
