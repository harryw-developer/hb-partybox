// Plays a whole night over the real API with many phones at once.
// Usage: node tests/simulate.ts <server address, no slash at the end> <file holding a host session token> [players]
import { readFileSync } from 'node:fs'
import { RealtimeClient } from '@supabase/realtime-js'
const [base, file, n = '16'] = process.argv.slice(2), session = readFileSync(file!, 'utf8').trim()
const lat: number[] = []
const call = async (p: string, b: object, host = false) => { const t = Date.now(); const r = await fetch(`${base}/${p}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(host ? { 'x-partybox': session } : {}) }, body: JSON.stringify(b) }); lat.push(Date.now() - t); const j: any = await r.json(); if (!r.ok) throw new Error(`${p} ${r.status} ${j.error}`); return j }
const refused = async (what: string, f: () => Promise<unknown>) => { try { await f() } catch { return console.log('ok   refused:', what) } throw new Error('NOT REFUSED: ' + what) }
const room = await call('host/create', { title: 'Simulation', playlist: [{ kind: 'karen', title: 'K', settings: { nReviewed: 1, nBlank: 1, nWrite: 1, nManager: 1, endMode: 'rounds', readSecs: 0, arriveSecs: 0, categorySecs: 0, presentMode: 'one', presentSecs: 0 } }] }, true)
const act = (action: object) => call('host/act', { id: room.id, action }, true)
try {
  await act({ type: 'control', patch: { maxPlayers: 24, photos: 'ask' } })
  let hv = await call('host/sync', { id: room.id }, true), pings = 0
  const rt = new RealtimeClient('wss://hscrebmqjapqxdhaylod.supabase.co/realtime/v1', { params: { apikey: 'sb_publishable_YnJ_7_xPLACDanPkk6pyVg_IV37K55s' } })
  const ch = rt.channel(hv.view.room.topic); ch.on('broadcast', { event: 'v' }, () => { pings++ }); await new Promise<void>((ok, no) => { ch.subscribe(s => s === 'SUBSCRIBED' && ok()); setTimeout(() => no(new Error('realtime did not connect')), 9000) })
  const seats = await Promise.all(Array.from({ length: +n }, (_, i) => call('join', { code: room.code, name: 'Sim ' + i, avatar: i, photo: 'data:image/jpeg;base64,' + readFileSync('public/places/beach.jpg').subarray(0, 24000).toString('base64') })))
  console.log('ok  ', seats.length, 'players joined at the same moment')
  { const p: any = (await call('host/sync', { id: room.id }, true)).view.players[seats[0].id].me.photo, g = await Promise.all(Array.from({ length: 16 }, () => fetch(`${base}/photo/${p}`))); if (g.some(x => x.status !== 200)) throw new Error('photo missing'); console.log('ok   photos stored and served') }
  await refused('no photo when one is required', async () => { await act({ type: 'control', patch: { photos: 'must' } }); await call('join', { code: room.code, name: 'Nobody' }) })
  await refused('host action without sign-in', () => call('host/act', { id: room.id, action: { type: 'next' } }))
  await refused('wrong player token', () => call('play/sync', { code: room.code, token: 'x'.repeat(28) }))
  await refused('wrong screen token', () => call('screen/sync', { code: room.code, token: 'nope' }))
  await refused('duplicate name', () => call('join', { code: room.code, name: 'sim 3' }))
  await act({ type: 'next' }); await act({ type: 'next' })
  for (let round = 1; round <= 4; round++) {
    await Promise.all(seats.map((s, i) => call('play/act', { ...s, action: { type: 'answer', text: `${'abcdefghijklmnop'[i % 16]!.repeat(9)}. We are very sorry to hear about your visit and have spoken to the prawn at length. He feels you were rude first.` } })))
    { let h = await call('host/sync', { id: room.id }, true), n0 = 0; if (h.view.room.stage !== 'present') throw new Error('expected present, got ' + h.view.room.stage); while (h.view.room.stage === 'present') { h = await act({ type: 'next' }); n0++ } if (n0 !== +n + 1) throw new Error('presented ' + n0 + ' answers') }
    const views = await Promise.all(seats.map(s => call('play/sync', s)))
    if (views.some(v => v.view.stage !== 'vote')) throw new Error('not everyone reached voting')
    if (views[0].view.options.length !== +n + 1) throw new Error('different answers were merged: ' + views[0].view.options.length)
    await Promise.all(views.map((v, i) => { const o = v.view.options.filter((x: any) => !x.mine); return call('play/act', { ...seats[i], action: { type: 'vote', option: o[(i * 3) % o.length].id } }) }))
    hv = await call('host/sync', { id: room.id }, true); if (hv.view.room.stage !== 'reveal') throw new Error('expected reveal, got ' + hv.view.room.stage)
    while (hv.view.room.stage === 'reveal') hv = await act({ type: 'next' })
    const votes = Object.keys(hv.view.room.game.votes).length; console.log('ok   round', round, votes, 'votes counted'); if (votes !== +n) throw new Error('lost votes')
    if (round === 1) { hv = await act({ type: 'undo' }); if (hv.view.room.stage !== 'reveal') throw new Error('undo failed'); hv = await act({ type: 'next' }); console.log('ok   undo and redo') }
    hv = await act({ type: 'next' })
  }
  if (hv.view.room.stage !== 'final') throw new Error('expected final'); console.log('ok   final, winners:', hv.view.screen.winners.join(', '))
  await new Promise(r => setTimeout(r, 800)); console.log(pings > 20 ? 'ok  ' : 'FAIL', pings, 'realtime pings received')
  lat.sort((a, b) => a - b); console.log(`speed: typical ${lat[lat.length >> 1]}ms, slowest 5% ${lat[Math.floor(lat.length * .95)]}ms, ${lat.length} calls`); await rt.disconnect()
} finally { await call('host/close', { id: room.id }, true) }
process.exit(0)
