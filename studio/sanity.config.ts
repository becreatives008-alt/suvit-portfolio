import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import project from './schemas/project'
import homePage from './schemas/homePage'
import siteSettings from './schemas/siteSettings'
import tag from './schemas/tag'
import {useClient} from 'sanity'
import type {DocumentActionComponent} from 'sanity'

const SITE = 'https://suvit-portfolio.netlify.app'
const singletons = new Set(['homePage', 'siteSettings'])

export default defineConfig({
  name: 'default', title: 'Suvit Dashora — Portfolio',
  projectId: '6g3io49l', dataset: 'production',
  plugins: [structureTool({
    structure: (S) => S.list().title('Content').items([
      S.listItem().title('Main page').id('homePage').child(S.document().schemaType('homePage').documentId('homePage')),
      S.documentTypeListItem('project').title('Projects'),
      S.documentTypeListItem('tag').title('Project tags'),
      S.divider(),
      S.listItem().title('Site settings').id('siteSettings').child(S.document().schemaType('siteSettings').documentId('siteSettings')),
    ]),
  })],
  schema: {
    types: [project, homePage, siteSettings, tag],
    templates: (t) => t.filter(({schemaType}) => !singletons.has(schemaType)),
  },
  document: {
    // "Open preview": the real page with this draft in it (only for you, needs your preview key the first time)
    productionUrl: async (prev, {document}) => {
      if (document._type === 'project') return `${SITE}/preview.html?type=project&id=${document._id.replace(/^drafts\./, '')}`
      if (document._type === 'homePage') return `${SITE}/preview.html?type=home`
      return prev
    },
    actions: (prev, {schemaType}) => {
      if (singletons.has(schemaType)) return prev.filter(({action}) => !['delete', 'duplicate', 'unpublish'].includes(action as string))
      if (schemaType === 'project') return prev.map((a) => (a.action === 'publish' ? keepOldAddress(a) : a))
      return prev
    },
  },
})

// When a project's page address changes, remember the old one so the site keeps forwarding it.
function keepOldAddress(original: DocumentActionComponent): DocumentActionComponent {
  const Wrapped: DocumentActionComponent = (props) => {
    const client = useClient({apiVersion: '2024-01-01'})
    const base = original(props)
    if (!base) return base
    return {...base, onHandle: async () => {
      const oldSlug = (props.published as any)?.slug?.current, newSlug = (props.draft as any)?.slug?.current
      if (props.draft && oldSlug && newSlug && oldSlug !== newSlug) {
        const list = Array.from(new Set([...(((props.draft as any).oldSlugs) || []), oldSlug])).filter((x) => x !== newSlug)
        await client.patch(props.draft._id).set({oldSlugs: list}).commit()
      }
      base.onHandle && base.onHandle()
    }}
  }
  Wrapped.action = original.action
  return Wrapped
}
