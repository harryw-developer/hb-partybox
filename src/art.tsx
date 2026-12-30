import QRCode from 'qrcode'
import { useMemo } from 'react'
import { photoUrl } from './net.ts'
import { onColour, typeInfo, type CardType, type Look } from '../shared/types.ts'
export const letter = (n: number) => String.fromCharCode(64 + n)
/** Colours and lettering for a view, from the host's chosen look. */
export function paint(l: Look, t?: CardType | null) {
  const c = t ? typeInfo(l, t).colour : l.cMain, on = onColour(c)
  return { cls: `${on === '#ffffff' ? ' on-dark' : ''}${l.motion ? '' : ' still'}${l.tilt ? '' : ' straight'} pat-${l.pattern}`, style: { '--type': c, '--on': on, ...(l.slipFont === 'hand' ? {} : { '--hand': l.slipFont === 'heavy' ? 'var(--disp)' : "'Outfit Variable'" }) } as React.CSSProperties }
}
const HAIR = ['#ffc61a', '#d9402f', '#3b2a22', '#7b4fc9', '#2f8f6b', '#e97bb0', '#2d6cdf', '#c9c4bd', '#ef7f1a', '#17151c', '#8a5a34', '#29b3c2']
const SKIN = ['#f6cfe4', '#ffd9bd', '#c98a5e', '#f3c7a6', '#8c5636', '#fbe0cf']
type Mood = 'flat' | 'cross' | 'smug' | 'shock'
export function Face({ i = 0, mood = 'flat', size = 48 }: { i?: number; mood?: Mood; size?: number | string }) {
  const long = i % 3
  return <svg viewBox="0 0 64 64" width={size} height={size} style={{ display: 'block', flex: 'none' }} aria-hidden>
    <path d={long === 0 ? 'M8 54C4 22 18 6 33 6s28 16 23 48l-13-2V22H20l1 31z' : long === 1 ? 'M12 40C8 16 20 5 33 5s24 12 20 34l-9-4V20H20v17z' : 'M10 36C4 20 14 4 30 6 40 0 58 12 54 34l-8-6-4-9-22 4-3 12z'} fill={HAIR[i % 12]} stroke="#17151c" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M17 29l28-10 1 19c0 12-7 19-15 19s-14-8-14-18z" fill={SKIN[(i * 5) % 6]} />
    <circle cx="26" cy="34" r={mood === 'shock' ? 3.2 : 2.2} fill="#17151c" /><circle cx="38" cy="32" r={mood === 'shock' ? 3.2 : 2.2} fill="#17151c" />
    {mood === 'cross' && <path d="M21 27l8 4M43 24l-8 5" stroke="#17151c" strokeWidth="2.4" strokeLinecap="round" />}
    {mood === 'shock' ? <ellipse cx="32" cy="46" rx="3.500" ry="5" fill="#17151c" /> : <path d={mood === 'smug' ? 'M25 44q8 6 13-3' : mood === 'cross' ? 'M26 48q6-6 12-2' : 'M26 46l12-2'} stroke="#17151c" strokeWidth="2.6" strokeLinecap="round" fill="none" />}
  </svg>
}
export function KarenFigure({ className = '' }: { className?: string }) {
  return <svg className={'figure ' + className} viewBox="0 0 220 340" aria-hidden>
    <path d="M84 250h20v66H84zM124 250h20v66h-20z" fill="#f6cfe4" /><path d="M70 312h36v18H62q-2-14 8-18zM124 312h28q14 4 12 18h-40z" fill="#17151c" />
    <path className="arm" d="M146 140l34 28 18-52" fill="none" stroke="#d9402f" strokeWidth="22" strokeLinejoin="round" /><g className="arm"><circle cx="200" cy="104" r="11" fill="#f6cfe4" /><path d="M202 98l5-26" stroke="#f6cfe4" strokeWidth="9" strokeLinecap="round" /></g>
    <path d="M82 138l-42 40 28 34" fill="none" stroke="#d9402f" strokeWidth="22" strokeLinejoin="round" /><circle cx="72" cy="214" r="10" fill="#f6cfe4" />
    <path d="M84 126h60l28 132H56z" fill="#d9402f" />
    <path d="M58 122C46 52 78 18 116 18s66 36 54 102l-30-2V58L88 72v50z" fill="#ffc61a" stroke="#17151c" strokeWidth="4" strokeLinejoin="round" /><path d="M84 74l54-20 4 40c0 24-14 38-30 38S82 118 82 98z" fill="#f6cfe4" />
    <circle cx="100" cy="84" r="4.500" fill="#17151c" /><circle cx="126" cy="80" r="4.500" fill="#17151c" /><path d="M100 109l28-4" stroke="#17151c" strokeWidth="5" strokeLinecap="round" />
  </svg>
}
export const Wordmark = ({ word = 'Karen' }: { word?: string }) => <span className="wordmark" role="img" aria-label={word}>{[...word].map((c, i) => <span key={i} aria-hidden style={{ transform: `rotate(${[-5, 4, -7, 5, -3, 6, -4, 3][i % 8]}deg) translateY(${[0, 4, -4, 3, -2][i % 5]}%)` }}>{c === ' ' ? '\u00a0' : c}</span>)}</span>
export const Star = ({ on, i = 0 }: { on: boolean; i?: number }) => <svg className={'star' + (on ? '' : ' off')} style={{ rotate: `${[-8, 5, -3, 9, -6][i % 5]}deg` }} viewBox="0 0 24 24" aria-hidden><path d="M12 1.500l3.100 6.900 7.500.8-5.600 5 1.600 7.400L12 17.800l-6.600 3.800L7 14.200l-5.600-5 7.500-.8z" /></svg>
export const Stars = ({ n, max }: { n: number; max: number }) => <span className="stars" role="img" aria-label={`${n} of ${max} stars left`}>{Array.from({ length: max }, (_, i) => <Star key={i} i={i} on={i < n} />)}</span>
export function QR({ text }: { text: string }) {
  const d = useMemo(() => { const q = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules; let p = ''; for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.get(y, x)) p += `M${x} ${y}h1v1h-1z`; return { p, n: q.size } }, [text])
  return <svg className="qr" viewBox={`-2 -2 ${d.n + 4} ${d.n + 4}`} shapeRendering="crispEdges" role="img" aria-label="QR code to join"><path d={`M-2-2h${d.n + 4}v${d.n + 4}h-${d.n + 4}z`} fill="#fff" /><path d={d.p} fill="#17151c" /></svg>
}
export const fillGap = (text: string, fill: string) => text.split('____').reduce((a, t) => a + (/(^|[.!?]\s+)$/.test(a) ? fill : fill.charAt(0).toLowerCase() + fill.slice(1)) + t)
export function Prompt({ text, fill }: { text: string; fill?: string }) { return <>{text.split('____').map((t, i, all) => <span key={i}>{i > 0 && (fill ? <mark>{/(^|[.!?]\s+)$/.test(all[i - 1]!) ? fill : fill.charAt(0).toLowerCase() + fill.slice(1)}</mark> : <span className="gap" aria-label="blank" />)}{t}</span>)}</> }

/** A player's photo, or their cartoon face if they have none. */
export function Avatar({ p, size, mood }: { p: { avatar: number; photo?: string; name: string }; size: number | string; mood?: Mood }) {
  return p.photo ? <img className={'ph' + (mood ? ' ' + mood : '')} src={photoUrl(p.photo)} alt="" style={{ width: size, height: size === '100%' ? 'auto' : size }} /> : <Face i={p.avatar} size={size} mood={mood} />
}
const BADGE = ['#1a73e8', '#d93025', '#188038', '#a142f4', '#e8710a', '#007b83', '#c5221f', '#5f6368']
const GStar = ({ on }: { on: boolean }) => <svg viewBox="0 0 24 24" aria-hidden><path d="M12 17.300l6.200 3.700-1.600-7L22 9.200l-7.200-.6L12 2 9.200 8.600 2 9.200l5.500 4.800-1.700 7z" fill={on ? '#fbbc04' : '#dadce0'} /></svg>
/** A review laid out the way people know from online maps: picture, name, one star out of five. */
export function Review({ who, face, tag, when, children, className = '', style }: { who: string; face?: React.ReactNode; tag?: string; when?: string; children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  const n = [...who].reduce((a, c) => a + c.charCodeAt(0), 0)
  return <article className={'rv ' + className} style={style}><header><div className="rv-pic">{face ?? <i style={{ background: BADGE[n % 8] }}>{tag ?? who.trim()[0]?.toUpperCase() ?? '?'}</i>}</div><div><b>{who}</b><small>1 review</small></div></header>
    <div className="rv-stars" role="img" aria-label="1 star out of 5">{[1, 2, 3, 4, 5].map(i => <GStar key={i} on={i === 1} />)}<strong>1.0</strong>{when && <span>{when}</span>}</div><div className="rv-text">{children}</div></article>
}
export const Outside = ({ src }: { src?: string }) => src ? <img src={src.startsWith('/') ? import.meta.env.BASE_URL + src.slice(1) : src} alt="" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.display = 'none' }} /> : null
