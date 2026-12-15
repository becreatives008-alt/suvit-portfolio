// Limits from "Content sizes" (measured from the approved design). Breaking one only WARNS:
// the content still saves as a draft, and it is checked before it is published.
import type {Rule, ValidationContext} from 'sanity'

export const maxText = (max: number, what = 'This') => (rule: Rule) =>
  rule.custom((v: unknown) => {
    if (typeof v !== 'string' || !v) return true
    return v.length <= max ? true : `${what} is ${v.length} letters. The design fits up to ${max}; it will be shrunk to fit and checked before publishing.`
  }).warning()

export const oneWord = (rule: Rule) =>
  rule.custom((v: unknown) => (typeof v === 'string' && /\s/.test(v.trim()) ? 'Use one word here.' : true)).warning()

type ImgSpec = {minW: number; minH: number; ratio?: number; tol?: number; cutout?: boolean; label: string}
export const imageCheck = (spec: ImgSpec) => (rule: Rule) =>
  rule.custom(async (value: any, context: ValidationContext) => {
    const ref = value?.asset?._ref
    if (!ref) return true
    const client = context.getClient({apiVersion: '2024-01-01'})
    const a = await client.fetch(`*[_id == $id][0]{metadata{dimensions, hasAlpha}, mimeType}`, {id: ref})
    const d = a?.metadata?.dimensions
    if (!d) return true
    const issues: string[] = []
    if (d.width < spec.minW || d.height < spec.minH) issues.push(`it is ${d.width} × ${d.height} px; ${spec.label} should be at least ${spec.minW} × ${spec.minH} px`)
    if (spec.ratio) {
      const r = d.width / d.height, tol = spec.tol ?? 0.08
      if (Math.abs(r - spec.ratio) / spec.ratio > tol) issues.push(`its shape (${r.toFixed(2)} : 1) is far from the design's ${spec.ratio.toFixed(2)} : 1, so a lot would be cropped`)
    }
    if (spec.cutout && a?.metadata && a.metadata.hasAlpha === false) issues.push('it has no transparent background; use a PNG of the box alone, without background or shadow')
    return issues.length ? `Check this picture: ${issues.join('; ')}.` : true
  }).warning()

export const hex = (rule: Rule) =>
  rule.custom((v: unknown) => (!v || /^#[0-9a-fA-F]{6}$/.test(String(v)) ? true : 'Use a colour code like #d9467f.'))

export const altField = {
  name: 'alt', title: 'Alt text (what the picture shows)', type: 'string',
  description: 'Read aloud by screen readers and used by Google. Written for you; edit if you like.',
  validation: maxText(160, 'Alt text'),
}
