import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { typeInfo } from '../shared/types.ts'
import type { OptView, Row, ScreenView } from '../shared/views.ts'
import { Avatar, fillGap, KarenFigure, letter, paint, Prompt, QR, Outside, Review, Stars, Wordmark } from './art.tsx'
import { ADDRESS, api, SITE, useLeft, useRoom } from './net.ts'
import { audioReady, board, hush, say, setVolume, sfx, wakeAudio } from './sound.ts'

const list = (a: string[]) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)
export function BigScreen({ view: v }: { view: ScreenView }) {
  const left = useLeft(v.timer), black = v.mode === 'black'
  const p = paint(v.look, v.mode === 'auto' || v.mode === 'card' ? v.card?.type : null)
  // Shrink text only when a round's answers wouldn't otherwise fit.
  const area = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const fit = () => { const e = area.current; if (!e) return; let f = 1; do { e.style.setProperty('--fit', String(f)); f -= 0.05 } while (e.scrollHeight > e.clientHeight + 1 && f > 0.3) }
    fit(); void document.fonts?.ready.then(fit); const o = new ResizeObserver(fit); if (area.current) o.observe(area.current); return () => o.disconnect()
  }, [v])
  const joining = v.mode === 'join' || (v.mode === 'auto' && v.stage === 'lobby')
  return <div className={'screen' + p.cls} style={{ ...p.style, '--sc': v.scale } as React.CSSProperties}>
    {!black && <><div className="stagearea" ref={area} key={v.mode + v.stage + v.round}><Body v={v} /></div>
      {v.showCode && !joining && <div className="corner"><span>{ADDRESS}</span><b>{v.code}</b></div>}
      {left && v.showTimer && v.mode === 'auto' && ['write', 'vote', 'slide', 'read'].includes(v.stage) && <div className={'clock' + (left.secs <= 10 && !left.paused ? ' low' : '')}>{left.paused ? 'Paused' : left.secs >= 100 ? `${Math.floor(left.secs / 60)}:${String(left.secs % 60).padStart(2, '0')}` : left.secs}</div>}</>}
  </div>
}
function Body({ v }: { v: ScreenView }) {
  if (v.mode === 'message') return <div className="s-mid"><h1>{v.text}</h1></div>
  if (v.mode === 'join') return <JoinScreen v={v} />
  if (v.mode === 'rules') return <Rules v={v} />
  if (v.mode === 'scores') return <Scores v={v} />
  if (v.mode === 'standings') return <Night v={v} />
  if (v.mode === 'awards') return <Awards v={v} />
  if (v.mode === 'card' && v.card && v.card.prompt) return <CardFace v={v} big />
  switch (v.stage) {
    case 'lobby': return <JoinScreen v={v} />
    case 'slide': return <div className="s-mid"><h1>{v.item?.title}</h1>{v.item?.text && <p>{v.item.text}</p>}</div>
    case 'rules': return <Rules v={v} />
    case 'pick': return <div className="s-mid"><p>Round {v.round}</p><h1>{v.reader ? `${v.reader} is picking a category` : 'Picking a category'}</h1></div>
    case 'category': { const i = typeInfo(v.look, v.card!.type); return <div className="s-mid s-cat"><p>{v.sudden ? `Sudden death: ${list(v.sudden)}` : `Round ${v.round}`}{v.mult > 1 ? `, worth ${v.mult}x points` : ''}</p><h1>{i.name}</h1><p>{i.how}</p></div> }
    case 'present': return <><RoundTag v={v} /><CardFace v={v} small fill={v.card!.type === 'blank' ? v.options.at(-1)?.text : undefined} /><Slips v={v} now /></>
    case 'read': return <><RoundTag v={v} /><CardFace v={v} big />{v.reader && <p className="s-note">{v.reader} is reading this round</p>}</>
    case 'write': return <><RoundTag v={v} /><CardFace v={v} /><Arrivals v={v} /></>
    case 'moderate': return <div className="s-mid"><h1>Shuffling the answers</h1></div>
    case 'vote': return <><RoundTag v={v} /><CardFace v={v} small /><h2 className="s-ask">{v.look.askVote}</h2><Slips v={v} /><Who v={v} verb="Choosing" /></>
    case 'reveal': return <Reveal v={v} />
    case 'scores': return <Scores v={v} />
    case 'final': return <Final v={v} />
    case 'done': return <Night v={v} />
  }
}
const RoundTag = ({ v }: { v: ScreenView }) => <div className="s-round">{v.sudden ? 'Sudden death' : <>Round {v.round}{!v.endless && ` of ${v.rounds}`}</>}{v.mult !== 1 && `, ${v.mult}x points`}</div>
function CardFace({ v, big, small, fill }: { v: ScreenView; big?: boolean; small?: boolean; fill?: string }) {
  const c = v.card!, i = typeInfo(v.look, c.type), n = c.prompt.length, pic = !small && c.photo
  return <article className={`s-card${big ? ' big' : ''}${small ? ' small' : ''}${n > 230 ? ' xl' : n > 130 ? ' l' : ''}${pic ? ' pic' : ''}`}><h2>{i.name}</h2>{c.context && <small>{c.context}</small>}
    <div className="s-body">{c.type === 'write' ? <p>{c.prompt}</p> : <Review who={c.by?.name ?? 'A customer'} when={c.by?.when} face={c.by?.face ? <Outside src={c.by.face} /> : undefined}><Prompt text={c.prompt} fill={fill} /></Review>}{pic && <div className="place"><Outside src={c.photo} /></div>}</div>
    {!small && <footer>{i.ask}</footer>}{c.google && <cite>From Google Maps</cite>}</article>
}
/** Every writer has a space. Their answer flies in when they send it, but the words stay hidden until everyone hears them. */
function Arrivals({ v }: { v: ScreenView }) {
  if (!v.showProgress) return null
  const rows = v.rows.filter(r => !r.away && r.name !== v.reader && (!v.sudden || v.sudden.includes(r.name))), left = rows.filter(r => !r.done).length, review = v.card!.type === 'write'
  return <div className="s-in" aria-label={`${rows.length - left} of ${rows.length} answers in`} style={{ '--n': rows.length > 12 ? Math.ceil(rows.length / 2) : Math.max(rows.length, 4) } as React.CSSProperties}>{rows.map((r, i) => r.done
    ? <div key={r.id + 'in'} className="landed" style={{ transformOrigin: `${rows.length > 1 ? i / (rows.length - 1) * 100 : 50}% 100%` }}>{review ? <Review who={r.name} face={<Avatar p={r} size="100%" />} when="just now"><span className="hush"><i /><i /><i /></span></Review> : <div className="s-seal"><Avatar p={r} size="100%" mood="smug" /><div><b>{r.name}</b><span className="hush"><i /><i /></span></div></div>}</div>
    : <div key={r.id} className="slot"><Avatar p={r} size="100%" /><b>{r.name}</b></div>)}<p>{left ? `${left} still writing` : 'All in'}</p></div>
}
function Who({ v, verb }: { v: ScreenView; verb: string }) {
  if (!v.showProgress) return null
  const rows = v.rows.filter(r => !r.away && r.name !== v.reader && (!v.sudden || v.sudden.includes(r.name))), n = rows.filter(r => r.done).length
  return <div className="s-who" aria-label={`${n} of ${rows.length} in`}>{rows.map(r => <div key={r.id} className={r.done ? 'in' : ''}><Avatar p={r} size="100%" mood={r.done ? 'smug' : 'flat'} /><b>{r.name}</b></div>)}<span>{n === rows.length ? 'All in' : `${verb}: ${rows.length - n} to go`}</span></div>
}
function Slips({ v, now }: { v: ScreenView; now?: boolean }) {
  if (v.card!.type === 'write') { const o = v.options.at(-1); if (now) return o ? <Review key={o.id} className="hero in" who={`Reviewer ${letter(o.n)}`} tag={letter(o.n)}>{o.text}</Review> : null
    const n = v.options.length; return <div className="s-revs" style={{ '--c': n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : n <= 12 ? 4 : 5 } as React.CSSProperties}>{v.options.map((o, i) => <Review key={o.id} className="in" style={{ animationDelay: `${i * 90}ms` }} who={`Reviewer ${letter(o.n)}`} tag={letter(o.n)}>{o.text}</Review>)}</div> }
  const long = Math.max(...v.options.map(o => o.text.length)), n = v.options.length
  return <div className={`s-slips${long > 60 ? ' long' : ''}${long > 60 && n > 6 || n > 9 ? ' many' : ''}`}>{v.options.map((o, i) => <div key={o.id} className={'s-slip' + (now && i === n - 1 ? ' now' : '')} style={{ rotate: `${[-1.6, 1.200, -.6, 1.900, -1.100][i % 5]}deg`, animationDelay: now ? '0ms' : `${i * 90}ms` }}><b>{letter(o.n)}</b>{o.text}</div>)}</div>
}
function Reveal({ v }: { v: ScreenView }) {
  const o: OptView | undefined = v.options[v.revealStep]; if (!o) return null
  const vs = o.voters ?? [], by = v.rows.filter(r => o.authors?.includes(r.name)), src = v.card?.source, review = v.card!.type === 'write'
  return <><RoundTag v={v} /><CardFace v={v} small />
    <div className={'s-reveal' + (o.real ? ' real' : '')} key={o.id}>{review ? <Review className="hero" who={o.real ? src?.author ?? 'The real one' : o.decoy ? 'Partybox' : list(o.authors ?? [])} when={o.real ? src?.when : 'just now'} face={o.real ? src?.face ? <Outside src={src.face} /> : undefined : by[0] && <Avatar p={by[0]} size="100%" />}>{o.text}</Review> : <div className={'s-slip hero' + (o.text.length > 90 ? ' long' : '')}>{o.text}</div>}<div className="stamp">{o.real ? v.look.stampReal : v.look.stampFake}</div>
      <div className="by">{!o.real && by.map(r => <Avatar key={r.id} p={r} size="2.4em" mood="smug" />)}{o.real && v.card?.type === 'reviewed' && v.card.photo && <span className="spot"><Outside src={v.card.photo} /></span>}<span>{o.real ? (v.card?.source?.kind === 'google' ? `${v.card.source.author ?? 'A Google user'}, ${v.card.source.place}, on Google Maps` : v.card?.source?.kind === 'original' ? 'From the Partybox deck' : v.card?.source?.author ?? 'The real answer') : o.decoy ? 'Planted by Partybox' : `Written by ${list(o.authors ?? [])}`}{!!o.earned && <em className="earned">+{o.earned}</em>}</span></div>
      <p className="voters">{!vs.length ? (o.real ? 'Nobody spotted it' : 'Nobody fell for it') : vs[0] === '?' ? `${vs.length} picked it` : `${list(vs)} ${o.real ? 'spotted it' : 'fell for it'}`}</p></div>
    <div className="s-dots">{v.options.map((x, i) => <i key={x.id} className={i <= v.revealStep ? 'on' : ''} />)}</div></>
}
const Why = ({ g }: { g: NonNullable<Row['gained']> }) => <small>{[g.correct > 0 && `Guess +${g.correct}`, g.correct < 0 && `Wrong ${g.correct}`, g.fooled > 0 && `Fooled +${g.fooled}`, g.real > 0 && `Wrote the real one +${g.real}`, g.bonus > 0 && `Bonus +${g.bonus}`].filter(Boolean).join(', ')}</small>
function Scores({ v }: { v: ScreenView }) {
  const rows = [...v.rows].sort((a, b) => b.points - a.points), night = v.round === 0
  if (night) return <Night v={v} />
  return <><h1 className="s-title">Scoreboard</h1><div className={'s-scores' + (rows.length > 6 ? ' two' : '')}>{rows.map((r, i) => <div key={r.id} style={{ animationDelay: `${i * 70}ms` }}><Avatar p={r} size="100%" mood={r.gained?.total ? 'smug' : 'cross'} /><b>{r.name}{r.gained && <Why g={r.gained} />}</b><Stars n={r.stars} max={v.maxStars} /><span>{r.points}{r.gained?.total ? <em>{r.gained.total > 0 && '+'}{r.gained.total}</em> : null}</span></div>)}</div><p className="s-note">Lose a star every {v.pointsPerStar} points. First down to {v.finishStars} star{v.finishStars === 1 ? '' : 's'} wins.</p></>
}
function Awards({ v }: { v: ScreenView }) {
  const top = (k: 'fooled' | 'correct' | 'wrong') => { const m = Math.max(0, ...v.rows.map(r => r.stat?.[k] ?? 0)); return m ? { who: list(v.rows.filter(r => r.stat?.[k] === m).map(r => r.name)), m } : null }
  const liar = top('fooled'), eye = top('correct'), gull = top('wrong'), b = v.awards?.bluffs[0], u = v.awards?.unanimous.at(-1), n = (x: number, w: string) => `${x} ${w}${x === 1 ? '' : 's'}`
  const items: [string, string, string][] = [...(liar ? [['Best liar', liar.who, `Fooled people ${n(liar.m, 'time')}`]] : []), ...(eye ? [['Human lie detector', eye.who, `Spotted ${n(eye.m, 'real one')}`]] : []), ...(gull ? [['Most gullible', gull.who, `Fell for ${n(gull.m, 'fake')}`]] : []), ...(b ? [['Most convincing fake', list(b.by), `“${b.text}” got ${n(b.votes, 'vote')}`]] : []), ...(u ? [['Fooled everyone', list(u.by), `“${u.text}”`]] : [])] as [string, string, string][]
  return <><h1 className="s-title">Awards</h1>{items.length ? <div className="s-awards">{items.map(([t, w, d], i) => <div key={t} style={{ animationDelay: `${i * 250}ms` }}><small>{t}</small><b>{w}</b><p>{d}</p></div>)}</div> : <p className="s-note">Awards appear once a game has been played.</p>}{!!v.awards && <p className="s-note">{n(v.awards.played, 'round')} played</p>}</>
}
function Final({ v }: { v: ScreenView }) { if (v.revealStep === 1) return <Scores v={v} />; if (v.revealStep > 1) return <Awards v={v} />; return <div className="s-final">{v.look.mascot && <KarenFigure />}<div><p>{v.winners.length > 1 ? 'It’s a tie between' : v.look.champion}</p><h1>{v.winners.length ? list(v.winners) : 'Nobody'}</h1><div className="faces">{v.rows.filter(r => v.winners.includes(r.name)).map(r => <Avatar key={r.id} p={r} size="100%" mood="smug" />)}</div><p>{Math.max(0, ...v.rows.map(r => r.points))} points</p></div></div> }
function Night({ v }: { v: ScreenView }) { const rows = [...v.rows].sort((a, b) => b.total - a.total); return <><h1 className="s-title">{v.stage === 'done' ? 'Final standings' : 'Standings tonight'}</h1><div className={'s-scores' + (rows.length > 6 ? ' two' : '')}>{rows.map((r, i) => <div key={r.id}><Avatar p={r} size="100%" mood={i ? 'flat' : 'smug'} /><b>{r.name}</b><i /><span>{r.total}</span></div>)}</div></> }
function JoinScreen({ v }: { v: ScreenView }) {
  return <div className="s-join"><div className="how"><h1><Wordmark word={v.look.brand} /></h1><p>Go to <b>{ADDRESS}</b> and enter</p><div className="bigcode">{v.code}</div><div className="crowd">{v.rows.map(r => <div key={r.id}><Avatar p={r} size="100%" /><b>{r.name}</b></div>)}{!v.rows.length && <span>Waiting for the first player</span>}</div></div><div className="scan"><QR text={`${SITE}?c=${v.code}`} /><p>Or scan this</p></div></div>
}
function Rules({ v }: { v: ScreenView }) {
  return <div className="s-rules"><div className="left"><Wordmark word={v.look.game} />{v.look.mascot && <KarenFigure />}</div><div><ol><li>{v.look.rule1}</li><li>{v.look.rule2}</li><li>{v.look.rule3}</li></ol>
    <div className="types">{v.rulesFor.map(t => { const i = typeInfo(v.look, t), same = i.colour === v.look.cMain, s = paint(v.look, t).style as any; return <div key={t} style={same ? { background: 'var(--paper)', color: 'var(--ink)' } : { background: i.colour, color: s['--on'] }}><b>{i.name}</b>{i.how}</div> })}</div>
    <p><b>+{v.pts.correct}</b> for spotting the real one. <b>+{v.pts.fooled}</b> for every player you fool. Every {v.pointsPerStar} points loses you a star. Start on {v.maxStars}, and first down to {v.finishStars} star{v.finishStars === 1 ? '' : 's'} wins.</p></div></div>
}
export function ScreenApp() {
  const [code, token] = location.hash.slice(1).split('.')
  const { view: v, error } = useRoom<ScreenView>(() => api('screen/sync', { code, token }), s => s.topic!, x => x.timer)
  const [sound, setSound] = useState(false), [idle, setIdle] = useState(false), prev = useRef<ScreenView | null>(null), left = useLeft(v?.timer)
  useEffect(() => { document.title = 'Partybox big screen'; void wakeAudio().then(setSound); const on = () => void wakeAudio().then(setSound); let t = 0; const mv = () => { setIdle(false); clearTimeout(t); t = window.setTimeout(() => setIdle(true), 2500) }; mv()
    const k = (e: KeyboardEvent) => { if (e.key === 'f') full() }; addEventListener('pointerdown', on); addEventListener('keydown', k); addEventListener('mousemove', mv); return () => { removeEventListener('pointerdown', on); removeEventListener('keydown', k); removeEventListener('mousemove', mv) } }, [])
  useEffect(() => {
    if (!v) return; const p = prev.current; prev.current = v; setVolume(v.volume); if (!p) return
    const l = v.look
    if (v.fx.n !== p.fx.n) v.fx.kind === 'say' ? say(v.fx.text) : board[v.fx.kind]?.()
    if (l.sndJoin && v.rows.length > p.rows.length) sfx.join()
    if (l.sndDone && v.rows.filter(r => r.done).length > p.rows.filter(r => r.done).length && v.stage === p.stage) sfx.done()
    if (v.stage !== p.stage || v.round !== p.round) { hush(); if (v.stage === 'scores') l.sndScores && sfx.scores(); else if (v.stage === 'final') l.sndScores && sfx.win(); else if (!['reveal', 'present'].includes(v.stage)) l.sndStage && sfx.open()
      if (v.voice && v.card && (v.stage === 'read' || (v.stage === 'write' && !['read', 'vote', 'present'].includes(p.stage)))) say(`${typeInfo(l, v.card.type).name} ${v.card.prompt}`) }
    if (v.stage === 'present' && (p.stage !== 'present' || v.revealStep !== p.revealStep)) { const o = v.options.at(-1); if (o) v.voice ? say(v.card!.type === 'blank' ? fillGap(v.card!.prompt, o.text) : o.text) : l.sndStage && sfx.done() }
    if (l.sndReveal && v.stage === 'reveal' && (p.stage !== 'reveal' || v.revealStep !== p.revealStep)) v.options[v.revealStep]?.real ? sfx.real() : sfx.fake()
  }, [v])
  const secs = left && !left.paused && ['write', 'vote'].includes(v?.stage ?? '') ? left.secs : 99
  useEffect(() => { if (secs <= 5 && secs > 0 && prev.current?.look.sndTick) sfx.tick() }, [secs])
  if (!v) return <div className="screenwrap"><div className="screen"><div className="stagearea"><div className="s-mid"><h1>{error?.message ?? 'Getting ready'}</h1></div></div></div></div>
  return <div className={'screenwrap' + (idle ? ' idle' : '')} onDoubleClick={full}><BigScreen view={v} />{!idle && <div className="s-tools">{!sound && !audioReady() && <button onClick={() => void wakeAudio().then(setSound)}>Turn sound on</button>}<button onClick={full}>Full screen</button></div>}</div>
}
function full() { document.fullscreenElement ? void document.exitFullscreen() : void document.documentElement.requestFullscreen().catch(() => {}) }
