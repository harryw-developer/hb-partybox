import type { RealtimeChannel } from '@supabase/realtime-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { typeInfo } from '../shared/types.ts'
import type { PlayerView } from '../shared/views.ts'
import { Avatar, Face, letter, paint, Prompt, Review, Stars, Wordmark } from './art.tsx'
import { Camera } from './Camera.tsx'
import { api, ApiError, listen, rt, serverNow, useLeft, useRoom } from './net.ts'

export interface PhoneUi { draft: string; editing: boolean; error?: string }
type Act = (a: object) => Promise<void>
export function Phone({ view: v, ui, setUi, act, mirror, snap }: { view: PlayerView; ui: PhoneUi; setUi?: (u: Partial<PhoneUi>) => void; act?: Act; mirror?: boolean; snap?: (photo: string) => Promise<void> }) {
  const left = useLeft(v.timer)
  const p = paint(v.look, v.card?.type)
  const [again, setAgain] = useState(false), [saving, setSaving] = useState(false), needs = v.photos !== 'off' && (!!v.retake || again)
  const timed = left && v.showTimer && ['write', 'vote'].includes(v.stage)
  let body: React.ReactNode
  if (needs) body = mirror ? <Mid><h1>Taking a new photo</h1></Mid> : <><h1 className="ask">{v.retake ? 'Your host wants a new photo' : 'Take a new photo'}</h1><Camera busy={saving} done={async p => { setSaving(true); await snap?.(p); setSaving(false); setAgain(false) }} />{!v.retake && <button className="plain" onClick={() => setAgain(false)}>Keep the old one</button>}</>
  else if (v.overlay.mode === 'eyes') body = <Mid><Avatar p={v.me} size={96} mood="shock" /><h1>Eyes on the big screen</h1></Mid>
  else if (v.overlay.mode === 'message') body = <Mid><h1>{v.overlay.text}</h1><p>From your host</p></Mid>
  else if (v.note) body = <Mid><h1>{v.note}</h1><p>Just for you, from your host</p></Mid>
  else if (v.frozen) body = <Mid><Avatar p={v.me} size={96} mood="cross" /><h1>Your phone is paused</h1><p>Your host will let you back in.</p></Mid>
  else if (v.me.away) body = <Mid><Avatar p={v.me} size={96} /><h1>You're sitting out</h1><p>Your host can bring you back in at any time.</p></Mid>
  else body = <Stage v={v} ui={ui} setUi={setUi} act={act} mirror={mirror} />
  return <div className={'phone' + p.cls} style={p.style} inert={mirror}>
    <header><Avatar p={v.me} size={34} /><b>{v.me.name}</b>{v.round > 0 && v.stage !== 'final' ? <Stars n={v.me.stars} max={v.maxStars} /> : <span className="code">{v.code}</span>}</header>
    {timed && <div className={'bar' + (left.secs <= 10 ? ' low' : '')} role="timer" aria-label={`${left.secs} seconds left`}><i style={{ transform: `scaleX(${left.frac})` }} /><span>{left.paused ? 'Paused' : left.secs >= 100 ? `${Math.floor(left.secs / 60)}:${String(left.secs % 60).padStart(2, '0')}` : left.secs}</span></div>}
    <main>{body}{v.stage === 'lobby' && v.photos !== 'off' && !needs && !mirror && v.overlay.mode === 'auto' && <button className="plain" onClick={() => setAgain(true)}>Take a new photo</button>}</main>
    {ui.error && <div className="toast" role="alert">{ui.error}</div>}
  </div>
}
/** Reviews keep their single star; everything else is a plain slip. */
const Opt = ({ v, o }: { v: PlayerView; o: PlayerView['options'][number] }) => <><b>{letter(o.n)}</b><span>{v.card?.type === 'write' && <i className="one" aria-label="1 star">★<i>★★★★</i></i>}{o.text}</span></>
const Mid = ({ children }: { children: React.ReactNode }) => <div className="mid">{children}</div>
function CardTop({ v }: { v: PlayerView }) {
  const c = v.card!, i = typeInfo(v.look, c.type)
  return <section className="pcard"><h2>{i.name}</h2>{c.context && <small>{c.context}</small>}{c.type === 'write' ? <p className="big">{c.prompt}</p> : <Review who={c.by?.name ?? 'A customer'} when={c.by?.when}><Prompt text={c.prompt} /></Review>}</section>
}
function Stage({ v, ui, setUi, act, mirror }: { v: PlayerView; ui: PhoneUi; setUi?: (u: Partial<PhoneUi>) => void; act?: Act; mirror?: boolean }) {
  const [busy, setBusy] = useState(false)
  const go = async (a: object) => { if (busy) return; setBusy(true); try { await act?.(a) } finally { setBusy(false) } }
  const c = v.card, info = c && typeInfo(v.look, c.type), watching = !v.playing && !v.isReader, real = v.options.find(o => o.real), mine = v.options.find(o => o.mine)
  if (v.stage === 'pick') return v.isReader ? <><h1 className="ask">You're the reader. Pick a category.</h1>{(['reviewed', 'blank', 'write', 'manager'] as const).map(t => { const i = typeInfo(v.look, t); return <button key={t} className="cat" style={paint(v.look, t).style} disabled={busy} onClick={() => go({ type: 'reader-pick', cardType: t })}><b>{i.name}</b><span>{i.how}</span></button> })}</> : <Mid><Avatar p={v.me} size={96} /><h1>{v.reader ? `${v.reader} is picking a category` : 'Your host is picking a category'}</h1></Mid>
  if (v.stage === 'category' && !v.isReader) return <Mid><h1>{info!.name}</h1><p>{info!.how}</p>{v.sudden && <p><b>Sudden death: {v.sudden.join(' against ')}</b></p>}</Mid>
  if (watching && ['write', 'vote'].includes(v.stage)) return <><CardTop v={v} /><Mid><h1>Sudden death</h1><p>{v.sudden?.join(' and ')} are fighting it out. Watch the big screen.</p></Mid></>
  if (v.isReader && c && v.stage !== 'scores') return <>
    <div className="readernote"><b>You're the reader</b><span>{{ category: `Tell everyone it's ${info!.name}`, present: `Read answer ${letter(v.revealStep + 1)} out loud, in the same voice as the rest.`, read: 'Read this out loud, then start the writing.', write: `${v.counts.answered} of ${v.counts.writers} answers are in.`, moderate: 'Your host is checking the answers.', vote: 'Read every answer out loud. Keep a straight face.', reveal: 'Tap through the answers one at a time.' }[v.stage as string]}</span></div>
    <CardTop v={v} />
    {['present', 'vote', 'reveal'].includes(v.stage) ? <ol className="slips">{v.options.map((o, i) => <li key={o.id} className={'slip' + (o.text === c.answer ? ' real' : '') + (v.stage === 'present' && i === v.revealStep ? ' now' : '')}><b>{letter(o.n)}</b><span>{v.stage === 'present' && c.type === 'blank' && i === v.revealStep ? <Prompt text={c.prompt} fill={o.text} /> : o.text}</span></li>)}</ol> : <section className="secret"><small>The real answer. Don't say it!</small><p>{c.answer}</p></section>}
    <button className="go" disabled={busy || v.stage === 'moderate'} onClick={() => go({ type: 'reader-next', stage: v.stage, step: v.revealStep })}>{v.nextLabel}</button></>
  switch (v.stage) {
    case 'lobby': return <Mid><div className="bounce"><Avatar p={v.me} size={130} /></div><h1>You're in, {v.me.name}</h1><p>Keep this page open. The host will start the game soon.</p></Mid>
    case 'slide': return <Mid><h1>{v.item?.title}</h1><p>{v.item?.text}</p></Mid>
    case 'rules': return <div className="rules"><div className="mark"><Wordmark word={v.look.game} /></div><ol><li>{v.look.rule1}</li><li>{v.look.rule2}</li><li>{v.look.rule3}</li></ol><p>{v.pts.correct} point for spotting the real one. {v.pts.fooled} for every player you fool. Every {v.pointsPerStar} points you lose a star, and first down to {v.finishStars} star{v.finishStars === 1 ? '' : 's'} wins.</p></div>
    case 'read': return <CardTop v={v} />
    case 'write': {
      if (v.answer && !ui.editing) return <><CardTop v={v} /><div className="sent"><small>Your answer is in</small>{c!.type === 'write' ? <Review className="mine" who={v.me.name} when="just now" face={<Avatar p={v.me} size="100%" />}>{v.answer}</Review> : <div className="slip">{v.answer}</div>}{v.changeAnswer && <button className="plain" disabled={busy} onClick={() => { setUi?.({ draft: v.answer!, editing: true }) }}>Change it</button>}<p>{v.counts.answered} of {v.counts.writers} are in</p></div></>
      const long = c!.type === 'write' || c!.type === 'manager', max = v.maxAnswer
      const box = <textarea rows={long ? 4 : 2} maxLength={max} value={ui.draft} readOnly={mirror} placeholder={info!.place} enterKeyHint={long ? 'enter' : 'send'} onChange={e => setUi?.({ draft: e.target.value })} onKeyDown={e => { if (e.key === 'Enter' && !long && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit() } }} />
      return <form className="answer" onSubmit={e => { e.preventDefault(); if (ui.draft.trim()) void go({ type: 'answer', text: ui.draft }).then(() => setUi?.({ editing: false })) }}><CardTop v={v} />
        <label>{info!.ask}{c!.type === 'write' ? <span className="compose"><Review who={v.me.name} face={<Avatar p={v.me} size="100%" />}>{box}</Review></span> : box}</label>
        {max - ui.draft.length < 40 && <small className="count">{max - ui.draft.length} characters left</small>}
        <button className="go" disabled={busy || !ui.draft.trim()}>Send my answer</button></form>
    }
    case 'moderate': return <Mid><Avatar p={v.me} size={96} /><h1>Shuffling the answers</h1></Mid>
    case 'present': return <><h1 className="ask">Listen to every answer</h1><CardTop v={v} /><ol className="slips">{v.options.map(o => <li key={o.id} className={'slip' + (c!.type === 'write' ? ' typed' : '')}><Opt v={v} o={o} /></li>)}</ol></>
    case 'vote':
      if (v.wroteReal) return <Mid><Avatar p={v.me} size={110} mood="smug" /><h1>You wrote the real answer!</h1><p>That's {v.pts.real} {v.pts.real === 1 ? 'point' : 'points'}. Keep a straight face while the others guess.</p></Mid>
      return <><h1 className="ask">{v.look.askVote}</h1><CardTop v={v} /><div className="slips" role="radiogroup" aria-label="Answers">{v.options.map(o => <button key={o.id} role="radio" aria-checked={v.vote === o.id} className={'slip' + (v.vote === o.id ? ' on' : '') + (c!.type === 'write' ? ' typed' : '')} disabled={o.mine || busy || (!!v.vote && !v.changeVote)} onClick={() => go({ type: 'vote', option: o.id })}><Opt v={v} o={o} />{o.mine && <em>Yours</em>}</button>)}</div><p className="hint">{v.vote ? v.changeVote ? 'Picked. You can change it until voting closes.' : 'Picked. Votes are final.' : 'Tap the one you believe.'}</p></>
    case 'reveal': {
      const got = real && v.vote === real.id
      if (!real) return <Mid><Avatar p={v.me} size={110} mood="shock" /><h1>{mine?.shown && mine.voters?.length ? `You fooled ${mine.voters.length}!` : 'Look up'}</h1><p>{mine?.shown && mine.voters?.length ? 'Lovely work.' : 'The answers are on the big screen.'}</p></Mid>
      return <Mid><Avatar p={v.me} size={110} mood={got || v.wroteReal ? 'smug' : 'cross'} /><h1>{v.wroteReal ? 'You wrote it yourself' : got ? 'You found it' : v.vote ? 'You were fooled' : 'Here is the real one'}</h1><div className="slip real">{real.text}</div></Mid>
    }
    case 'scores': { const g = v.me.gained, into = v.me.points % v.pointsPerStar, was = v.me.points - (g?.total ?? 0)
      return <Mid><div className="gain">{(g?.total ?? 0) >= 0 && '+'}{g?.total ?? 0}</div><p><b>{was} → {v.me.points} points</b></p><Stars n={v.me.stars} max={v.maxStars} /><ul className="why">{!!g?.correct && <li>{g.correct > 0 ? 'Spotted the real one' : 'Wrong guess'} <b>{g.correct > 0 && '+'}{g.correct}</b></li>}{!!g?.bonus && <li>Bonus <b>+{g.bonus}</b></li>}{!!g?.fooled && <li>Fooled people <b>+{g.fooled}</b></li>}{!!g?.real && <li>Wrote the real answer <b>+{g.real}</b></li>}{!g?.total && <li>Nothing this time</li>}</ul>{v.me.stars > v.finishStars && <p>{v.pointsPerStar - into} more to lose a star</p>}</Mid> }
    case 'final': { const win = v.winners.includes(v.me.name), place = v.rows.filter(r => r.points > v.me.points).length + 1
      return <Mid><Avatar p={v.me} size={140} mood={win ? 'smug' : 'cross'} /><h1>{win ? `You are the real ${v.look.game}` : `You came ${place}${['st', 'nd', 'rd'][place - 1] ?? 'th'}`}</h1><p>{v.me.points} points</p>{v.me.stat && <ul className="why"><li>Fooled people <b>{v.me.stat.fooled}</b></li><li>Right guesses <b>{v.me.stat.correct}</b></li><li>Wrong guesses <b>{v.me.stat.wrong}</b></li></ul>}</Mid> }
    case 'done': return <Mid><Avatar p={v.me} size={120} mood="smug" /><h1>Thanks for playing</h1><p>{v.me.total} points across the night</p></Mid>
  }
}

interface Seat { code: string; token: string }
const load = (): Seat | null => { try { return JSON.parse(localStorage.getItem('pb-seat') ?? 'null') } catch { return null } }
export function PlayerApp() {
  const [seat, setSeat] = useState<Seat | null>(() => {
    const m = /^#r=([A-Z]+)\.([\w]+)$/.exec(location.hash)
    if (m) { const s = { code: m[1]!, token: m[2]! }; localStorage.setItem('pb-seat', JSON.stringify(s)); history.replaceState(null, '', import.meta.env.BASE_URL); return s }
    const s = load(), want = new URLSearchParams(location.search).get('c')?.toUpperCase()
    return s && (!want || want === s.code) ? s : null
  })
  const [why, setWhy] = useState('')
  const leave = useCallback((m = '') => { localStorage.removeItem('pb-seat'); setWhy(m); setSeat(null) }, [])
  return seat ? <Playing key={seat.token} seat={seat} leave={leave} /> : <Join why={why} onJoin={s => { localStorage.setItem('pb-seat', JSON.stringify(s)); setSeat(s) }} />
}
function Join({ onJoin, why }: { onJoin: (s: Seat) => void; why: string }) {
  const given = new URLSearchParams(location.search).get('c')?.toUpperCase() ?? ''
  const [code, setCode] = useState(given), [name, setName] = useState(localStorage.getItem('pb-name') ?? ''), [av, setAv] = useState(() => Math.floor(Math.random() * 12)), [err, setErr] = useState(why), [busy, setBusy] = useState(false)
  const [step, setStep] = useState<'form' | 'photo'>('form'), [mode, setMode] = useState('must')
  const enter = async (photo?: string) => { const r = await api('join', { code, name, avatar: av, photo }); localStorage.setItem('pb-name', name); history.replaceState(null, '', import.meta.env.BASE_URL); onJoin({ code: r.code, token: r.token }) }
  const run = async (f: () => Promise<void>) => { setBusy(true); setErr(''); try { await f() } catch (x) { setErr((x as Error).message); setStep('form') } setBusy(false) }
  const go = (e: React.FormEvent) => { e.preventDefault(); void run(async () => { const { photos } = await api('join', { code, name, check: true }); setMode(photos); if (photos === 'off') await enter(); else setStep('photo') }) }
  if (step === 'photo') return <div className="join"><h1 className="say">Smile, {name.trim()}</h1><p>This goes next to everything you write, on the big screen. It's deleted when the host closes the room.</p>
    <Camera busy={busy} label="Join the game" done={p => void run(() => enter(p))} skip={mode === 'ask' ? () => void run(() => enter()) : undefined} /><button type="button" className="plain" disabled={busy} onClick={() => setStep('form')}>Back</button></div>
  return <form className="join" onSubmit={go}><h1><Wordmark word="Partybox" /></h1>
    <label>Game code<input className="codein" value={code} autoFocus={!given} maxLength={4} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="ABCD" onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} /></label>
    <label>Your name<input value={name} autoFocus={!!given} maxLength={16} autoComplete="off" onChange={e => setName(e.target.value)} /></label>
    {mode !== 'must' && <fieldset><legend>Cartoon face</legend>{Array.from({ length: 12 }, (_, i) => <button type="button" key={i} aria-label={`Face ${i + 1}`} aria-pressed={av === i} onClick={() => setAv(i)}><Face i={i} size="100%" /></button>)}</fieldset>}
    {err && <p className="err" role="alert">{err}</p>}<button className="go" disabled={busy || code.length < 4 || !name.trim()}>Next</button><a href={import.meta.env.BASE_URL + 'host/'}>Hosting? Open the host panel</a></form>
}
function Playing({ seat, leave }: { seat: Seat; leave: (m?: string) => void }) {
  const room = useRoom<PlayerView>(() => api('play/sync', seat), s => s.topic!, v => v.timer, 700)
  const { view: v, accept } = room, [ui, set] = useState<PhoneUi>({ draft: '', editing: false }), [buzz, setBuzz] = useState(false)
  const uiRef = useRef(ui); uiRef.current = ui
  const chan = useRef<RealtimeChannel | null>(null), saved = useRef('')
  const report = useCallback(() => { void chan.current?.send({ type: 'broadcast', event: 'ui', payload: { ...uiRef.current, w: innerWidth, h: innerHeight, hidden: document.hidden } }) }, [])
  const setUi = useCallback((u: Partial<PhoneUi>) => set(p => ({ ...p, ...u })), [])
  const act: Act = useCallback(async a => { try { accept(await api('play/act', { ...seat, action: a })); setUi({ error: undefined }) } catch (e) { setUi({ error: (e as Error).message }); setTimeout(() => setUi({ error: undefined }), 3500) } }, [seat, accept, setUi])
  const snap = useCallback(async (photo: string) => { try { accept(await api('play/photo', { ...seat, photo })) } catch (e) { setUi({ error: (e as Error).message }); setTimeout(() => setUi({ error: undefined }), 3500) } }, [seat, accept, setUi])
  const key = v ? `${v.itemIndex}|${v.round}|${v.card?.prompt}` : ''
  useEffect(() => { if (v) { saved.current = v.draft; set({ draft: v.draft, editing: false }) } }, [key]) // eslint-disable-line
  // Unsent text is saved as you type, so running out of time still counts.
  useEffect(() => { if (v?.stage !== 'write' || ui.draft === saved.current) return; const t = setTimeout(() => { saved.current = ui.draft; api('play/act', { ...seat, action: { type: 'draft', text: ui.draft } }).catch(() => {}) }, 900); return () => clearTimeout(t) }, [ui.draft, v?.stage, seat])
  useEffect(() => { const e = v?.stage === 'write' && v.timer?.endsAt; if (!e) return; const t = setTimeout(() => { if (uiRef.current.draft !== saved.current) { saved.current = uiRef.current.draft; api('play/act', { ...seat, action: { type: 'draft', text: uiRef.current.draft } }).catch(() => {}) } }, Math.max(0, e - serverNow() - 900)); return () => clearTimeout(t) }, [v?.stage, v?.timer?.endsAt, seat])
  useEffect(() => { const t = setTimeout(report, 120); return () => clearTimeout(t) }, [ui, report])
  useEffect(() => {
    if (!v?.ch) return
    const c = chan.current = listen(v.ch, { hello: report, buzz: () => { navigator.vibrate?.([200, 80, 200, 80, 300]); setBuzz(true); setTimeout(() => setBuzz(false), 1400) } }, ok => ok && report())
    const i = setInterval(report, 5000); addEventListener('resize', report); document.addEventListener('visibilitychange', report)
    return () => { clearInterval(i); removeEventListener('resize', report); document.removeEventListener('visibilitychange', report); chan.current = null; void rt.removeChannel(c) }
  }, [v?.ch, report])
  useEffect(() => { let l: any; const get = () => { if (!document.hidden) (navigator as any).wakeLock?.request('screen').then((x: any) => { l = x }).catch(() => {}) }; get(); document.addEventListener('visibilitychange', get); return () => { document.removeEventListener('visibilitychange', get); l?.release?.() } }, [])
  const gone = room.error instanceof ApiError && [401, 404].includes(room.error.status)
  useEffect(() => { if (gone) leave(room.error!.status === 404 ? 'That game has finished' : 'You are no longer in that game') }, [gone]) // eslint-disable-line
  if (!v) return <div className="phonewrap"><div className="phone"><main><Mid><p>{room.error?.message ?? 'Joining...'}</p></Mid></main></div></div>
  return <div className={'phonewrap' + (buzz ? ' buzz' : '')}><Phone view={v} ui={room.error ? { ...ui, error: room.error.message } : ui} setUi={setUi} act={act} snap={snap} />{v.stage === 'lobby' && <button className="leave" onClick={() => leave()}>Leave</button>}</div>
}
