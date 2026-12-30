import type { Bluff, CardSource, CardType, Look, Room, RoundPts, ScreenMode, Stage, Stat, Timer } from './types.ts'
import { active, bad, card, clean, nextLabel, tidy, starsOf, voters, writers } from './engine.ts'

export interface Row { id: string; name: string; avatar: number; photo?: string; points: number; stars: number; total: number; gained?: RoundPts; stat?: Stat; done: boolean; away?: boolean }
export interface OptView { id: string; text: string; mine?: boolean; n: number; shown: boolean; real?: boolean; decoy?: boolean; authors?: string[]; voters?: string[]; earned?: number }
export interface BaseView {
  code: string; title: string; stage: Stage; timer: Timer | null; rows: Row[]; items: { title: string; kind: string }[]; itemIndex: number
  item: { title: string; kind: string; text?: string } | null
  round: number; rounds: number; endless: boolean
  card: { type: CardType; prompt: string; context?: string; google: boolean; photo?: string; by?: { name?: string; face?: string; when?: string }; answer?: string; source?: CardSource } | null
  options: OptView[]; revealStep: number; reader: string | null; winners: string[]; maxStars: number; finishStars: number; pointsPerStar: number; maxAnswer: number
  counts: { answered: number; writers: number; voted: number; voters: number }; rulesFor: CardType[]; pts: { correct: number; fooled: number; real: number }
  look: Look; mult: number; sudden: string[] | null; showProgress: boolean; showTimer: boolean; awards: { bluffs: Named[]; unanimous: Named[]; played: number } | null
}
export type Named = Omit<Bluff, 'by'> & { by: string[] }
export interface ScreenView extends BaseView { role: 'screen'; mode: ScreenMode; text: string; volume: number; scale: number; showCode: boolean; voice: boolean; fx: { n: number; kind: string; text: string } }
export interface PlayerView extends BaseView { role: 'player'; me: Row; ch: string; isReader: boolean; wroteReal: boolean; answer: string | null; draft: string; vote: string | null; overlay: { mode: string; text: string }; nextLabel: string; note?: string; frozen?: boolean; retake?: boolean; photos: 'must' | 'ask' | 'off'; changeAnswer: boolean; changeVote: boolean; playing: boolean }

function base(r: Room, pid: string | null): BaseView {
  const hide = r.control.hide, g = r.game, c = card(r), inRound = ['category', 'read', 'write', 'moderate', 'present', 'vote', 'reveal', 'scores'].includes(r.stage)
  const revealed = r.stage === 'scores' || (r.stage === 'reveal' && g!.revealStep >= g!.options.length - 1)
  const reader = !!g && !!pid && g.readerId === pid
  const shownAnswer = c ? tidy(clean(c.answer, g!.settings.family, bad(r)), c.type, g!.settings.tidy) : ''
  const name = (id: string) => r.players[id]?.name ?? '?'
  const rows: Row[] = Object.values(r.players).sort((a, b) => a.joinedAt - b.joinedAt).map(p => ({
    id: p.id, name: p.name, avatar: p.avatar, photo: hide ? undefined : p.photo, points: g?.scores[p.id] ?? 0, stars: g ? starsOf(g, p.id) : 0, total: r.totals[p.id] ?? 0, away: p.away,
    gained: r.stage === 'scores' ? g!.roundPts[p.id] : undefined, stat: r.stage === 'final' || r.stage === 'scores' ? g!.stats[p.id] : undefined,
    done: r.stage === 'write' ? !!g!.answers[p.id] : r.stage === 'vote' ? !!g!.votes[p.id] : false }))
  const showOpts = ['present', 'vote', 'reveal', 'scores'].includes(r.stage)
  const listed = r.stage === 'present' && !reader ? g?.options.slice(0, g.revealStep + 1) : g?.options
  const options: OptView[] = showOpts ? listed!.map((o, i) => {
    const shown = r.stage === 'scores' || (r.stage === 'reveal' && i <= g!.revealStep)
    const v: OptView = { id: o.id, text: o.text, n: i + 1, shown }
    if (pid && o.authors.includes(pid)) v.mine = true
    if (shown) { v.real = !!o.real; v.decoy = !!o.decoy; v.authors = o.authors.map(name); v.voters = Object.entries(g!.votes).filter(([, x]) => x === o.id).map(([p]) => g!.settings.showVoters ? name(p) : '?'); if (o.authors.length) v.earned = Math.round(v.voters.length * g!.settings.ptsFooled * g!.mult) }
    return v
  }) : []
  const it = r.playlist[r.itemIndex], s = g?.settings
  return {
    code: r.code, title: r.title, stage: r.stage, timer: r.timer, rows, items: r.playlist.map(i => ({ title: i.title, kind: i.kind })), itemIndex: r.itemIndex,
    item: it ? { title: it.title, kind: it.kind, text: it.text } : null,
    round: g ? g.round + 1 : 0, rounds: g?.queue.length ?? 0, endless: s?.endMode === 'stars',
    look: r.look, mult: g?.mult ?? 1, sudden: g?.sudden?.map(name) ?? null, showProgress: s?.showProgress ?? true, showTimer: s?.showTimer ?? true,
    awards: g && (r.stage === 'final' || r.stage === 'scores') ? { bluffs: g.bluffs.map(b => ({ ...b, by: b.by.map(name) })), unanimous: g.unanimous.map(b => ({ ...b, by: b.by.map(name) })), played: g.played } : null,
    card: inRound && c ? { type: c.type, prompt: r.stage === 'category' && !reader ? '' : clean(c.prompt, s!.family, bad(r)), context: r.stage === 'category' && !reader ? undefined : c.context, google: c.source.kind === 'google',
      // On these two the photo or the reviewer's name would hand over the answer, so they wait for the reveal.
      photo: hide || r.stage === 'category' || (c.type === 'reviewed' && !revealed) ? undefined : c.photo,
      by: r.stage === 'category' || (c.type === 'write' && !revealed) ? undefined : { name: c.source.author, face: hide ? undefined : c.source.face, when: c.source.when },
      ...(revealed ? { answer: shownAnswer, source: { ...c.source, full: undefined, ...(hide ? { face: undefined } : {}) } } : reader ? { answer: shownAnswer } : {}) } : null,
    options, revealStep: g?.revealStep ?? -1, reader: g?.readerId ? name(g.readerId) : null, winners: r.stage === 'final' ? g!.winners.map(name) : [],
    maxStars: s?.startStars ?? 5, finishStars: s?.finishStars ?? 1, pointsPerStar: s?.pointsPerStar ?? 5, maxAnswer: s?.maxAnswer ?? 200,
    counts: g ? { answered: writers(r).filter(p => g.answers[p.id]).length, writers: writers(r).length, voted: voters(r).filter(p => g.votes[p.id]).length, voters: pid ? 0 : voters(r).length } : { answered: 0, writers: active(r).length, voted: 0, voters: 0 },
    rulesFor: s ? ([['reviewed', s.nReviewed], ['blank', s.nBlank], ['write', s.nWrite], ['manager', s.nManager]] as [CardType, number][]).filter(x => x[1] > 0).map(x => x[0]) : [],
    pts: { correct: s?.ptsCorrect ?? 1, fooled: s?.ptsFooled ?? 1, real: s?.ptsReal ?? 1 },
  }
}
export function screenView(r: Room): ScreenView {
  // The voter total would hint that someone wrote the real answer, so the big screen shows writers instead.
  const b = base(r, null); b.counts.voters = b.counts.writers
  return { ...b, role: 'screen', ...r.screen, fx: r.fx, voice: !!r.game?.settings.voice }
}
export function playerView(r: Room, pid: string): PlayerView {
  const b = base(r, pid), g = r.game, wroteReal = !!g && ['vote', 'reveal', 'scores'].includes(r.stage) && g.wroteReal.includes(pid)
  if (r.stage === 'vote') for (const row of b.rows) row.done = false
  return { ...b, role: 'player', me: b.rows.find(x => x.id === pid)!, ch: r.players[pid]!.ch, isReader: g?.readerId === pid, wroteReal,
    answer: g?.answers[pid] ?? null, draft: g?.drafts[pid] ?? '', vote: g?.votes[pid] ?? null, overlay: r.devices, nextLabel: g?.readerId === pid ? nextLabel(r) : '',
    note: r.players[pid]!.note, frozen: r.players[pid]!.frozen, retake: r.players[pid]!.retake, photos: r.control.photos, playing: !g || writers(r).some(w => w.id === pid), changeAnswer: g?.settings.changeAnswer ?? true, changeVote: g?.settings.changeVote ?? true }
}
export interface HostView { role: 'host'; room: Room; next: string; screen: ScreenView; players: Record<string, PlayerView> }
export const hostView = (r: Room): HostView => ({ role: 'host', room: r, next: nextLabel(r), screen: screenView(r), players: Object.fromEntries(Object.keys(r.players).map(id => [id, playerView(r, id)])) })
