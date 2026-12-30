import type { Bluff, Card, CardType, Item, Karen, KarenSettings, Look, Option, Player, Room, RoundPts, Stage } from './types.ts'
import { CARD_TYPES, CONTROL, DEFAULTS, FIELDS, FX, LOOK, LOOK_FIELDS } from './types.ts'

export class GameError extends Error {}
const fail = (m: string): never => { throw new GameError(m) }
export const uid = (n = 10) => { const a = crypto.getRandomValues(new Uint8Array(n)); return Array.from(a, b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('') }
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
export const shuffle = <T,>(a: T[]): T[] => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j]!, r[i]!] } return r }
const str = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, max)

/* ---------- text ---------- */
export const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(a|an|the|some|my|your|their)\b/g, ' ').replace(/\s+/g, ' ').trim()
function distance(a: string, b: string) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j]! + 1, c[j - 1]! + 1, p[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c }
  return p[b.length]!
}
export function sameAnswer(a: string, b: string) {
  const x = norm(a), y = norm(b)
  if (!x || !y) return a.trim().toLowerCase() === b.trim().toLowerCase()
  if (x === y || x.replace(/e?s\b/g, '') === y.replace(/e?s\b/g, '')) return true
  const n = Math.max(x.length, y.length)
  return n >= 6 && distance(x, y) <= Math.min(3, Math.floor(n / 8))
}
const RUDE = /\b(\w*fuck\w*|\w*shit\w*|cunts?|wank\w*|twats?|bastards?|bitch\w*|pricks?|dickheads?|bollocks|arseholes?|assholes?|cocks?|slags?|sluts?|whores?)\b/gi
const mask = (w: string) => w[0] + '*'.repeat(w.length - 1)
export const clean = (s: string, on: boolean, extra = '') => {
  const list = extra.split(/[,\n]/).map(x => x.trim()).filter(x => x.length > 1).slice(0, 70).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (list.length) s = s.replace(new RegExp(`(?<![\\p{L}\\p{N}])(${list.join('|')})(?![\\p{L}\\p{N}])`, 'giu'), mask)
  return on ? s.replace(RUDE, mask) : s
}
const MILD = 'bloody,crap,crappy,arse,arses,damn,bugger,buggered,piss,pissed,hell,sod,sodding,knackers'
/** Extra words to star out tonight, including mild swearing when the host turns that off. */
export const bad = (r: Room) => r.control.mild ? r.control.words : MILD + ',' + r.control.words
/** Same capitals and endings for everyone, so typing style never gives the real answer away. */
export const tidy = (s: string, t: CardType, on: boolean) => { if (!on) return s; s = s.replace(/\s+/g, ' ').trim(); if (t === 'reviewed' || t === 'blank') s = s.replace(/^["'“]+|["'”.,;]+$/g, '').trim() || s; return s.charAt(0).toUpperCase() + s.slice(1) }

/* ---------- setup ---------- */
export function sanitizeSettings(s: Partial<KarenSettings> | undefined): KarenSettings {
  const out: any = { ...DEFAULTS }
  for (const f of FIELDS) {
    const v = (s as any)?.[f.key]; if (v === undefined) continue
    if (f.options) { if (f.options.some(o => o[0] === v)) out[f.key] = v }
    else if (typeof DEFAULTS[f.key] === 'boolean') out[f.key] = !!v
    else if (Number.isFinite(+v)) out[f.key] = Math.min(f.max!, Math.max(f.min!, Math.round(+v)))
  }
  if (out.finishStars >= out.startStars) out.finishStars = out.startStars - 1
  return out
}
export function sanitizeLook(l: any, base: Look = LOOK): Look {
  const out: any = { ...base }
  for (const f of LOOK_FIELDS) { const v = l?.[f.key]; if (v === undefined) continue
    if (f.colour) { if (/^#[0-9a-f]{6}$/i.test(v)) out[f.key] = v } else if (f.options) { if (f.options.some(o => o[0] === v)) out[f.key] = v }
    else if (typeof LOOK[f.key] === 'boolean') out[f.key] = !!v; else out[f.key] = str(v, f.long ? 140 : 40) || LOOK[f.key] }
  return out
}
export function sanitizeItem(i: any): Item {
  const base = { id: str(i?.id, 20) || uid(6), title: str(i?.title, 60) }
  if (i?.kind === 'slide') return { ...base, kind: 'slide', title: base.title || 'Back soon', text: str(i.text, 300), secs: Math.min(3600, Math.max(0, +i.secs || 0)) }
  return { ...base, kind: 'karen', title: base.title || 'Karen', settings: sanitizeSettings(i?.settings) }
}
/** Our own place photos, or ones hosted by Google. */
const PHOTO = /^(\/places\/[a-z]+\.jpg|https:\/\/[a-z0-9-]+\.(googleusercontent|ggpht)\.com\/[\w\-./=%]+)$/i
export function sanitizeCard(c: any): Card {
  const type: CardType = CARD_TYPES.includes(c?.type) ? c.type : fail('Choose a card type')
  const prompt = str(c.prompt, 700), answer = str(c.answer, 400)
  if (!prompt || !answer) fail('A card needs both a prompt and a real answer')
  if (type === 'blank' && !prompt.includes('____')) fail('Mark the gap with ____ (four underscores)')
  const s = c.source ?? {}, pic = (u: unknown) => PHOTO.test(String(u)) && String(u).length < 600 ? String(u) : undefined, link = (u: unknown) => /^https:\/\//.test(String(u)) ? str(u, 500) : undefined
  return { id: str(c.id, 40) || uid(), type, prompt, answer, context: str(c.context, 160) || undefined, photo: pic(c.photo),
    source: { kind: s.kind === 'google' ? 'google' : 'custom', author: str(s.author, 80) || undefined, face: pic(s.face), authorUrl: link(s.authorUrl), place: str(s.place, 120) || undefined, url: link(s.url), stars: +s.stars || undefined, full: str(s.full, 1500) || undefined, when: str(s.when, 40) || undefined } }
}
export function newRoom(code: string, title: string, playlist: any[], look?: any): Room {
  return { id: uid(16), code, topic: 'pb-' + uid(24), screenToken: uid(28), title: str(title, 60) || 'Games night', createdAt: Date.now(), stage: 'lobby', players: {}, locked: false,
    playlist: playlist.slice(0, 40).map(sanitizeItem), itemIndex: -1, pool: [], used: [], timer: null, game: null, totals: {},
    screen: { mode: 'auto', text: '', volume: 0.7, scale: 1, showCode: true }, devices: { mode: 'auto', text: '' }, look: sanitizeLook(look), control: { ...CONTROL }, log: [], fx: { n: 0, kind: '', text: '' } }
}

/* ---------- queue planning ---------- */
const countOf = (s: KarenSettings, t: CardType) => ({ reviewed: s.nReviewed, blank: s.nBlank, write: s.nWrite, manager: s.nManager })[t]
function plan(s: KarenSettings, done: CardType[]): CardType[] {
  const left = CARD_TYPES.map(t => ({ t, n: Math.max(0, countOf(s, t) - done.filter(d => d === t).length) }))
  if (s.order === 'blocks') return left.flatMap(l => Array(l.n).fill(l.t))
  if (s.order === 'shuffle') return shuffle(left.flatMap(l => Array(l.n).fill(l.t)))
  const slots = left.flatMap((l, k) => Array.from({ length: l.n }, (_, i) => ({ t: l.t, at: (i + 0.5) / l.n + k * 0.001 })))
  return slots.sort((a, b) => a.at - b.at).map(x => x.t)
}
function draw(r: Room, deck: Card[], type: CardType, src: KarenSettings['source'], taken: Set<string>) {
  const ok = (c: Card) => c.type === type && !taken.has(c.id) && (src === 'all' || (src === 'real' ? c.source.kind !== 'original' : c.source.kind === src))
  // Tonight's cards first, then real reviews from the library, then the starter deck.
  const lib = shuffle(deck.filter(ok)), pick = r.pool.find(ok) ?? lib.find(c => c.source.kind !== 'original') ?? lib[0]
  if (pick) taken.add(pick.id)
  return pick
}
function fillQueue(r: Room, deck: Card[], keep: number) {
  const g = r.game!, s = g.settings
  g.queue = g.queue.slice(0, keep)
  const taken = new Set([...r.used, ...g.queue.map(c => c.id)])
  let types = plan(s, g.queue.map(c => c.type))
  if (s.endMode === 'stars') {
    const all = plan(s, []); if (!all.length) return
    while (g.queue.length + types.length < Math.max(60, keep + 20)) types = types.concat(all)
  }
  // Only once every fresh card is gone do cards from earlier tonight come round again.
  const inGame = new Set(g.queue.map(c => c.id))
  for (const t of types) { const c = draw(r, deck, t, s.source, taken) ?? draw(r, deck, t, s.source, inGame); if (c) { inGame.add(c.id); g.queue.push(clone(c)) } }
}

/* ---------- queries ---------- */
export const active = (r: Room): Player[] => Object.values(r.players).filter(p => !p.away).sort((a, b) => a.joinedAt - b.joinedAt)
export const writers = (r: Room) => active(r).filter(p => p.id !== r.game?.readerId && (!r.game?.sudden || r.game.sudden.includes(p.id)))
export const voters = (r: Room) => writers(r).filter(p => !r.game!.wroteReal.includes(p.id))
export const card = (r: Room) => r.game?.queue[r.game.round]
export const starsOf = (g: Karen, id: string) => Math.max(g.settings.finishStars, g.settings.startStars - Math.floor(Math.max(0, g.scores[id] ?? 0) / g.settings.pointsPerStar))
const winPoints = (s: KarenSettings) => (s.startStars - s.finishStars) * s.pointsPerStar
const reached = (r: Room) => r.game!.settings.endMode === 'rounds' ? [] : Object.keys(r.players).filter(id => (r.game!.scores[id] ?? 0) >= winPoints(r.game!.settings))
const isWon = (r: Room) => reached(r).length > 0
const best = (ids: string[], f: (id: string) => number) => { const top = Math.max(...ids.map(f)); return ids.filter(i => f(i) === top) }
function contenders(r: Room): string[] {
  const g = r.game!, ids = Object.keys(r.players), pts = (i: string) => g.scores[i] ?? 0
  const alive = g.sudden?.filter(i => r.players[i])
  if (alive?.length) return best(alive, i => g.roundPts[i]?.total ?? 0)
  const won = reached(r)
  if (won.length) return g.settings.tieRule === 'highest' ? best(won, pts) : won
  return ids.some(i => pts(i) > 0) ? best(ids, pts) : []
}
const isOver = (r: Room) => !!r.game!.sudden || isWon(r) || !hasNextRound(r)
const goesSudden = (r: Room) => isOver(r) && r.game!.settings.tieRule === 'sudden' && contenders(r).length > 1 && r.game!.played < 200
const hasNextRound = (r: Room) => r.game!.round + 1 < r.game!.queue.length
export function nextLabel(r: Room): string {
  const g = r.game
  switch (r.stage) {
    case 'lobby': return r.playlist.length ? `Start: ${r.playlist[0]!.title}` : 'Add a game first'
    case 'rules': return 'Start round 1'
    case 'pick': return 'Pick a category for me'
    case 'category': return 'Show the card'
    case 'present': return g!.revealStep < g!.options.length - 1 ? 'Read the next answer' : 'Open voting'
    case 'read': return 'Start writing'
    case 'write': return g!.settings.moderate ? 'Stop writing and check answers' : 'Stop writing and show answers'
    case 'moderate': return g!.settings.presentMode === 'one' ? 'Read out the answers' : 'Open voting'
    case 'vote': return 'Close voting and reveal'
    case 'reveal': return g!.revealStep < g!.options.length - 1 ? (g!.revealStep === g!.options.length - 2 ? 'Reveal the real one' : 'Next answer') : 'Show scores'
    case 'scores': return goesSudden(r) ? 'Sudden death' : isOver(r) ? 'Show the winner' : `Round ${g!.round + 2}`
    case 'final': if (g && g.revealStep < lastFinal(g)) return g.revealStep === 0 ? 'Show the leaderboard' : 'Show the awards'
    default: { const n = r.playlist[r.itemIndex + 1]; return n ? `Next: ${n.title}` : r.stage === 'done' ? 'Night finished' : 'Finish the night' }
  }
}

/* ---------- transitions ---------- */
const lastFinal = (g: Karen) => g.settings.awards ? 2 : 1
function clock(r: Room, secs: number, now: number) { secs = Math.round(secs * r.control.speed * 10) / 10; r.timer = secs > 0 ? { endsAt: now + secs * 1000, left: secs * 1000, total: secs * 1000 } : null }
const autoSecs = (r: Room, secs: number) => r.game!.settings.autoAdvance ? secs : 0
function openItem(r: Room, i: number, deck: Card[], now: number) {
  const it = r.playlist[i]
  r.timer = null; r.screen.mode = 'auto'; r.devices.mode = 'auto'
  if (!it) { r.itemIndex = r.playlist.length; r.stage = 'done'; return }
  r.itemIndex = i
  if (it.kind === 'slide') { r.game = null; r.stage = 'slide'; clock(r, it.secs ?? 0, now); return }
  r.game = { settings: sanitizeSettings(it.settings), queue: [], round: -1, readerId: null, answers: {}, drafts: {}, votes: {}, options: [], wroteReal: [], revealStep: -1, scores: {}, roundPts: {}, winners: [], plays: 0, stats: {}, bluffs: [], unanimous: [], before: null, planted: [], mult: 1, sudden: null, played: 0 }
  fillQueue(r, deck, 0)
  if (!r.game.queue.length) fail('No cards match these settings. Add cards or change "Cards come from".')
  r.stage = 'rules'; clock(r, autoSecs(r, r.game.settings.rulesSecs), now)
}
function openRound(r: Room, i: number, now: number) {
  const g = r.game!
  if (!g.queue[i]) return finish(r)
  g.round = i; g.answers = {}; g.drafts = {}; g.votes = {}; g.options = []; g.wroteReal = []; g.revealStep = -1; g.roundPts = {}; g.planted = []; g.before = null
  g.mult = g.settings.doubleLast && g.settings.endMode !== 'stars' && i === g.queue.length - 1 ? 2 : 1
  const ps = active(r)
  g.readerId = !g.sudden && g.settings.reader === 'rotate' && ps.length > 2 ? ps[g.plays % ps.length]!.id : null
  g.plays++; g.played++
  if (g.settings.order === 'choose') { r.stage = 'pick'; r.timer = null; return }
  openCard(r, now)
}
function openCard(r: Room, now: number) {
  const g = r.game!, id = card(r)!.id; if (!r.used.includes(id)) r.used.push(id)
  if (g.settings.categorySecs > 0) { r.stage = 'category'; return clock(r, autoSecs(r, g.settings.categorySecs), now) }
  openRead(r, now)
}
function openRead(r: Room, now: number) {
  const g = r.game!
  if (g.settings.readSecs > 0 || g.readerId) { r.stage = 'read'; clock(r, g.readerId ? 0 : autoSecs(r, g.settings.readSecs), now) } else openWrite(r, now)
}
function openWrite(r: Room, now: number) {
  const s = r.game!.settings
  r.stage = 'write'; clock(r, { reviewed: s.reviewedSecs, blank: s.blankSecs, write: s.writeSecs, manager: s.managerSecs }[card(r)!.type], now)
}
export function buildOptions(r: Room, deck: Card[]) {
  const g = r.game!, c = card(r)!, s = g.settings
  for (const p of writers(r)) if (!g.answers[p.id] && g.drafts[p.id]?.trim()) g.answers[p.id] = clean(str(g.drafts[p.id], s.maxAnswer), s.family, bad(r))
  const opts: Option[] = [{ id: uid(6), text: tidy(clean(c.answer, s.family, bad(r)), c.type, s.tidy), authors: [], real: true }]
  const alike = (a: string, b: string) => s.match === 'smart' ? sameAnswer(a, b) : s.match === 'exact' && norm(a) === norm(b)
  g.wroteReal = []
  for (const [pid, raw] of Object.entries(g.answers)) {
    if (!r.players[pid] || pid === g.readerId) continue
    const text = tidy(raw, c.type, s.tidy)
    // An exact copy of the real answer always counts, or the real one would appear twice.
    if (norm(text) === norm(c.answer) || alike(text, c.answer)) { g.wroteReal.push(pid); continue }
    const same = opts.find(o => !o.real && alike(o.text, text))
    if (same) same.authors.push(pid); else opts.push({ id: uid(6), text, authors: [pid] })
  }
  for (const t of g.planted) opts.push({ id: uid(6), text: tidy(t, c.type, s.tidy), authors: [], decoy: true })
  for (const d of shuffle(deck.filter(x => x.type === c.type && x.id !== c.id && x.source.kind !== 'google'))) {
    if (opts.length >= s.minOptions) break
    if (!opts.some(o => sameAnswer(o.text, d.answer))) opts.push({ id: uid(6), text: tidy(d.answer, c.type, s.tidy), authors: [], decoy: true })
  }
  g.options = shuffle(opts)
}
function openPresent(r: Room, now: number) {
  const g = r.game!; if (g.settings.presentMode === 'all') return openVote(r, now)
  r.stage = 'present'; g.revealStep = 0; clock(r, g.readerId ? 0 : autoSecs(r, g.settings.presentSecs), now)
}
function openVote(r: Room, now: number) {
  r.game!.revealStep = -1
  r.stage = 'vote'; r.game!.votes = {}; clock(r, r.game!.settings.voteSecs, now)
  if (!voters(r).length) openReveal(r, now)
}
function openReveal(r: Room, now: number) {
  const g = r.game!, n = (o: Option) => Object.values(g.votes).filter(v => v === o.id).length
  // Least popular fakes first, the real answer always last.
  g.options = [...g.options].sort((a, b) => Number(!!a.real) - Number(!!b.real) || n(a) - n(b))
  g.revealStep = 0; r.stage = 'reveal'; clock(r, autoSecs(r, g.settings.revealSecs), now)
}
const votesFor = (r: Room, o: Option) => Object.entries(r.game!.votes).filter(([p, x]) => x === o.id && r.players[p] && !o.authors.includes(p)).length
const fooledAll = (r: Room, o: Option) => { const can = voters(r).filter(p => !o.authors.includes(p.id)).length; return !o.real && !!o.authors.length && can > 1 && votesFor(r, o) === can }
export function tally(r: Room): Record<string, RoundPts> {
  const g = r.game!, s = g.settings, out: Record<string, RoundPts> = {}
  for (const id of Object.keys(r.players)) {
    const v = g.options.find(o => o.id === g.votes[id])
    const k = g.mult * (r.players[id]!.mult ?? 1), x = (n: number) => Math.round(n * k), mine = g.options.filter(o => !o.real && o.authors.includes(id))
    const correct = x(v ? v.real ? s.ptsCorrect : -s.ptsWrong : 0), fooled = x(mine.reduce((n, o) => n + votesFor(r, o), 0) * s.ptsFooled)
    const real = x(g.wroteReal.includes(id) ? s.ptsReal : 0), bonus = x((mine.some(o => fooledAll(r, o)) ? s.ptsAll : 0) + (g.readerId === id ? s.ptsReader : 0))
    // Scores never drop below zero, whatever the penalty.
    out[id] = { correct, fooled, real, bonus, total: Math.max(-(g.scores[id] ?? 0), correct + fooled + real + bonus) }
  }
  return out
}
function openScores(r: Room, now: number) {
  const g = r.game!; g.roundPts = tally(r)
  g.before = clone({ stats: g.stats, bluffs: g.bluffs, unanimous: g.unanimous })
  for (const id of Object.keys(r.players)) { const st = g.stats[id] ??= { fooled: 0, correct: 0, wrong: 0, best: 0 }, v = g.options.find(o => o.id === g.votes[id]); if (v?.real) st.correct++; else if (v) st.wrong++ }
  for (const o of g.options) if (!o.real && o.authors.length) {
    const n = votesFor(r, o), b: Bluff = { text: o.text, by: o.authors, votes: n, round: g.round + 1 }; if (!n) continue
    for (const a of o.authors) if (g.stats[a]) { g.stats[a]!.fooled += n; g.stats[a]!.best = Math.max(g.stats[a]!.best, n) }
    g.bluffs = [...g.bluffs, b].sort((x, y) => y.votes - x.votes).slice(0, 3); if (fooledAll(r, o)) g.unanimous = [...g.unanimous, b].slice(-6)
  }
  for (const [id, p] of Object.entries(g.roundPts)) { g.scores[id] = (g.scores[id] ?? 0) + p.total; r.totals[id] = (r.totals[id] ?? 0) + p.total }
  r.stage = 'scores'; clock(r, autoSecs(r, g.settings.scoresSecs), now)
}
function finish(r: Room) {
  const g = r.game!; g.winners = contenders(r); g.sudden = null; g.revealStep = 0
  r.stage = 'final'; r.timer = null
}
/** Takes back a scored round, for when the host reopens or replays it. */
function unscore(r: Room) {
  const g = r.game!; if (r.stage !== 'scores') return
  for (const [id, p] of Object.entries(g.roundPts)) if (r.players[id]) { g.scores[id] = Math.max(0, (g.scores[id] ?? 0) - p.total); r.totals[id] = Math.max(0, (r.totals[id] ?? 0) - p.total) }
  if (g.before) Object.assign(g, clone(g.before)); g.roundPts = {}
}
function nextRound(r: Room, deck: Card[], now: number) {
  const g = r.game!
  if (goesSudden(r)) {
    const tied = contenders(r)
    if (!hasNextRound(r)) { const c = draw(r, deck, card(r)!.type, g.settings.source, new Set(g.queue.map(q => q.id))) ?? CARD_TYPES.map(t => draw(r, deck, t, g.settings.source, new Set(g.queue.map(q => q.id)))).find(Boolean); if (c) g.queue.push(clone(c)) }
    if (hasNextRound(r)) { g.sudden = tied; return openRound(r, g.round + 1, now) }
  }
  if (isOver(r)) return finish(r)
  openRound(r, g.round + 1, now)
}
function advance(r: Room, deck: Card[], now: number) {
  const g = r.game
  switch (r.stage) {
    case 'final': if (g && g.revealStep < lastFinal(g)) { g.revealStep++; return } return openItem(r, r.itemIndex + 1, deck, now)
    case 'lobby': case 'slide': return openItem(r, r.itemIndex + 1, deck, now)
    case 'pick': return openCard(r, now)
    case 'category': return openRead(r, now)
    case 'present': if (g!.revealStep < g!.options.length - 1) { g!.revealStep++; return clock(r, g!.readerId ? 0 : autoSecs(r, g!.settings.presentSecs), now) } return openVote(r, now)
    case 'rules': return openRound(r, 0, now)
    case 'read': return openWrite(r, now)
    case 'write': buildOptions(r, deck); if (g!.settings.moderate) { r.stage = 'moderate'; r.timer = null; return } return openPresent(r, now)
    case 'moderate': return openPresent(r, now)
    case 'vote': return openReveal(r, now)
    case 'reveal': if (g!.revealStep < g!.options.length - 1) { g!.revealStep++; return clock(r, autoSecs(r, g!.settings.revealSecs), now) } return openScores(r, now)
    case 'scores': return nextRound(r, deck, now)
    case 'done': fail('The playlist has finished. Add another game or jump to one.')
  }
}
function maybeEarly(r: Room, deck: Card[], now: number) {
  const g = r.game; if (!g?.settings.earlyFinish || !g.settings.autoAdvance || (r.timer && r.timer.endsAt === null)) return
  if (r.stage === 'write') { const w = writers(r); if (w.length && w.every(p => g.answers[p.id])) {
    // Hold for a moment so the last answer is seen landing on the big screen.
    const hold = g.settings.arriveSecs * 1000
    if (!hold) advance(r, deck, now); else if (!r.timer?.endsAt || r.timer.endsAt > now + hold) r.timer = { endsAt: now + hold, left: hold, total: Math.max(r.timer?.total ?? 0, hold) } } }
  else if (r.stage === 'vote') { if (voters(r).every(p => g.votes[p.id])) advance(r, deck, now) }
}

/* ---------- actions ---------- */
export interface Result { room: Room; push?: boolean; silent?: boolean }
export function expire(room: Room, deck: Card[], now: number): Result | null {
  if (!room.timer?.endsAt || now < room.timer.endsAt) return null
  const r = clone(room)
  const auto = r.game ? r.game.settings.autoAdvance : r.stage === 'slide'
  if (auto) advance(r, deck, now); else r.timer = null
  return { room: r }
}
const note = (r: Room, at: number, who: string, text: string) => { r.log = [...r.log, { at, who, text }].slice(-150) }
export function join(room: Room, name: string, avatar: number, now: number, bot = false, photo?: string): { room: Room; player: Player } {
  const r = clone(room); name = clean(str(name, 16), true)
  if (!name) fail('Enter your name')
  if (r.locked && !bot) fail('The host has locked this room')
  const began = r.stage !== 'lobby'
  if (began && r.control.lateJoin === 'no' && !bot) fail('This game has already started')
  if (Object.keys(r.players).length >= r.control.maxPlayers) fail('This room is full')
  if (Object.values(r.players).some(p => p.name.toLowerCase() === name.toLowerCase())) fail('That name is taken. Pick another, or ask the host for your rejoin code.')
  const player: Player = { id: uid(8), name, avatar: Math.abs(Math.floor(+avatar || 0)) % 12, token: uid(28), ch: 'pbp-' + uid(28), joinedAt: now, ...(bot ? { bot } : {}), ...(photo ? { photo } : {}), ...(began && r.control.lateJoin === 'watch' && !bot ? { away: true } : {}) }
  r.players[player.id] = player; note(r, now, name, 'joined')
  return { room: r, player }
}
export function playerAct(room: Room, pid: string, a: any, deck: Card[], now: number): Result {
  const r = clone(room), g = r.game, p = r.players[pid]
  if (!p) return fail('You are no longer in this room')
  if (p.frozen && a?.type !== 'draft') return fail('Your host has paused your phone')
  switch (a?.type) {
    case 'draft':
      if (r.stage !== 'write' || pid === g!.readerId) return { room: r, silent: true }
      g!.drafts[pid] = str(a.text, g!.settings.maxAnswer); return { room: r, silent: true }
    case 'answer': {
      if (r.stage !== 'write') fail('Writing has finished')
      if (pid === g!.readerId) fail("You're reading this round")
      const t = clean(str(a.text, g!.settings.maxAnswer), g!.settings.family, bad(r)); if (!t) fail('Write something first')
      if (!writers(r).some(w => w.id === pid)) fail("You aren't playing this round")
      if (g!.answers[pid] && !g!.settings.changeAnswer) fail('Answers are final in this game')
      note(r, now, p.name, g!.answers[pid] ? 'changed their answer' : 'sent an answer')
      g!.answers[pid] = t; g!.drafts[pid] = t; maybeEarly(r, deck, now); return { room: r }
    }
    case 'unanswer': if (r.stage !== 'write') fail('Writing has finished'); delete g!.answers[pid]; return { room: r }
    case 'vote': if (g?.votes[pid] && !g.settings.changeVote) fail('Votes are final in this game'); castVote(r, pid, a.option); note(r, now, p.name, 'voted'); maybeEarly(r, deck, now); return { room: r }
    case 'reader-pick': if (!g || g.readerId !== pid || r.stage !== 'pick') fail('Only the reader can do that'); pickType(r, a.cardType, deck, now); return { room: r, push: true }
    case 'reader-next':
      if (!g || g.readerId !== pid || !['category', 'read', 'present', 'write', 'moderate', 'vote', 'reveal', 'scores'].includes(r.stage)) fail('Only the reader can do that')
      if (a.stage !== r.stage || a.step !== g!.revealStep) return { room: r, silent: true }
      advance(r, deck, now); return { room: r, push: true }
  }
  return fail('Unknown action')
}
function pickType(r: Room, type: CardType, deck: Card[], now: number) {
  const g = r.game!; if (!CARD_TYPES.includes(type)) fail('Choose a card type')
  if (card(r)!.type !== type) {
    const i = g.queue.findIndex((c, n) => n > g.round && c.type === type)
    if (i > 0) [g.queue[g.round], g.queue[i]] = [g.queue[i]!, g.queue[g.round]!]
    else g.queue[g.round] = clone(draw(r, deck, type, g.settings.source, new Set([...r.used, ...g.queue.map(c => c.id)])) ?? fail('No cards left in that category'))
  }
  openCard(r, now)
}
function castVote(r: Room, pid: string, oid: unknown) {
  if (r.stage !== 'vote') fail('Voting has finished')
  const g = r.game!, o = g.options.find(x => x.id === oid) ?? fail('That answer has gone')
  if (!voters(r).some(p => p.id === pid)) fail("You aren't voting this round")
  if ((o as Option).authors.includes(pid)) fail("You can't pick your own answer")
  g.votes[pid] = (o as Option).id
}
const MIDROUND: Stage[] = ['pick', 'category', 'read', 'present', 'write', 'moderate', 'vote', 'reveal', 'scores']
const SAY: Record<string, (a: any, r: Room) => string> = {
  next: (_, r) => `moved on to ${r.stage}`, pause: () => 'paused the timer', resume: () => 'resumed the timer', time: a => `${a.secs > 0 ? 'added' : 'took off'} ${Math.abs(a.secs)}s`, finish: () => 'ended the game', swap: () => 'swapped the card', replay: () => 'restarted the round', skipround: () => 'skipped the round',
  lock: a => a.on ? 'locked the room' : 'unlocked the room', points: (a, r) => `${a.delta > 0 ? 'gave' : 'took'} ${Math.abs(a.delta)} points ${a.delta > 0 ? 'to' : 'from'} ${r.players[a.pid]?.name}`, setpoints: (a, r) => `set ${r.players[a.pid]?.name} to ${a.points} points`, kick: () => 'removed a player', away: (a, r) => `${a.on ? 'sat out' : 'brought back'} ${r.players[a.pid]?.name}`,
  answerfor: (a, r) => `edited ${r.players[a.pid]?.name}'s answer`, votefor: (a, r) => `voted for ${r.players[a.pid]?.name}`, optedit: () => 'edited an answer', optremove: () => 'removed an answer', optmerge: () => 'joined two answers', optreal: () => 'marked an answer as real', plant: () => 'planted a fake answer', reopen: a => `reopened ${a.what === 'write' ? 'writing' : 'voting'}`, mult: a => `set this round to ${a.value}x points`, goto: () => 'opened a playlist item', playlist: () => 'changed the playlist or settings', look: () => 'changed the look', control: a => a.patch?.hide === undefined ? 'changed the room controls' : a.patch.hide ? 'hid all photos' : 'showed photos again', frozen: (a, r) => `${a.on ? 'paused' : 'unpaused'} ${r.players[a.pid]?.name}'s phone`, addplayer: a => `added ${a.name}`, jump: a => `jumped to round ${a.index + 1}`, resettotals: () => 'reset the totals', pickcat: () => 'picked the category',
}
export function hostAct(room: Room, a: any, deck: Card[], now: number, who = 'Host'): Result {
  const res = hostActInner(room, a, deck, now), say = SAY[a?.type]
  if (say && !res.silent) note(res.room, now, who, say(a, res.room))
  return res
}
function hostActInner(room: Room, a: any, deck: Card[], now: number): Result {
  const r = clone(room), g = r.game
  const needGame = () => g ?? fail('No game is running'), t = r.timer
  const player = () => r.players[a.pid] ?? fail('That player has left')
  const need = (...s: Stage[]) => { if (!s.includes(r.stage)) fail('That is not possible at this point in the round') }
  const mv = <T,>(arr: T[], from: number, to: number) => { const [x] = arr.splice(from, 1); if (x !== undefined) arr.splice(Math.max(0, to), 0, x) }
  let push = true
  switch (a?.type) {
    case 'next': if (a.stage && (a.stage !== r.stage || (a.step ?? -1) !== (g?.revealStep ?? -1))) return { room: r, silent: true }; advance(r, deck, now); break
    case 'pause': if (t?.endsAt) { t.left = Math.max(0, t.endsAt - now); t.endsAt = null } push = false; break
    case 'resume': if (t && !t.endsAt) t.endsAt = now + t.left; push = false; break
    case 'time': { const d = (+a.secs || 0) * 1000; push = false
      if (!t) { if (d > 0) clock(r, d / 1000, now); break }
      if (t.endsAt) t.endsAt = Math.max(now + 1000, t.endsAt + d); else t.left = Math.max(1000, t.left + d)
      t.total = Math.max(t.total, t.endsAt ? t.endsAt - now : t.left); break }
    case 'notimer': r.timer = null; push = false; break
    case 'goto': openItem(r, Math.floor(+a.index), deck, now); break
    case 'finish': needGame(); finish(r); break
    case 'lobby': r.stage = 'lobby'; r.itemIndex = -1; r.game = null; r.timer = null; break
    case 'resettotals': r.totals = {}; break
    case 'replay': case 'swap': {
      needGame(); need(...MIDROUND)
      unscore(r)
      if (a.type === 'swap') {
        const c = draw(r, deck, a.cardType ?? card(r)!.type, g!.settings.source, new Set([...r.used, ...g!.queue.map(x => x.id)])) ?? fail('No spare cards of that type')
        g!.queue[g!.round] = clone(c as Card)
      }
      g!.plays--; g!.played--; { const m = g!.mult; if (a.type === 'swap') { const at = g!.settings.order; g!.settings.order = 'mixed'; openRound(r, g!.round, now); g!.settings.order = at } else openRound(r, g!.round, now); g!.mult = m } break }
    case 'skipround': needGame(); need(...MIDROUND); unscore(r); if (hasNextRound(r)) openRound(r, g!.round + 1, now); else finish(r); break
    case 'pickcat': needGame(); need('pick'); pickType(r, a.cardType, deck, now); break
    case 'jump': { needGame(); const i = Math.floor(+a.index); if (!g!.queue[i] || i <= g!.round) fail('Pick a round still to come'); mv(g!.queue, i, g!.round + 1); openRound(r, g!.round + 1, now); break }
    case 'reopen': { needGame(); need('present', 'moderate', 'vote', 'reveal', 'scores'); unscore(r)
      if (a.what === 'write') { g!.votes = {}; g!.options = []; g!.wroteReal = []; g!.revealStep = -1; openWrite(r, now) }
      else { if (!g!.options.length) fail('There are no answers yet'); const keep = g!.votes; g!.options = shuffle(g!.options); openVote(r, now); if (r.stage === 'vote') g!.votes = keep } break }
    case 'plant': { needGame(); need('write', 'moderate', 'vote'); const v = str(a.text, 400); if (!v) fail('Write the fake answer first')
      if (r.stage === 'write') g!.planted = [...g!.planted, v].slice(-10); else g!.options.splice(Math.floor(Math.random() * (g!.options.length + 1)), 0, { id: uid(6), text: tidy(v, card(r)!.type, g!.settings.tidy), authors: [], decoy: true }); break }
    case 'optshuffle': needGame(); need('moderate', 'vote'); g!.options = shuffle(g!.options); break
    case 'mult': needGame(); if (r.stage === 'scores') fail('This round is already scored'); g!.mult = Math.min(10, Math.max(0, +a.value || 0)); break
    case 'setpoints': { needGame(); const id = player().id, n = Math.min(9999, Math.max(0, Math.round(+a.points || 0))), d = n - (g!.scores[id] ?? 0); g!.scores[id] = n; r.totals[id] = Math.max(0, (r.totals[id] ?? 0) + d); break }
    case 'pmult': player().mult = Math.min(10, Math.max(0, +a.value || 0)); break
    case 'note': player().note = str(a.text, 200) || undefined; push = false; break
    case 'frozen': player().frozen = !!a.on; push = false; break
    case 'avatar': player().avatar = Math.abs(Math.floor(+a.value || 0)) % 12; push = false; break
    case 'photo': { const p = player(); p.photo = undefined; p.retake = !!a.again; push = false; break }
    case 'addplayer': return { room: join(r, a.name, Math.floor(Math.random() * 12), now, true).room }
    case 'look': r.look = a.reset ? sanitizeLook({}) : sanitizeLook(a.patch, r.look); push = false; break
    case 'control': { const c = a.patch ?? {}, k = r.control
      if (c.maxPlayers !== undefined) k.maxPlayers = Math.min(24, Math.max(2, Math.round(+c.maxPlayers) || 10))
      if (['play', 'watch', 'no'].includes(c.lateJoin)) k.lateJoin = c.lateJoin
      if (['must', 'ask', 'off'].includes(c.photos)) k.photos = c.photos
      if (c.hide !== undefined) k.hide = !!c.hide
      if (c.mild !== undefined) k.mild = !!c.mild
      if (c.speed !== undefined) k.speed = Math.min(5, Math.max(.25, +c.speed || 1))
      if (c.words !== undefined) k.words = String(c.words).slice(0, 600)
      push = false; break }
    case 'fx': if (a.kind !== 'say' && !FX.some(f => f[0] === a.kind)) fail('Unknown sound'); r.fx = { n: r.fx.n + 1, kind: a.kind, text: str(a.text, 300) }; push = false; break
    case 'playcard': { needGame(); const c = sanitizeOrDeck(a.card, deck, r); g!.queue.splice(g!.round + 1, 0, clone(c)); break }
    case 'queuemove': { needGame(); if (a.from <= g!.round || a.to <= g!.round) fail('That round has already started'); mv(g!.queue, a.from, a.to); break }
    case 'queueremove': needGame(); if (a.index <= g!.round) fail('That round has already started'); g!.queue.splice(a.index, 1); break
    case 'queuefill': needGame(); fillQueue(r, deck, g!.round + 1); break
    case 'pool': { const cs = (Array.isArray(a.cards) ? a.cards : []).slice(0, 100).map(sanitizeCard); r.pool = [...cs, ...r.pool.filter(p => !cs.some((c: Card) => c.id === p.id))].slice(0, 200); push = false; break }
    case 'poolremove': r.pool = r.pool.filter(c => c.id !== a.id); push = false; break
    case 'playlist': {
      const cur = r.playlist[r.itemIndex]?.id, next = (Array.isArray(a.items) ? a.items : []).slice(0, 40).map(sanitizeItem)
      if (cur && !next.some((i: Item) => i.id === cur)) fail('That game is running. End it before removing it.')
      const before = r.playlist[r.itemIndex]?.settings
      r.playlist = next; if (cur) r.itemIndex = next.findIndex((i: Item) => i.id === cur); else if (r.stage === 'done') r.itemIndex = next.length
      const s = r.playlist[r.itemIndex]?.settings
      if (g && s && JSON.stringify(s) !== JSON.stringify(before)) {
        const replan = (['nReviewed', 'nBlank', 'nWrite', 'nManager', 'order', 'source', 'endMode'] as const).some(k => s[k] !== g.settings[k])
        g.settings = clone(s); if (replan) fillQueue(r, deck, g.round + 1)
      }
      push = false; break }
    case 'screen': { const s = a.patch ?? {}
      if (['auto', 'rules', 'scores', 'join', 'message', 'black', 'card', 'standings', 'awards'].includes(s.mode)) r.screen.mode = s.mode
      if (s.text !== undefined) r.screen.text = str(s.text, 300)
      if (s.volume !== undefined) r.screen.volume = Math.min(1, Math.max(0, +s.volume || 0))
      if (s.scale !== undefined) r.screen.scale = Math.min(1.5, Math.max(0.7, +s.scale || 1))
      if (s.showCode !== undefined) r.screen.showCode = !!s.showCode
      push = false; break }
    case 'devices': if (['auto', 'eyes', 'message'].includes(a.mode)) r.devices = { mode: a.mode, text: str(a.text, 200) }; push = false; break
    case 'lock': r.locked = !!a.on; push = false; break
    case 'title': r.title = str(a.title, 60) || r.title; push = false; break
    case 'kick': { const id = player().id; delete r.players[id]; delete r.totals[id]
      if (g) { for (const m of [g.answers, g.drafts, g.votes, g.scores, g.roundPts] as Record<string, unknown>[]) delete m[id]; g.wroteReal = g.wroteReal.filter(x => x !== id)
        for (const o of g.options) o.authors = o.authors.filter(x => x !== id)
        if (g.readerId === id) g.readerId = null }
      maybeEarly(r, deck, now); push = false; break }
    case 'rename': { const n = str(a.name, 16); if (n) player().name = n; push = false; break }
    case 'away': player().away = !!a.on; maybeEarly(r, deck, now); push = false; break
    case 'points': { needGame(); const id = player().id, d = Math.round(+a.delta || 0); g!.scores[id] = Math.max(0, (g!.scores[id] ?? 0) + d); r.totals[id] = Math.max(0, (r.totals[id] ?? 0) + d); break }
    case 'answerfor': { needGame(); need('write'); const v = clean(str(a.text, g!.settings.maxAnswer), g!.settings.family, bad(r)); const id = player().id; if (v) g!.answers[id] = v; else delete g!.answers[id]; maybeEarly(r, deck, now); break }
    case 'votefor': needGame(); castVote(r, player().id, a.option); maybeEarly(r, deck, now); break
    case 'reader': needGame(); g!.readerId = a.pid ? player().id : null; if (a.pid) { delete g!.answers[a.pid]; delete g!.votes[a.pid] } break
    case 'editcard': { needGame(); need('category', 'read', 'write'); const c = card(r)!; if (a.prompt) c.prompt = str(a.prompt, 700); if (a.answer) c.answer = str(a.answer, 400); break }
    case 'optedit': { needGame(); need('moderate', 'vote'); const o = g!.options.find(x => x.id === a.id) ?? fail('That answer has gone'); (o as Option).text = str(a.text, 400) || (o as Option).text; break }
    case 'optremove': { needGame(); need('moderate', 'vote'); const o = g!.options.find(x => x.id === a.id); if (!o || o.real) fail("The real answer can't be removed")
      g!.options = g!.options.filter(x => x.id !== a.id); for (const [p, v] of Object.entries(g!.votes)) if (v === a.id) delete g!.votes[p]; break }
    case 'optmerge': case 'optreal': { needGame(); need('moderate', 'vote')
      const o = g!.options.find(x => x.id === a.id), to = a.type === 'optreal' ? g!.options.find(x => x.real) : g!.options.find(x => x.id === a.into)
      if (!o || !to || o === to || o.real) fail('Those answers cannot be joined')
      if (to!.real) for (const p of o!.authors) { if (!g!.wroteReal.includes(p)) g!.wroteReal.push(p); delete g!.votes[p] } else to!.authors.push(...o!.authors)
      g!.options = g!.options.filter(x => x !== o)
      for (const [p, v] of Object.entries(g!.votes)) if (v === o!.id) { if (to!.authors.includes(p)) delete g!.votes[p]; else g!.votes[p] = to!.id }
      break }
    default: fail('Unknown action')
  }
  return { room: r, push }
}
function sanitizeOrDeck(c: any, deck: Card[], r: Room): Card { return typeof c === 'string' ? (r.pool.find(x => x.id === c) ?? deck.find(x => x.id === c) ?? fail('Card not found')) : sanitizeCard(c) }

/** Fills in anything a room saved by an older version is missing. */
export function upgrade(r: Room): Room {
  r.look = { ...LOOK, ...r.look }; r.control = { ...CONTROL, ...r.control }; r.log ??= []; r.fx ??= { n: 0, kind: '', text: '' }
  if (r.game) r.game = { ...r.game, stats: r.game.stats ?? {}, bluffs: r.game.bluffs ?? [], unanimous: r.game.unanimous ?? [], before: r.game.before ?? null, planted: r.game.planted ?? [], mult: r.game.mult ?? 1, sudden: r.game.sudden ?? null, played: r.game.played ?? 0, settings: { ...DEFAULTS, ...r.game.settings } }
  return r
}
