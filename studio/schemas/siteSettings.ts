import {defineType, defineField} from 'sanity'
import {maxText, oneWord} from './rules'
const url = (r: any) => r.uri({scheme: ['https']})
export default defineType({
  name: 'siteSettings', title: 'Site settings', type: 'document',
  groups: [{name: 'general', title: 'General', default: true}, {name: 'headings', title: 'Project page headings'}],
  fields: [
    defineField({name: 'email', hidden: true, title: 'Contact email', type: 'string', group: 'general', validation: (r) => r.email()}),
    defineField({name: 'behance', hidden: true, group: 'general', title: 'Behance link', type: 'url', validation: url}),
    defineField({name: 'linkedin', hidden: true, group: 'general', title: 'LinkedIn link', type: 'url', validation: url}),
    defineField({name: 'instagram', hidden: true, group: 'general', title: 'Instagram link', type: 'url', validation: url}),
    defineField({name: 'aboutPath', group: 'general', title: 'Address of the About section', type: 'slug', initialValue: {current: 'about-me'}}),
    defineField({name: 'showcasePath', group: 'general', title: 'Address of the Showcase section', type: 'slug', initialValue: {current: 'showcase'}}),
    defineField({name: 'connectPath', group: 'general', title: 'Address of Let\'s Connect', type: 'slug', initialValue: {current: 'lets-connect'}}),
    defineField({name: 'siteTitle', group: 'general', title: 'Google title of the main page', type: 'string'}),
    defineField({name: 'siteDescription', group: 'general', title: 'Google summary of the main page', type: 'text', rows: 2}),
    defineField({name: 'shareImage', group: 'general', title: 'Share picture of the main page', type: 'image'}),
    ...(['story', 'output', 'more'] as const).map((k) => defineField({
      name: k + 'Heading', group: 'headings', type: 'object',
      title: {story: 'Story section heading', output: 'Final pictures heading', more: 'More projects heading'}[k],
      description: 'The same on every project page.',
      fields: [
        defineField({name: 'big', title: 'Big grey word', type: 'string', validation: (r) => [maxText(8, 'The big word')(r), oneWord(r)]}),
        defineField({name: 'line', title: 'White line over it', type: 'string', validation: maxText(18, 'The white line')}),
      ]})),
    defineField({name: 'outputHint', title: 'Hint under the final pictures heading', type: 'string', group: 'headings', validation: maxText(40, 'The hint')}),
  ],
  preview: {prepare: () => ({title: 'Site settings'})},
})
