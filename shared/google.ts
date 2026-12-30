import type { Card, CardType } from './types.ts'
export interface Place { id: string; title: string; type: string; rating?: number; reviews?: number; address?: string; photo?: string }
export interface GReview { id: string; text: string; stars: number; when?: string; author?: string; authorUrl?: string; url?: string; place: string; kind: string; address?: string; reply?: string; photo?: string; face?: string }
/** Google serves thumbnails at any size: ask for one big enough for a TV. */
const sized = (u: unknown, w: number, h: number) => typeof u === 'string' && /^https:\/\/[a-z0-9-]+\.(googleusercontent|ggpht)\.com\//i.test(u) ? u.replace(/=[^=/]*$/, '') + `=w${w}-h${h}-k-no` : undefined
const text = (x: any) => String(x?.extracted_snippet?.original ?? x?.snippet ?? '').trim()
export function parsePlaces(j: any): Place[] {
  const all = j?.local_results ?? (j?.place_results ? [j.place_results] : [])
  return all.filter((p: any) => p.data_id || p.place_id).map((p: any) => ({ id: p.data_id ?? p.place_id, title: p.title ?? 'Somewhere', type: [].concat(p.type ?? p.types ?? 'place')[0] ?? 'place', rating: p.rating, reviews: p.reviews, address: p.address, photo: sized(p.thumbnail, 800, 520) }))
}
export function parseReviews(j: any, place: Partial<Place>, maxStars: number): GReview[] {
  const info = j?.place_info ?? {}
  return (j?.reviews ?? []).map((r: any, i: number): GReview => ({ id: String(r.review_id ?? `${place.id}-${i}`), text: text(r), stars: Number(r.rating), when: r.date, author: r.user?.name, authorUrl: r.user?.link, url: r.link,
    place: String(place.title ?? info.title ?? 'Somewhere'), kind: String(place.type ?? info.type ?? 'place'), address: place.address ?? info.address, reply: text(r.response) || undefined,
    photo: place.photo ?? sized(typeof r.images?.[0] === 'string' ? r.images[0] : r.images?.[0]?.thumbnail, 800, 520), face: sized(r.user?.thumbnail, 160, 160) }))
    .filter((r: GReview) => r.text.length >= 15 && r.stars <= maxStars)
}
const STOP = new Set('about above after again against also although always another around because been before being below between both cannot could does doing down during each even ever every from further have having here hers himself however into itself just least less like made make many more most much must never only other ours over quite rather really said same seem should since some still such than that their them then there these they this those though through told under until very want were what when where which while will with without would your yours went came come back given gave place time people star stars review'.split(' '))
export const words = (t: string) => t.split(/(\s+)/)
const bare = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
/** Shorten to whole sentences so a card fits on the big screen. */
export function snippet(t: string, max = 220) {
  t = t.replace(/\s+/g, ' ').trim(); if (t.length <= max) return t
  let out = ''; for (const s of t.match(/[^.!?]+[.!?]*\s*/g) ?? [t]) { if ((out + s).length > max) break; out += s }
  return out.trim() || t.slice(0, max).replace(/\s\S*$/, '') + '...'
}
const hidePlace = (t: string, place: string) => { for (const w of place.split(/\s+/).map(bare).filter(w => w.length > 3)) t = t.replace(new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), '[name]'); return t.replace(/\[name\](?:\s+(?:(?:the|of|and|&)\s+)?\[name\])+/g, '[name]') }
/** Best guess at the funniest word to hide: a long, uncommon word, preferably late in the review. */
export function suggestBlank(t: string): number {
  const ws = words(t); let best = -1, top = -1
  ws.forEach((w, i) => { const b = bare(w).toLowerCase(); if (b.length < 4 || STOP.has(b) || /ly$/.test(b)) return; const s = Math.min(b.length, 9) + (i / ws.length) * 3; if (s > top) { top = s; best = i } })
  return best
}
export function makeCard(r: GReview, type: CardType, blankAt?: number[]): Card {
  const text = snippet(r.text), what = /^[aeiou]/i.test(r.kind) ? `An ${r.kind.toLowerCase()}` : `A ${r.kind.toLowerCase()}`
  const source = { kind: 'google' as const, author: r.author, face: r.face, authorUrl: r.authorUrl, place: r.place, url: r.url, stars: r.stars, full: r.text.slice(0, 1500), when: r.when }
  const id = `g-${type}-${r.id}`.replace(/[^\w-]/g, '').slice(-40)
  if (type === 'blank') {
    const ws = words(hidePlace(text, r.place)), at = blankAt?.length ? [...blankAt].sort((a, b) => a - b) : [suggestBlank(ws.join(''))]
    const first = Math.max(0, at[0]!), last = Math.max(0, at[at.length - 1]!)
    const answer = ws.slice(first, last + 1).join('').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    const tail = ws[last]!.match(/[^\p{L}\p{N}]+$/u)?.[0] ?? ''
    return { id, type, prompt: ws.slice(0, first).join('') + '____' + tail + ws.slice(last + 1).join(''), answer, context: what, photo: r.photo, source }
  }
  // The length limit players get also applies to the real answer, or its size would give it away.
  if (type === 'manager') return { id, type, prompt: hidePlace(text, r.place), answer: hidePlace(snippet(r.reply ?? '', 200), r.place), context: what, photo: r.photo, source }
  if (type === 'write') return { id, type, prompt: what, answer: hidePlace(snippet(r.text, 200), r.place), photo: r.photo, source }
  return { id, type: 'reviewed', prompt: hidePlace(text, r.place), answer: r.kind.toLowerCase(), photo: r.photo, source }
}
