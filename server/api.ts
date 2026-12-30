import type { Card, Room } from '../shared/types.ts'
import { DECK } from '../shared/deck.ts'
import { expire, GameError, hostAct, join, newRoom, playerAct, sanitizeCard, sanitizeItem, sanitizeLook, sanitizeSettings, uid, upgrade, type Result } from '../shared/engine.ts'
import { hostView, playerView, screenView } from '../shared/views.ts'
import { parsePlaces, parseReviews } from '../shared/google.ts'

export interface Env { SUPABASE_URL: string; SUPABASE_KEY: string; GATEWAY_SECRET: string; SETUP_CODE?: string }
class Http extends Error { status: number; constructor(status: number, m: string) { super(m); this.status = status } }
const enc = new TextEncoder()
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('')
const unhex = (s: string) => new Uint8Array((s.match(/../g) ?? []).map(x => parseInt(x, 16)))
const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)))
const same = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0 }
const pbkdf = async (pass: string, salt: Uint8Array) => hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as Uint8Array<ArrayBuffer>, iterations: 100000 }, await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']), 256))
const aes = async (env: Env) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode('reviews:' + env.GATEWAY_SECRET)), 'AES-GCM', false, ['encrypt', 'decrypt'])

function gateway(env: Env, fn = 'partybox_gateway') {
  return async <T = any>(op: string, args: object = {}): Promise<T> => {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: env.SUPABASE_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ secret: env.GATEWAY_SECRET, op, args }) })
    if (!r.ok) { console.error('gateway', op, r.status, (await r.text()).slice(0, 300)); throw new Http(502, 'The database did not respond. Try again.') }
    return r.json() as Promise<T>
  }
}
type DB = ReturnType<typeof gateway>
/** SerpApi takes its key as a query parameter, so these calls only ever happen here on the server. */
async function serp(key: string, q: Record<string, string>): Promise<any> {
  const r = await fetch('https://serpapi.com/search.json?' + new URLSearchParams({ ...q, api_key: key }), { signal: AbortSignal.timeout(25000) }).catch(() => { throw new Http(504, 'SerpApi took too long. Try again.') })
  const j: any = await r.json().catch(() => ({}))
  if (j.error && /hasn't returned any results/i.test(j.error)) return {}
  if (!r.ok || j.error) throw new Http(400, 'SerpApi said: ' + String(j.error ?? r.status).replaceAll(key, '[key]').slice(0, 250)); return j
}
async function serpLeft(key: string): Promise<number | null> {
  const r = await fetch('https://serpapi.com/account.json?' + new URLSearchParams({ api_key: key }), { signal: AbortSignal.timeout(15000) }).catch(() => { throw new Http(504, 'SerpApi took too long. Try again.') }), j: any = await r.json().catch(() => ({}))
  if (!r.ok || j.error) throw new Http(400, 'SerpApi said: ' + String(j.error ?? r.status).replaceAll(key, '[key]').slice(0, 250)); return j.total_searches_left ?? null
}
// The library can hold hundreds of cards, so keep it in memory briefly instead of reading it on every tap.
let shelf: { at: number; cards: Card[] } | null = null
const deck = async (db: DB): Promise<Card[]> => { if (!shelf || Date.now() - shelf.at > 15000) shelf = { at: Date.now(), cards: await db<Card[]>('doc_list', { kind: 'card' }) }; return [...shelf.cards, ...DECK] }
/** Accepts only a small JPEG, which is what the join page makes. */
function jpeg(x: unknown): string | null {
  if (!x) return null
  const m = /^data:image\/jpeg;base64,(\/9j\/[A-Za-z0-9+/]+={0,2})$/.exec(String(x)); if (!m || m[1]!.length > 110_000) throw new Http(400, 'That photo did not work. Take another.')
  return m[1]!
}

async function load(db: DB, by: { id?: string; code?: string }) {
  const r = await db<{ id: string; v: number; state: Room } | null>('room_get', by)
  if (!r) throw new Http(404, 'No game found with that code'); upgrade(r.state); return r
}
/** Optimistic write: re-run the change on the newest state if someone else saved first. */
async function mutate<T>(db: DB, id: string, fn: (r: Room) => (Result & { extra?: T }) | null) {
  for (let i = 0; i < 30; i++) {
    const cur = await load(db, { id }), res = fn(cur.state)
    if (!res) return { v: cur.v, room: cur.state, extra: undefined }
    const v = await db<number | null>('room_save', { id, v: cur.v, state: res.room, notify: !res.silent, hist: res.push ? 'push' : 'none' })
    if (v) return { v, room: res.room, extra: res.extra }
    await new Promise(ok => setTimeout(ok, 15 + Math.random() * 40 * Math.min(i + 1, 8)))
  }
  throw new Http(409, 'Very busy. Try again.')
}

/** Every request, for the live Supabase function (edge.ts) and the local server (scripts/dev.mjs). */
export async function handle(request: Request, env: Env, path: string): Promise<Response> {
  const json = (data: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } })
  try {
    const pics = gateway(env, 'partybox_photos')
    if (request.method === 'GET' && /^photo\/\w{28}$/.test(path)) {
      const data = await pics<string | null>('get', { id: path.slice(6) }); if (!data) return json({ error: 'Not found' }, 404)
      return new Response(Uint8Array.from(atob(data), c => c.charCodeAt(0)), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400, immutable', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' } })
    }
    if (request.method !== 'POST') return json({ error: 'Not found' }, 404)
    if (!request.headers.get('content-type')?.includes('application/json')) throw new Http(415, 'Expected JSON')
    const raw = await request.text(); if (raw.length > 400_000) throw new Http(413, 'Too large')
    const b = JSON.parse(raw || '{}'), db = gateway(env), acc = gateway(env, 'partybox_accounts'), now = Date.now()
    const ip = (await sha((request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local') + env.GATEWAY_SECRET)).slice(0, 24)
    const limit = async (name: string, max: number, secs: number) => { if (!(await db<boolean>('rate', { key: `${name}:${ip}`, max, secs }))) throw new Http(429, 'Too many tries. Wait a few minutes.') }
    // Browsers block cookies between the site and this server, so hosts send their session in a header.
    const session = /^[\w-]{20,80}$/.exec(request.headers.get('x-partybox') ?? '')?.[0]
    const signIn = async (id: string) => { const t = uid(40); await acc('session_add', { hash: await sha(t), id }); return json({ session: t }) }
    const sync = (v: number, view: unknown) => json({ v, now: Date.now(), view })
    const tickIfDue = async (cur: { id: string; v: number; state: Room }) => {
      if (!cur.state.timer?.endsAt || now < cur.state.timer.endsAt) return { v: cur.v, room: cur.state }
      const d = await deck(db); return mutate(db, cur.id, r => expire(r, d, Date.now()))
    }

    /* ----- players and big screen ----- */
    if (path === 'join') {
      await limit('join', 60, 600)
      const cur = await load(db, { code: String(b.code ?? '').toUpperCase() })
      if (b.check) { join(cur.state, b.name, 0, now); return json({ photos: cur.state.control.photos }) }
      const data = cur.state.control.photos === 'off' ? null : jpeg(b.photo), photo = data ? uid(28) : undefined
      if (!data && cur.state.control.photos === 'must') throw new Http(400, 'Take a quick photo first')
      if (data) { join(cur.state, b.name, 0, now); if (!(await pics<boolean>('add', { id: photo, room: cur.id, data }))) throw new Http(400, 'This room has too many photos') }
      try {
        const m = await mutate(db, cur.id, r => { const j = join(r, b.name, b.avatar, Date.now(), false, photo); return { room: j.room, extra: { id: j.player.id, token: j.player.token } } })
        return json({ ...m.extra, code: m.room.code, topic: m.room.topic })
      } catch (e) { if (photo) await pics('drop', { id: photo }); throw e }
    }
    if (path === 'play/sync' || path === 'play/act' || path === 'play/photo') {
      const cur = await load(db, { code: String(b.code ?? '').toUpperCase() })
      const auth = (r: Room) => { const p = Object.values(r.players).find(p => same(p.token, String(b.token ?? ''))); if (!p) throw new Http(401, 'You are no longer in this game'); return p }
      const me = auth(cur.state)
      if (path === 'play/sync') { const s = await tickIfDue(cur); return json({ v: s.v, now: Date.now(), topic: s.room.topic, view: playerView(s.room, me.id) }) }
      if (path === 'play/photo') {
        await limit('photo', 60, 600)
        if (cur.state.control.photos === 'off') throw new Http(400, 'Photos are off in this game')
        const data = jpeg(b.photo), id = uid(28), old = me.photo; if (!data) throw new Http(400, 'Take a photo first')
        if (!(await pics<boolean>('add', { id, room: cur.id, data }))) throw new Http(400, 'This room has too many photos')
        const m = await mutate(db, cur.id, r => { auth(r); const room = structuredClone(r); Object.assign(room.players[me.id]!, { photo: id, retake: undefined }); return { room } })
        if (old) await pics('drop', { id: old }); return sync(m.v, playerView(m.room, me.id))
      }
      const d = b.action?.type === 'draft' ? [] : await deck(db)
      const m = await mutate(db, cur.id, r => { auth(r); return playerAct(r, me.id, b.action, d, Date.now()) })
      return sync(m.v, playerView(m.room, me.id))
    }
    if (path === 'screen/sync') {
      const cur = await load(db, { code: String(b.code ?? '').toUpperCase() })
      if (!same(cur.state.screenToken, String(b.token ?? ''))) throw new Http(401, 'Open the big screen again from the host panel')
      const s = await tickIfDue(cur); return json({ v: s.v, now: Date.now(), topic: s.room.topic, view: screenView(s.room) })
    }

    /* ----- host accounts ----- */
    const me = session ? await acc<{ id: string; username: string; role: 'owner' | 'host' } | null>('session_user', { hash: await sha(session) }) : null
    const username = String(b.username ?? '').trim().toLowerCase(), pass = String(b.pass ?? '')
    const strong = () => { if (pass.length < 8 || pass.length > 200) throw new Http(400, 'Use a password of at least 8 characters') }
    if (path === 'host/status') return json({ accounts: (await acc<number>('count')) > 0, user: me && { username: me.username, role: me.role } })
    if (path === 'host/signup') {
      await limit('signup', 15, 900)
      if (!/^[a-z0-9._-]{3,20}$/.test(username)) throw new Http(400, 'Usernames are 3 to 20 letters, numbers, dots or dashes')
      strong()
      const code = String(b.code ?? '').trim().toLowerCase(), salt = crypto.getRandomValues(new Uint8Array(16))
      const r = await acc<{ id?: string; error?: string }>('signup', { username, salt: hex(salt), hash: await pbkdf(pass, salt), setup: !!env.SETUP_CODE && same(code, env.SETUP_CODE), invite: await sha('invite:' + code) })
      if (r.error === 'taken') throw new Http(400, 'That username is taken')
      if (!r.id) throw new Http(403, "That invite code isn't right, or it has been used")
      return signIn(r.id)
    }
    const check = async (by: object, pw: string) => { // Same work whether or not the account exists, so timing gives nothing away.
      const u = await acc<{ id: string; salt: string; hash: string } | null>('user', by), ok = same(await pbkdf(pw, unhex(u?.salt ?? '00'.repeat(16))), u?.hash ?? ''); return ok ? u!.id : null
    }
    if (path === 'host/login') {
      await limit('login', 15, 900)
      if (!(await db<boolean>('rate', { key: 'login-name:' + username.slice(0, 20), max: 40, secs: 900 }))) throw new Http(429, 'Too many tries. Wait a few minutes.')
      const id = await check({ username }, pass.slice(0, 200)); if (!id) throw new Http(403, 'That username or password is not right')
      return signIn(id)
    }
    if (!me) throw new Http(401, 'Sign in as host')
    const owner = () => { if (me.role !== 'owner') throw new Http(403, 'Only the owner can do that') }

    /* ----- host ----- */
    switch (path) {
      case 'host/logout': await db('session_del', { hash: await sha(session!) }); return json({ ok: true })
      case 'host/pass': {
        await limit('login', 15, 900); strong()
        if (!(await check({ id: me.id }, String(b.old ?? '')))) throw new Http(403, 'Your current password is not right')
        const salt = crypto.getRandomValues(new Uint8Array(16)); await acc('set_pass', { id: me.id, salt: hex(salt), hash: await pbkdf(pass, salt) }); return signIn(me.id)
      }
      case 'host/people': owner(); return json({ users: await acc('users'), invites: await acc('invites') })
      case 'host/invite': { owner(); const code = uid(10); await acc('invite_add', { hash: await sha('invite:' + code), label: String(b.label ?? '').slice(0, 40), by: me.id }); return json({ code }) }
      case 'host/uninvite': owner(); await acc('invite_del', { id: String(b.id) }); return json({ ok: true })
      case 'host/removeuser': owner(); await acc('user_del', { id: String(b.id) }); return json({ ok: true })
      case 'host/rooms': await pics('sweep'); return json(await db('room_list'))
      case 'host/create': {
        for (let i = 0; i < 8; i++) {
          const code = Array.from(crypto.getRandomValues(new Uint8Array(4)), x => 'BCDFGHJKLMNPQRSTVWXZ'[x % 20]).join('')
          const r = newRoom(code, b.title, Array.isArray(b.playlist) ? b.playlist : [], b.look)
          if (await db<boolean>('room_add', { id: r.id, code, topic: r.topic, state: r })) return json({ id: r.id, code })
        }
        throw new Http(500, 'Could not make a code. Try again.')
      }
      case 'host/close': await db('room_del', { id: b.id }); return json({ ok: true })
      case 'host/sync': { const s = await tickIfDue(await load(db, { id: b.id })); return sync(s.v, hostView(s.room)) }
      case 'host/act': {
        if (b.action?.type === 'undo') {
          for (let i = 0; i < 20; i++) {
            const cur = await load(db, { id: b.id }), prev = await db<Room | null>('room_prev', { id: b.id })
            if (!prev) throw new Http(400, 'Nothing left to undo')
            const room: Room = { ...upgrade(prev), look: cur.state.look, control: cur.state.control, fx: cur.state.fx, log: [...cur.state.log, { at: now, who: me.username, text: 'used undo' }].slice(-150), players: cur.state.players, locked: cur.state.locked, screen: cur.state.screen, devices: cur.state.devices }
            // Come back paused, so an old deadline can't fire straight away.
            if (room.timer?.endsAt) room.timer = { ...room.timer, endsAt: null, left: Math.max(15000, Math.min(room.timer.total, room.timer.left)) }
            const v = await db<number | null>('room_save', { id: b.id, v: cur.v, state: room, hist: 'pop' }); if (v) return sync(v, hostView(room))
          }
          throw new Http(409, 'Very busy. Try again.')
        }
        const d = await deck(db); let gone: string[] = []
        const m = await mutate(db, b.id, r => { const res = hostAct(r, b.action, d, Date.now(), me.username), still = new Set(Object.values(res.room.players).map(p => p.photo)); gone = Object.values(r.players).flatMap(p => p.photo && !still.has(p.photo) ? [p.photo] : []); return res })
        for (const id of gone) await pics('drop', { id })
        return sync(m.v, hostView(m.room))
      }
      case 'host/library': return json({ cards: await db('doc_list', { kind: 'card' }), playlists: await db('doc_list', { kind: 'playlist' }), presets: await db('doc_list', { kind: 'preset' }), reviews: !!(await db('config_get', { key: 'serpapi' })) })
      case 'host/card': {
        const cards = (Array.isArray(b.cards) ? b.cards : [b.card]).slice(0, 200).map(sanitizeCard)
        for (const c of cards) await db('doc_put', { id: c.id, kind: 'card', data: c }); shelf = null; return json(cards)
      }
      case 'host/playlist': { const p = { id: String(b.id || uid()).slice(0, 40), name: String(b.name || 'Playlist').slice(0, 60), items: (b.items ?? []).slice(0, 40).map(sanitizeItem) }; await db('doc_put', { id: p.id, kind: 'playlist', data: p }); return json(p) }
      case 'host/delete': await db('doc_del', { id: b.id }); shelf = null; return json({ ok: true })
      case 'host/preset': { const p = { id: String(b.id || uid()).slice(0, 40), name: String(b.name || 'Preset').slice(0, 40), kind: b.kind === 'look' ? 'look' : 'settings', value: b.kind === 'look' ? sanitizeLook(b.value) : sanitizeSettings(b.value) }; await db('doc_put', { id: p.id, kind: 'preset', data: p }); return json(p) }
      case 'host/reviewkey': {
        owner(); if (!b.key) { await db('config_del', { key: 'serpapi' }); return json({ left: null }) }
        const key = String(b.key).trim(), left = await serpLeft(key), iv = crypto.getRandomValues(new Uint8Array(12))
        const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(env), enc.encode(key))
        await db('config_set', { key: 'serpapi', value: { iv: hex(iv), data: hex(data) } }); return json({ left })
      }
      case 'host/places': case 'host/reviews': case 'host/credit': {
        const k = await db<{ iv: string; data: string } | null>('config_get', { key: 'serpapi' }); if (!k) throw new Http(400, 'Add your SerpApi key first')
        const key = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unhex(k.iv) }, await aes(env), unhex(k.data)))
        if (path === 'host/credit') return json({ left: await serpLeft(key) })
        if (path === 'host/places') { const q = String(b.query ?? '').trim().slice(0, 200); if (!q) throw new Http(400, 'Type what to look for'); return json(parsePlaces(await serp(key, { engine: 'google_maps', type: 'search', q, hl: 'en' }))) }
        const id = String(b.place?.id ?? ''); if (!id) throw new Http(400, 'Choose a place')
        const sort = ['ratingLow', 'newestFirst', 'qualityScore', 'ratingHigh'].includes(b.sort) ? b.sort : 'ratingLow'
        const j = await serp(key, { engine: 'google_maps_reviews', [id.startsWith('0x') ? 'data_id' : 'place_id']: id, sort_by: sort, hl: 'en', ...(b.next ? { next_page_token: String(b.next).slice(0, 2000), num: '20' } : {}) })
        return json({ reviews: parseReviews(j, b.place, Math.min(5, Math.max(1, +b.maxStars || 1))), next: j.serpapi_pagination?.next_page_token ?? null })
      }
    }
    return json({ error: 'Not found' }, 404)
  } catch (e) {
    if (e instanceof GameError) return json({ error: e.message }, 400)
    if (e instanceof Http) return json({ error: e.message }, e.status)
    if (e instanceof SyntaxError) return json({ error: 'Bad request' }, 400)
    console.error(e); return json({ error: 'Something went wrong. Try again.' }, 500)
  }
}
