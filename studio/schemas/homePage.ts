import {defineType, defineField, defineArrayMember} from 'sanity'
import {maxText, imageCheck, altField} from './rules'

const entry = defineArrayMember({type: 'object', name: 'entry', fields: [
  defineField({name: 'title', title: 'Job or course name', type: 'string', validation: maxText(32, 'The name')}),
  defineField({name: 'place', title: 'Company or college and city', type: 'string', validation: maxText(48, 'This')}),
  defineField({name: 'dates', title: 'Dates', type: 'string', validation: maxText(22, 'The dates')}),
], preview: {select: {title: 'title', subtitle: 'place'}}})

export default defineType({
  name: 'homePage', title: 'Main page', type: 'document',
  groups: [{name: 'hero', title: 'Press Enter', default: true}, {name: 'about', title: 'About'}, {name: 'showcase', title: 'Showcase'}, {name: 'connect', title: "Let's Connect"}, {name: 'footer', title: 'Footer'}],
  fields: [
    defineField({name: 'heroHeadline', title: 'First big headline', type: 'string', group: 'hero', description: 'Two short sentences, e.g. "Press Enter. Let\'s Create."', validation: maxText(30, 'The headline')}),
    defineField({name: 'heroRedWords', title: 'Words in red', type: 'array', of: [{type: 'string'}], group: 'hero', description: 'Copy them exactly as in the headline, e.g. Enter.'}),
    defineField({name: 'heroSub', title: 'Small line under the headline', type: 'text', rows: 2, group: 'hero', validation: maxText(100, 'This line')}),

    defineField({name: 'aboutName', title: 'Your name line', type: 'string', group: 'about', validation: maxText(24, 'The name line')}),
    defineField({name: 'aboutNameRed', title: 'Words in red', type: 'array', of: [{type: 'string'}], group: 'about'}),
    defineField({name: 'aboutText', title: 'About you paragraph', type: 'text', rows: 6, group: 'about', validation: maxText(340, 'The paragraph')}),
    defineField({name: 'skillsLabel', title: 'Skills label', type: 'string', group: 'about', validation: maxText(20, 'The label')}),
    defineField({name: 'skills', title: 'Software icons (up to 4)', type: 'array', group: 'about', validation: (r) => r.max(4).warning('The design has 4 icon spots.'),
      of: [defineArrayMember({type: 'image', fields: [defineField({name: 'name', title: 'Software name', type: 'string'})], validation: imageCheck({minW: 256, minH: 256, ratio: 1, tol: 0.1, label: 'each icon'})})]}),
    defineField({name: 'character', title: 'Your illustrated character', type: 'image', group: 'about', fields: [altField], validation: imageCheck({minW: 535, minH: 1600, ratio: 0.33, tol: 0.12, cutout: true, label: 'the character'})}),
    defineField({name: 'experienceTitle', title: 'Work heading', type: 'string', group: 'about'}),
    defineField({name: 'experience', title: 'Work (up to 3)', type: 'array', group: 'about', of: [entry], validation: (r) => r.max(3).warning('Up to 3 fit the design.')}),
    defineField({name: 'educationTitle', title: 'Study heading', type: 'string', group: 'about'}),
    defineField({name: 'education', title: 'Study (up to 3)', type: 'array', group: 'about', of: [entry], validation: (r) => r.max(3).warning('Up to 3 fit the design.')}),

    defineField({name: 'showcaseButton', title: 'Button text', type: 'string', group: 'showcase', validation: maxText(12, 'The button text')}),
    defineField({name: 'featured', title: 'The 3 projects on the iPad', type: 'array', group: 'showcase', of: [{type: 'reference', to: [{type: 'project'}]}],
      description: 'Pick exactly 3. Their order here is the order on the iPad.',
      validation: (r) => [r.max(3).error('Showcase shows exactly 3 projects.'), r.min(3).warning('Pick 3 projects.'), r.unique()]}),

    defineField({name: 'connectEmail', title: 'Email address', description: 'Messages from the Let\u2019s Connect form are sent to this address. Also set the same address in Netlify (Forms, Notifications).', type: 'string', group: 'connect', validation: (r: any) => r.required().email().error('Enter a full email address, like name@gmail.com')}),
    defineField({name: 'connectReply', title: 'Message shown after sending', description: 'The thank-you line visitors see once their message is sent.', type: 'string', group: 'connect', validation: maxText(90, 'This message')}),
    defineField({name: 'footerKicker', title: 'Small line above the title', type: 'string', group: 'footer', validation: maxText(24, 'This line')}),
    defineField({name: 'footerTitle1', title: 'Big title, line 1', type: 'string', group: 'footer', validation: maxText(16, 'Line 1')}),
    defineField({name: 'footerTitle2', title: 'Big title, line 2 (in red)', type: 'string', group: 'footer', validation: maxText(12, 'Line 2')}),
    defineField({name: 'footerSub', title: 'Small line under the title', type: 'string', group: 'footer', validation: maxText(60, 'This line')}),
    defineField({name: 'footerBehance', title: 'Behance link', description: 'Opens when someone clicks the Behance icon in the footer. Leave empty to keep the icon without a link.', type: 'url', group: 'footer', validation: (r: any) => r.uri({scheme: ['https']}).error('Start the link with https://')}),
    defineField({name: 'footerLinkedin', title: 'LinkedIn link', description: 'Opens when someone clicks the LinkedIn icon in the footer.', type: 'url', group: 'footer', validation: (r: any) => r.uri({scheme: ['https']}).error('Start the link with https://')}),
    defineField({name: 'footerInstagram', title: 'Instagram link', description: 'Opens when someone clicks the Instagram icon in the footer.', type: 'url', group: 'footer', validation: (r: any) => r.uri({scheme: ['https']}).error('Start the link with https://')}),
  ],
  preview: {prepare: () => ({title: 'Main page'})},
})
