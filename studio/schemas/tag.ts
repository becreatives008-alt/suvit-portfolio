import {defineType, defineField} from 'sanity'

// A project type (Packaging, Branding ...). Each one becomes a filter button on the All projects page.
export default defineType({
  name: 'tag', title: 'Project tag', type: 'document',
  fields: [
    defineField({name: 'title', title: 'Tag name (for example: Packaging)', type: 'string',
      validation: (r) => r.required().max(20).error('Give the tag a name of up to 20 characters')}),
  ],
  preview: {select: {title: 'title'}},
})
