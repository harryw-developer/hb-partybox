import { RealtimeClient, type RealtimeChannel } from '@supabase/realtime-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Timer } from '../shared/types.ts'

/** Where the site lives, e.g. https://name.github.io/hb-partybox/ . Join links and QR codes are built from this. */
export const SITE = location.origin + import.meta.env.BASE_URL
export const ADDRESS = (location.host + import.meta.env.BASE_URL).replace(/\/$/, '')
const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? import.meta.env.BASE_URL + 'api/' : 'https://hscrebmqjapqxdhaylod.supabase.co/functions/v1/partybox/'
export const photoUrl = (id: string) => `${API}photo/${id}`
const KEY = 'pb-host'
export const endSession = () => localStorage.removeItem(KEY)
export class ApiError extends Error { constructor(m: string, public status: number) { super(m) } }
export async function api<T = any>(path: string, body: object = {}): Promise<T> {
  let r: Response; const host = path.startsWith('host/') && localStorage.getItem(KEY)
  try { r = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(host ? { 'x-partybox': host } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) }) } catch { throw new ApiError('No connection. Trying again.', 0) }
  const j: any = await r.json().catch(() => ({ error: 'Something went wrong. Try again.' }))
  if (!r.ok) throw new ApiError(j.error ?? 'Something went wrong. Try again.', r.status)
  if (path.startsWith('host/') && typeof j.session === 'string') localStorage.setItem(KEY, j.session)
  return j
}
// Publishable key: safe in the browser. It can only listen for "something changed" pings.
export const rt = new RealtimeClient('wss://hscrebmqjapqxdhaylod.supabase.co/realtime/v1', { params: { apikey: 'sb_publishable_YnJ_7_xPLACDanPkk6pyVg_IV37K55s' } })
export function listen(topic: string, on: Record<string, (p: any) => void>, status?: (ok: boolean) => void): RealtimeChannel {
  const c = rt.channel(topic, { config: { broadcast: { self: false } } })
  for (const [event, f] of Object.entries(on)) c.on('broadcast', { event }, m => f(m.payload))
  c.subscribe(s => status?.(s === 'SUBSCRIBED')); return c
}
let offset = 0
export const serverNow = () => Date.now() + offset
interface Sync<V> { v: number; now: number; view: V; topic?: string }
/** Keeps one view of the room fresh: realtime ping, then fetch. Polls as a safety net if realtime drops. */
export function useRoom<V>(fetcher: () => Promise<Sync<V>>, topicOf: (s: Sync<V>) => string, timerOf: (v: V) => Timer | null, jitter = 0) {
  const [state, set] = useState<Sync<V> | null>(null), [live, setLive] = useState(false), [error, setError] = useState<ApiError | null>(null)
  const ver = useRef(0), busy = useRef(false), again = useRef(false), f = useRef(fetcher); f.current = fetcher
  const accept = useCallback((s: Sync<V>) => { if (s.v >= ver.current) { ver.current = s.v; set(p => ({ ...s, topic: s.topic ?? p?.topic })) } setError(null) }, [])
  const sync = useCallback(async () => {
    if (busy.current) { again.current = true; return }
    busy.current = true
    try { const t = Date.now(), s = await f.current(), rtt = Date.now() - t; const o = s.now + rtt / 2 - Date.now(); offset = offset ? offset * 0.7 + o * 0.3 : o; accept(s) } catch (e) { setError(e as ApiError) }
    busy.current = false; if (again.current) { again.current = false; void sync() }
  }, [accept])
  const topic = state ? topicOf(state) : null
  useEffect(() => { void sync(); const wake = () => { if (!document.hidden) void sync() }; document.addEventListener('visibilitychange', wake); addEventListener('online', wake); return () => { document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake) } }, [sync])
  useEffect(() => { const t = setInterval(sync, live ? 20000 : 2500); return () => clearInterval(t) }, [live, sync])
  useEffect(() => { if (!topic) return; const c = listen(topic, { v: p => { if (p.gone || p.v > ver.current) void sync() } }, ok => { setLive(ok); if (ok) void sync() }); return () => { void rt.removeChannel(c) } }, [topic, sync])
  const ends = state ? timerOf(state.view)?.endsAt : null
  useEffect(() => { if (!ends) return; let t = setTimeout(function go() { void sync(); t = setTimeout(go, 1500) }, Math.max(0, ends - serverNow()) + 80 + Math.random() * jitter); return () => clearTimeout(t) }, [ends, sync, jitter])
  return { view: state?.view ?? null, live, error, sync, accept }
}
export function useLeft(t: Timer | null | undefined) {
  const [, tick] = useState(0)
  useEffect(() => { if (!t?.endsAt) return; const i = setInterval(() => tick(x => x + 1), 200); return () => clearInterval(i) }, [t?.endsAt])
  if (!t) return null
  const ms = t.endsAt ? Math.max(0, t.endsAt - serverNow()) : t.left
  return { secs: Math.ceil(ms / 1000), frac: Math.min(1, ms / t.total), paused: !t.endsAt }
}
