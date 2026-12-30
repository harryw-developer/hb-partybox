import { existsSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { DECK } from '../shared/deck.ts'
import { expire, hostAct, join, newRoom, playerAct, sameAnswer, starsOf, sanitizeSettings, tidy, upgrade } from '../shared/engine.ts'
import { playerView, screenView } from '../shared/views.ts'
import { makeCard, parsePlaces, parseReviews } from '../shared/google.ts'
import type { Room } from '../shared/types.ts'

function setup(settings = {}, n = 4) {
  let r = newRoom('ABCD', 'T', [{ kind: 'karen', title: 'K', settings: { readSecs: 0, categorySecs: 0, presentMode: 'all', endMode: 'either', awards: false, arriveSecs: 0, ...settings } }, { kind: 'slide', title: 'Break', text: 'Tea', secs: 5 }])
  const ids: string[] = []
  for (let i = 0; i < n; i++) { const j = join(r, 'P' + i, i, 1000 + i); r = j.room; ids.push(j.player.id) }
  return { r, ids }
}
const h = (r: Room, a: any, now = 5000) => hostAct(r, a, DECK, now).room
const p = (r: Room, id: string, a: any, now = 6000) => playerAct(r, id, a, DECK, now).room
const toWrite = (s = {}, n = 4) => { const x = setup(s, n); x.r = h(h(x.r, { type: 'next' }), { type: 'next' }); assert.equal(x.r.stage, 'write'); return x }

test('scores a round by the box rules', () => {
  let { r, ids: [a, b, c, d] } = toWrite({ minOptions: 0 })
  r = p(r, a!, { type: 'answer', text: 'zebra banana' }); r = p(r, b!, { type: 'answer', text: 'Zebra bananas' })
  r = p(r, c!, { type: 'answer', text: r.game!.queue[0]!.answer.toUpperCase() }); r = p(r, d!, { type: 'answer', text: 'violin hospital' })
  assert.equal(r.stage, 'vote', 'moves on when all are in')
  assert.equal(r.game!.options.length, 3, 'duplicate fakes shown once, real copy hidden')
  const real = r.game!.options.find(o => o.real)!, shared = r.game!.options.find(o => o.authors.length === 2)!, dd = r.game!.options.find(o => o.authors[0] === d)!
  assert.throws(() => p(r, a!, { type: 'vote', option: shared.id }), /own answer/)
  assert.throws(() => p(r, c!, { type: 'vote', option: real.id }), /voting/)
  r = p(r, a!, { type: 'vote', option: real.id }); r = p(r, b!, { type: 'vote', option: dd.id }); r = p(r, d!, { type: 'vote', option: shared.id })
  assert.equal(r.stage, 'reveal'); assert.ok(r.game!.options.at(-1)!.real, 'real answer last')
  while (r.stage === 'reveal') r = h(r, { type: 'next' })
  assert.deepEqual([a, b, c, d].map(i => r.game!.scores[i!]), [2, 1, 1, 1])
  r = h(r, { type: 'replay' }); assert.deepEqual([a, b, c, d].map(i => r.game!.scores[i!]), [0, 0, 0, 0], 'replay takes points back')
})
test('nobody can see the answer or authors early', () => {
  let { r, ids } = toWrite({ minOptions: 0 })
  const ans = r.game!.queue[0]!.answer
  for (const id of ids) assert.ok(!JSON.stringify(playerView(r, id)).includes(ans))
  assert.ok(!JSON.stringify(screenView(r)).includes(ans))
  for (const id of ids) r = p(r, id, { type: 'answer', text: 'fake ' + id })
  for (const v of [screenView(r), ...ids.map(i => playerView(r, i))]) { const s = JSON.stringify(v); assert.ok(!/"real":(true|false)|"authors"|"decoy"|"token"/.test(s)) }
})
test('starts on five stars, first to one star wins', () => {
  let { r, ids } = toWrite({ endMode: 'either' })
  assert.equal(starsOf(r.game!, ids[0]!), 5)
  r = h(r, { type: 'points', pid: ids[0], delta: 5 }); assert.equal(starsOf(r.game!, ids[0]!), 4)
  r = h(r, { type: 'points', pid: ids[0], delta: 15 }); assert.equal(starsOf(r.game!, ids[0]!), 1)
  for (let i = 0; r.stage !== 'final' && i < 30; i++) r = h(r, { type: 'next' })
  assert.deepEqual(r.game!.winners, [ids[0]]); assert.equal(r.game!.round, 0)
})
test('plays exactly the rounds asked for, with no repeats', () => {
  let { r } = setup({ nReviewed: 2, nBlank: 1, nWrite: 1, nManager: 1, endMode: 'rounds' })
  r = h(r, { type: 'next' })
  const q = r.game!.queue; assert.equal(q.length, 5); assert.equal(q.filter(c => c.type === 'reviewed').length, 2); assert.equal(new Set(q.map(c => c.id)).size, 5)
  for (let i = 0; r.stage !== 'final'; i++) { r = h(r, { type: 'next' }); assert.ok(i < 100) }
  assert.equal(r.game!.round, 4)
  r = h(r, { type: 'next' }); assert.equal(r.stage, 'final'); r = h(r, { type: 'next' }); assert.equal(r.stage, 'slide'); r = expire(r, DECK, 999999)!.room; assert.equal(r.stage, 'done')
})
test('timers save drafts, pausing stops them', () => {
  let { r, ids } = toWrite({ nReviewed: 1, nBlank: 0, nWrite: 0, nManager: 0, reviewedSecs: 30 })
  r = p(r, ids[0]!, { type: 'draft', text: 'half finished thing' })
  assert.equal(expire(r, DECK, 5000 + 29000), null)
  const paused = h(r, { type: 'pause' }, 10000); assert.equal(expire(paused, DECK, 9e9), null)
  assert.equal(h(paused, { type: 'resume' }, 20000).timer!.endsAt, 45000)
  r = expire(r, DECK, 35001)!.room; assert.equal(r.stage, 'vote'); assert.ok(r.game!.options.some(o => o.authors.includes(ids[0]!)))
})
test('rotating reader sits out and sees the answer', () => {
  let { r, ids } = setup({ reader: 'rotate' }); r = h(h(r, { type: 'next' }), { type: 'next' })
  const rd = r.game!.readerId!; assert.equal(rd, ids[0]); assert.ok(playerView(r, rd).card!.answer); assert.equal(playerView(r, ids[1]!).card!.answer, undefined)
  r = p(r, rd, { type: 'reader-next', stage: 'read', step: -1 }); assert.equal(r.stage, 'write')
  assert.throws(() => p(r, rd, { type: 'answer', text: 'x' }), /reading/); assert.throws(() => p(r, ids[1]!, { type: 'reader-next' }), /reader/)
})
test('live settings change keeps played rounds', () => {
  let { r } = toWrite({ nReviewed: 3, nBlank: 0, nWrite: 0, nManager: 0, endMode: 'rounds' }); const first = r.game!.queue[0]!.id
  const items = structuredClone(r.playlist); items[0]!.settings!.nBlank = 4; r = h(r, { type: 'playlist', items })
  assert.equal(r.game!.queue.length, 7); assert.equal(r.game!.queue[0]!.id, first); assert.equal(r.stage, 'write')
})
test('host moderation and leaving players', () => {
  let { r, ids: [a, b, c] } = toWrite({ moderate: true, minOptions: 0 }, 3)
  r = p(r, a!, { type: 'answer', text: 'aardvark' }); r = p(r, b!, { type: 'answer', text: 'submarine' }); r = p(r, c!, { type: 'answer', text: 'custard' })
  assert.equal(r.stage, 'moderate')
  const o = (id: string) => r.game!.options.find(x => x.authors.includes(id))!.id
  r = h(r, { type: 'optreal', id: o(a!) }); assert.deepEqual(r.game!.wroteReal, [a]); r = h(r, { type: 'optmerge', id: o(b!), into: o(c!) }); assert.equal(r.game!.options.length, 2)
  r = h(r, { type: 'next' }); r = h(r, { type: 'kick', pid: b }); assert.equal(Object.keys(r.players).length, 2)
})
test('answer matching', () => {
  assert.ok(sameAnswer('A paddling pool!', 'paddling pools')); assert.ok(sameAnswer('washing mashine', 'washing machine')); assert.ok(!sameAnswer('cat', 'hat')); assert.ok(!sameAnswer('meat', 'heat'))
  assert.equal(sanitizeSettings({ startStars: 2, finishStars: 9 }).finishStars, 1)
})
test('long answers that differ are never merged', () => {
  const t = 'We are very sorry to hear about your visit and we have spoken to the prawn at length. He feels you were rude first and so do we'
  assert.ok(!sameAnswer('Dear Sir. ' + t, 'Oh Brian! ' + t)); assert.ok(sameAnswer(t, t.replace('sorry', 'sory')))
})
test('google reviews become cards', () => {
  const [place] = parsePlaces({ local_results: [{ title: 'Bella Pasta House', data_id: '0x1:0x2', type: 'Italian restaurant', rating: 2.9, reviews: 80 }] }); assert.equal(place!.id, '0x1:0x2')
  const [g, ...rest] = parseReviews({ reviews: [{ review_id: 'r1', rating: 1, snippet: 'cut', extracted_snippet: { original: 'Bella was awful. The spaghetti tasted of cardboard.' }, user: { name: 'Sam' }, response: { snippet: 'Sorry Sam, that was the menu.' } }, { review_id: 'r2', rating: 5, snippet: 'Lovely place, great staff here' }] }, place!, 2); assert.equal(rest.length, 0)
  const m = makeCard(g!, 'manager'); assert.equal(m.answer, 'Sorry Sam, that was the menu.'); assert.ok(!m.prompt.includes('Bella')); assert.equal(makeCard({ ...g!, text: 'Bella Pasta House ruined my birthday.' }, 'reviewed').prompt, '[name] ruined my birthday.')
  const blank = makeCard(g!, 'blank'); assert.equal(blank.answer, 'cardboard'); assert.match(blank.prompt, /____\.$/); assert.ok(!blank.prompt.includes('Bella'))
  assert.equal(makeCard(g!, 'reviewed').answer, 'italian restaurant'); assert.equal(makeCard(g!, 'write').prompt, 'An italian restaurant')
})

const names = ['Harry', 'Daniel', 'Sarah', 'James', 'Izzy', 'Oliver']
function barefoot(settings = {}) {
  let r = newRoom('ABCD', 'T', [{ kind: 'karen', title: 'K', settings: { readSecs: 0, categorySecs: 0, presentMode: 'all', arriveSecs: 0, ...settings } }]); const id: Record<string, string> = {}
  for (const [i, n] of names.entries()) { const j = join(r, n, i, i); r = j.room; id[n] = j.player.id }
  r = h(h(r, { type: 'next' }), { type: 'playcard', card: { type: 'blank', prompt: 'We were asked to leave the restaurant because my husband was ____.', answer: 'Barefoot' } })
  return { r, id }
}
test('the worked example in the rules scores exactly as written', () => {
  let { r, id } = barefoot(); const [card] = r.game!.queue; r.game!.queue[0] = card!.answer === 'Barefoot' ? card! : r.game!.queue.find(c => c.answer === 'Barefoot')!
  r = h(r, { type: 'next' }); r = h(r, { type: 'reader', pid: id.Oliver })
  if (r.stage === 'read') r = h(r, { type: 'next' })
  const said = { Harry: 'Playing the trumpet', Daniel: 'Eating his own sandwiches', Sarah: 'Wearing a dressing gown', James: 'Asking other customers for chips', Izzy: 'Breastfeeding our dog' }
  for (const [n, text] of Object.entries(said)) r = p(r, id[n]!, { type: 'answer', text })
  assert.equal(r.stage, 'vote'); assert.equal(r.game!.options.length, 6, '5 writers make 6 answers')
  const opt = (t: string) => r.game!.options.find(o => o.text === t)!.id
  for (const [n, t] of [['Harry', 'Barefoot'], ['Daniel', 'Wearing a dressing gown'], ['Sarah', 'Barefoot'], ['James', 'Wearing a dressing gown'], ['Izzy', 'Wearing a dressing gown']] as const) r = p(r, id[n]!, { type: 'vote', option: opt(t) })
  while (r.stage === 'reveal') r = h(r, { type: 'next' })
  assert.deepEqual(names.map(n => r.game!.scores[id[n]!]), [1, 0, 4, 0, 0, 0])
  assert.deepEqual(r.game!.stats[id.Sarah!], { fooled: 3, correct: 1, wrong: 0, best: 3 }); assert.equal(r.game!.bluffs[0]!.text, 'Wearing a dressing gown')
  const again = h(r, { type: 'reopen', what: 'vote' }); assert.equal(again.stage, 'vote'); assert.deepEqual(names.map(n => again.game!.scores[id[n]!]), [0, 0, 0, 0, 0, 0]); assert.equal(again.game!.stats[id.Sarah!], undefined)
})
test('star table', () => {
  let { r, ids } = toWrite({ endMode: 'stars' })
  for (const [pts, stars] of [[0, 5], [4, 5], [5, 4], [9, 4], [10, 3], [14, 3], [15, 2], [19, 2], [20, 1], [37, 1]]) { r = h(r, { type: 'setpoints', pid: ids[0], points: pts }); assert.equal(starsOf(r.game!, ids[0]!), stars, `${pts} points`) }
})
test('players who reach one star in the same round tie, or go to sudden death', () => {
  for (const [tieRule, want] of [['share', [0, 1]], ['highest', [1]]] as const) {
    let { r, ids } = toWrite({ endMode: 'stars', tieRule }); r = h(r, { type: 'setpoints', pid: ids[0], points: 20 }); r = h(r, { type: 'setpoints', pid: ids[1], points: 22 })
    for (let i = 0; r.stage !== 'final'; i++) { r = h(r, { type: 'next' }); assert.ok(i < 40) }
    assert.deepEqual(new Set(r.game!.winners), new Set(want.map(i => ids[i])))
  }
  let { r, ids } = toWrite({ endMode: 'stars', tieRule: 'sudden' }); for (const i of [0, 1]) r = h(r, { type: 'setpoints', pid: ids[i], points: 20 })
  while (r.stage !== 'scores') r = h(r, { type: 'next' }); r = h(r, { type: 'next' })
  assert.deepEqual(new Set(r.game!.sudden), new Set([ids[0], ids[1]])); assert.equal(r.stage, 'write'); assert.equal(playerView(r, ids[2]!).playing, false)
  assert.throws(() => p(r, ids[2]!, { type: 'answer', text: 'nope' }), /this round/)
  r = p(r, ids[0]!, { type: 'answer', text: 'purple tractor' }); r = p(r, ids[1]!, { type: 'answer', text: 'silent disco' }); assert.equal(r.stage, 'vote')
  const real = r.game!.options.find(o => o.real)!.id, fake = r.game!.options.find(o => o.authors.includes(ids[0]!))!.id
  r = p(r, ids[0]!, { type: 'vote', option: real }); r = p(r, ids[1]!, { type: 'vote', option: fake }); while (r.stage !== 'final') r = h(r, { type: 'next' })
  assert.deepEqual(r.game!.winners, [ids[0]])
})
test('answers are shown one by one, with nothing sent ahead of time', () => {
  let { r, ids } = toWrite({ presentMode: 'one' }); for (const [i, id] of ids.entries()) r = p(r, id, { type: 'answer', text: ['walrus', 'piano', 'marmalade', 'escalator'][i] })
  assert.equal(r.stage, 'present'); assert.equal(screenView(r).options.length, 1); assert.equal(playerView(r, ids[0]!).options.length, 1)
  r = h(r, { type: 'next' }); assert.equal(screenView(r).options.length, 2); while (r.stage === 'present') r = h(r, { type: 'next' }); assert.equal(r.stage, 'vote'); assert.equal(screenView(r).options.length, 5)
})
test('typing style never gives the real answer away', () => { assert.equal(tidy('camouflage jacket', 'reviewed', true), 'Camouflage jacket'); assert.equal(tidy('  “pet  parrot.” ', 'blank', true), 'Pet parrot'); assert.equal(tidy('never again. Awful.', 'write', true), 'Never again. Awful.') })
test('penalties, bonuses and multipliers', () => {
  let { r, ids: [a, b, c] } = toWrite({ ptsWrong: 1, ptsAll: 5 }, 3); for (const [id, t] of [[a, 'walrus'], [b, 'piano'], [c, 'marmalade']]) r = p(r, id!, { type: 'answer', text: t })
  r = h(r, { type: 'mult', value: 2 }); r = h(r, { type: 'setpoints', pid: b, points: 10 }); const o = (x?: string) => r.game!.options.find(k => x ? k.authors.includes(x) : k.real)!.id
  r = p(r, b!, { type: 'vote', option: o(a) }); r = p(r, c!, { type: 'vote', option: o(a) }); r = p(r, a!, { type: 'vote', option: o() }); while (r.stage === 'reveal') r = h(r, { type: 'next' })
  assert.deepEqual([a, b, c].map(i => r.game!.scores[i!]), [2 + 4 + 10, 8, 0], 'penalty never goes below zero'); assert.equal(r.game!.unanimous.length, 1)
})
test('choosing the category each round', () => {
  let { r, ids } = setup({ order: 'choose', reader: 'rotate' }); r = h(h(r, { type: 'next' }), { type: 'next' }); assert.equal(r.stage, 'pick')
  assert.throws(() => p(r, ids[1]!, { type: 'reader-pick', cardType: 'write' }), /reader/); r = p(r, ids[0]!, { type: 'reader-pick', cardType: 'manager' }); assert.equal(r.game!.queue[0]!.type, 'manager'); assert.notEqual(r.stage, 'pick')
})
test('old rooms still open', () => { const { r } = setup(); for (const k of ['look', 'control', 'log', 'fx']) delete (r as any)[k]; assert.ok(h(upgrade(r), { type: 'next' })) })
test('thousands of random moves never break the game', () => {
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!, end = Date.now() + 6000; let moves = 0, games = 0
  while (Date.now() < end && games < 150) { games++
    let { r, ids } = setup({ order: pick(['mixed', 'choose', 'shuffle']), reader: pick(['everyone', 'rotate']), tieRule: pick(['share', 'sudden', 'highest']), endMode: pick(['stars', 'rounds', 'either']), presentMode: pick(['one', 'all']), pointsPerStar: 1, ptsWrong: pick([0, 2]), awards: true }, 2 + Math.floor(Math.random() * 5)); let now = 1e6
    for (let i = 0; i < 160; i++) { now += 3000; const id = pick(ids), o = r.game?.options.length ? pick(r.game.options).id : 'x'
      const a: any = pick([{ type: 'next' }, { type: 'next' }, { type: 'next' }, { type: 'replay' }, { type: 'swap' }, { type: 'skipround' }, { type: 'reopen', what: pick(['write', 'vote']) }, { type: 'pickcat', cardType: pick(['blank', 'write']) }, { type: 'away', pid: id, on: Math.random() < .4 }, { type: 'optremove', id: o }, { type: 'optreal', id: o }, { type: 'plant', text: 'planted ' + i }, { type: 'reader', pid: id }, { type: 'kick', pid: Math.random() < .1 ? id : 'x' }, { type: 'points', pid: id, delta: 1 }, null, null, null, null, null, null])
      try { if (a) r = h(r, a, now); else if (r.stage === 'vote') r = p(r, id, { type: 'vote', option: o }, now); else if (r.stage === 'write') r = p(r, id, { type: 'answer', text: 'answer ' + id + i }, now); else r = expire(r, DECK, now)?.room ?? r } catch (e) { assert.equal((e as Error).constructor.name, 'GameError', String((e as Error).stack)) }
      moves++; const g = r.game; for (const x of Object.keys(r.players)) playerView(r, x); screenView(r)
      if (g) { for (const s of Object.values(g.scores)) assert.ok(s >= 0 && Number.isFinite(s)); if (g.options.length) assert.equal(g.options.filter(x => x.real).length, 1); for (const [v, x] of Object.entries(g.votes)) assert.ok(!g.options.find(y => y.id === x)?.authors.includes(v), 'nobody holds a vote for themselves') } } }
  assert.ok(moves > 5000)
})

test('the last answer is held on screen before moving on', () => {
  let { r, ids } = toWrite({ arriveSecs: 3 }, 2); r = p(r, ids[0]!, { type: 'answer', text: 'walrus' }, 6000); assert.ok(r.timer!.endsAt! > 10000)
  r = p(r, ids[1]!, { type: 'answer', text: 'piano' }, 6000); assert.equal(r.stage, 'write'); assert.equal(r.timer!.endsAt, 9000)
  r = p(r, ids[1]!, { type: 'answer', text: 'pianos' }, 8000); assert.equal(r.timer!.endsAt, 9000, 'changing an answer does not extend it'); assert.equal(expire(r, DECK, 9001)!.room.stage, 'vote')
})
test('review names and place photos never give the answer away', () => {
  for (const type of ['reviewed', 'write'] as const) {
    let { r, ids } = setup({ order: 'choose' }); r = h(h(r, { type: 'next' }), { type: 'next' }); r = h(r, { type: 'pickcat', cardType: type }); const c = r.game!.queue[0]!
    c.source.author = 'SECRETNAME'; if (type === 'reviewed') c.photo = '/places/zoo.jpg'
    for (const id of ids) r = p(r, id, { type: 'answer', text: 'fake ' + id }); assert.equal(r.stage, 'vote')
    const seen = JSON.stringify([screenView(r), ...ids.map(i => playerView(r, i))]); if (type === 'write') assert.ok(!seen.includes('SECRETNAME')); else assert.ok(!seen.includes('zoo.jpg'))
    while (r.stage !== 'scores') r = h(r, { type: 'next' }); assert.ok(JSON.stringify(screenView(r)).includes('SECRETNAME'))
  }
})
test('mild swearing can be switched off', () => {
  let { r } = toWrite(); r = h(r, { type: 'editcard', prompt: 'Bloody awful.' }); assert.equal(screenView(r).card!.prompt, 'Bloody awful.'); r = h(r, { type: 'control', patch: { mild: false } }); assert.equal(screenView(r).card!.prompt, 'B***** awful.')
})
test('every starter card is playable and has its photo', () => {
  assert.ok(DECK.length > 300); assert.equal(new Set(DECK.map(c => c.id)).size, DECK.length)
  for (const c of DECK) { assert.ok(c.prompt && c.answer && c.answer.length <= 200, c.id); assert.equal(c.type === 'blank', c.prompt.includes('____'), c.id); if (c.photo) assert.ok(existsSync('public' + c.photo), c.photo) }
})

test('hide photos removes every picture from every screen, and brings them back', () => {
  let { r, ids } = toWrite(); r.players[ids[0]!]!.photo = 'PLAYERPIC'; const c = r.game!.queue[0]!; c.photo = '/places/PLACEPIC.jpg'; c.source.face = 'FACEPIC'
  const all = () => JSON.stringify([screenView(r), ...ids.map(i => playerView(r, i))]), pics = /PLAYERPIC|PLACEPIC|FACEPIC/
  assert.match(all(), pics); r = h(r, { type: 'control', patch: { hide: true } })
  for (let i = 0; r.stage !== 'final' && i < 60; i++) { assert.doesNotMatch(all(), pics, r.stage); r = h(r, { type: 'next' }) }
  assert.doesNotMatch(all(), pics); r = h(r, { type: 'control', patch: { hide: false } }); assert.match(all(), /PLAYERPIC/)
})
