export type CardType = 'reviewed' | 'blank' | 'write' | 'manager'
export const CARD_TYPES: CardType[] = ['reviewed', 'blank', 'write', 'manager']
export interface CardSource { kind: 'original' | 'google' | 'custom'; face?: string; author?: string; authorUrl?: string; place?: string; url?: string; stars?: number; full?: string; when?: string }
export interface Card { id: string; type: CardType; prompt: string; context?: string; answer: string; photo?: string; source: CardSource }

export interface KarenSettings {
  endMode: 'rounds' | 'stars' | 'either'
  nReviewed: number; nBlank: number; nWrite: number; nManager: number
  order: 'mixed' | 'blocks' | 'shuffle' | 'choose'
  source: 'all' | 'real' | 'google' | 'custom' | 'original'
  reader: 'everyone' | 'rotate'
  startStars: number; finishStars: number; pointsPerStar: number
  ptsCorrect: number; ptsFooled: number; ptsReal: number
  readSecs: number; reviewedSecs: number; blankSecs: number; writeSecs: number; managerSecs: number
  voteSecs: number; revealSecs: number; scoresSecs: number; rulesSecs: number
  autoAdvance: boolean; earlyFinish: boolean; moderate: boolean; minOptions: number; maxAnswer: number
  family: boolean; voice: boolean; showVoters: boolean
  categorySecs: number; presentMode: 'one' | 'all'; presentSecs: number; tieRule: 'share' | 'highest' | 'sudden'; match: 'smart' | 'exact' | 'off'
  tidy: boolean; changeVote: boolean; changeAnswer: boolean; showProgress: boolean; showTimer: boolean; awards: boolean; doubleLast: boolean
  arriveSecs: number; ptsWrong: number; ptsReader: number; ptsAll: number
}
export interface Item { id: string; kind: 'karen' | 'slide'; title: string; settings?: KarenSettings; text?: string; secs?: number }
export interface Player { id: string; name: string; avatar: number; token: string; ch: string; joinedAt: number; away?: boolean; mult?: number; note?: string; frozen?: boolean; bot?: boolean; photo?: string; retake?: boolean }
export interface Option { id: string; text: string; authors: string[]; real?: boolean; decoy?: boolean }
export interface RoundPts { correct: number; fooled: number; real: number; bonus: number; total: number }
export interface Stat { fooled: number; correct: number; wrong: number; best: number }
export interface Bluff { text: string; by: string[]; votes: number; round: number }
export interface Karen {
  settings: KarenSettings; queue: Card[]; round: number; readerId: string | null
  answers: Record<string, string>; drafts: Record<string, string>; votes: Record<string, string>
  options: Option[]; wroteReal: string[]; revealStep: number
  scores: Record<string, number>; roundPts: Record<string, RoundPts>; winners: string[]; plays: number
  stats: Record<string, Stat>; bluffs: Bluff[]; unanimous: Bluff[]; before: { stats: Record<string, Stat>; bluffs: Bluff[]; unanimous: Bluff[] } | null
  planted: string[]; mult: number; sudden: string[] | null; played: number
}
export type Stage = 'lobby' | 'slide' | 'rules' | 'pick' | 'category' | 'read' | 'write' | 'moderate' | 'present' | 'vote' | 'reveal' | 'scores' | 'final' | 'done'
export type ScreenMode = 'auto' | 'rules' | 'scores' | 'join' | 'message' | 'black' | 'card' | 'standings' | 'awards'
export interface Timer { endsAt: number | null; left: number; total: number }
export interface Room {
  id: string; code: string; topic: string; screenToken: string; title: string; createdAt: number
  stage: Stage; players: Record<string, Player>; locked: boolean
  playlist: Item[]; itemIndex: number; pool: Card[]; used: string[]
  timer: Timer | null; game: Karen | null; totals: Record<string, number>
  screen: { mode: ScreenMode; text: string; volume: number; scale: number; showCode: boolean }
  devices: { mode: 'auto' | 'eyes' | 'message'; text: string }
  look: Look; control: Control; log: { at: number; who: string; text: string }[]; fx: { n: number; kind: string; text: string }
}
export interface Control { hide: boolean; photos: 'must' | 'ask' | 'off'; mild: boolean; maxPlayers: number; lateJoin: 'play' | 'watch' | 'no'; speed: number; words: string }
export const CONTROL: Control = { hide: false, photos: 'must', mild: true, maxPlayers: 10, lateJoin: 'play', speed: 1, words: '' }
export const FX: [string, string][] = [['drumroll', 'Drum roll'], ['tada', 'Ta-da'], ['applause', 'Applause'], ['airhorn', 'Air horn'], ['boo', 'Boo'], ['crickets', 'Crickets'], ['buzzer', 'Buzzer'], ['ding', 'Ding']]

export const LOOK = {
  brand: 'Partybox', game: 'Karen', champion: 'The real Karen is', askVote: 'Which one is real?', stampReal: 'Real', stampFake: 'Fake',
  rule1: 'You get a terrible review with something missing.', rule2: 'Make up an answer that sounds real.', rule3: 'Everyone picks the one they think is real.',
  cMain: '#ffc61a', cReviewed: '#ffc61a', cBlank: '#17151c', cWrite: '#d9402f', cManager: '#7b4fc9',
  slipFont: 'hand', pattern: 'dots', mascot: true, tilt: true, motion: true,
  nameReviewed: "What's being reviewed?", askReviewed: 'What is this review about?', howReviewed: 'Hear a review. Make up what it could be about.',
  nameBlank: 'Fill in the blanks', askBlank: 'What goes in the blank?', howBlank: 'A word or two is missing. Fill the gap with something believable.',
  nameWrite: 'Guess the real review', askWrite: 'Write your one-star review of this', howWrite: 'Everyone writes a one-star review. The real one is hiding among them.',
  nameManager: "Manager's response", askManager: 'Write the reply from the manager', howManager: 'Read the complaint. Write what the manager said back.',
  sndJoin: true, sndDone: true, sndTick: true, sndStage: true, sndReveal: true, sndScores: true,
}
export type Look = typeof LOOK
export interface LookField { key: keyof Look; label: string; group: string; options?: [string, string][]; colour?: boolean; long?: boolean }
const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1)
export const LOOK_FIELDS: LookField[] = [
  { group: 'Colours', key: 'cMain', label: 'Main background', colour: true }, { group: 'Colours', key: 'cReviewed', label: "What's being reviewed?", colour: true }, { group: 'Colours', key: 'cBlank', label: 'Fill in the blanks', colour: true }, { group: 'Colours', key: 'cWrite', label: 'Guess the real review', colour: true }, { group: 'Colours', key: 'cManager', label: "Manager's response", colour: true },
  { group: 'Style', key: 'slipFont', label: 'Answer lettering', options: [['hand', 'Handwritten'], ['plain', 'Plain'], ['heavy', 'Chunky']] }, { group: 'Style', key: 'pattern', label: 'Background pattern', options: [['dots', 'Dots'], ['stripes', 'Stripes'], ['none', 'None']] },
  { group: 'Style', key: 'mascot', label: 'Show Karen herself' }, { group: 'Style', key: 'tilt', label: 'Tilt the answer slips' }, { group: 'Style', key: 'motion', label: 'Animations' },
  { group: 'Names and wording', key: 'brand', label: 'App name' }, { group: 'Names and wording', key: 'game', label: 'Game name' }, { group: 'Names and wording', key: 'champion', label: 'Winner line' }, { group: 'Names and wording', key: 'askVote', label: 'Voting question' }, { group: 'Names and wording', key: 'stampReal', label: 'Real stamp' }, { group: 'Names and wording', key: 'stampFake', label: 'Fake stamp' },
  { group: 'Rules on screen', key: 'rule1', label: 'Rule 1', long: true }, { group: 'Rules on screen', key: 'rule2', label: 'Rule 2', long: true }, { group: 'Rules on screen', key: 'rule3', label: 'Rule 3', long: true },
  ...CARD_TYPES.flatMap((t): LookField[] => { const k = cap(t), g = ({ reviewed: "What's being reviewed? wording", blank: 'Fill in the blanks wording', write: 'Guess the real review wording', manager: "Manager's response wording" })[t]; return [{ group: g, key: ('name' + k) as keyof Look, label: 'Title' }, { group: g, key: ('ask' + k) as keyof Look, label: 'Question to players', long: true }, { group: g, key: ('how' + k) as keyof Look, label: 'Explanation', long: true }] }),
  { group: 'Sounds', key: 'sndJoin', label: 'Someone joins' }, { group: 'Sounds', key: 'sndDone', label: 'An answer or vote arrives' }, { group: 'Sounds', key: 'sndTick', label: 'Last five seconds' }, { group: 'Sounds', key: 'sndStage', label: 'Each new step' }, { group: 'Sounds', key: 'sndReveal', label: 'Real and fake reveals' }, { group: 'Sounds', key: 'sndScores', label: 'Scores and winner' },
]
/** The wording and colour for a card type, with the host's customisation applied. */
export function typeInfo(l: Look, t: CardType) { const k = cap(t); const g = (p: string) => String(l[(p + k) as keyof Look]); return { name: g('name'), ask: g('ask'), how: g('how'), colour: g('c'), place: TYPE_INFO[t].place } }
export function onColour(hex: string) { const n = parseInt(hex.slice(1), 16), f = (x: number) => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }; return .2126 * f(n >> 16) + .7152 * f((n >> 8) & 255) + .0722 * f(n & 255) > .3 ? '#17151c' : '#ffffff' }

export const DEFAULTS: KarenSettings = {
  endMode: 'stars', nReviewed: 3, nBlank: 3, nWrite: 2, nManager: 1, order: 'mixed', source: 'all', reader: 'everyone',
  startStars: 5, finishStars: 1, pointsPerStar: 5, ptsCorrect: 1, ptsFooled: 1, ptsReal: 1,
  readSecs: 8, reviewedSecs: 30, blankSecs: 30, writeSecs: 60, managerSecs: 60, voteSecs: 30, revealSecs: 6, scoresSecs: 12, rulesSecs: 0,
  autoAdvance: true, earlyFinish: true, moderate: false, minOptions: 0, maxAnswer: 200,
  family: true, voice: false, showVoters: true,
  categorySecs: 4, presentMode: 'one', presentSecs: 4, tieRule: 'share', match: 'smart', tidy: true, changeVote: true, changeAnswer: true, showProgress: true, showTimer: true, awards: true, doubleLast: false,
  arriveSecs: 3, ptsWrong: 0, ptsReader: 0, ptsAll: 0,
}
type S = keyof KarenSettings
export interface Field { key: S; label: string; group: string; help?: string; min?: number; max?: number; unit?: string; options?: [string, string][] }
export const FIELDS: Field[] = [
  { group: 'Length', key: 'endMode', label: 'Game ends', options: [['stars', 'When someone gets down to one star'], ['either', 'Rounds done or someone wins'], ['rounds', 'After all rounds']], help: 'When playing to stars, the round numbers below set the mix.' },
  { group: 'Length', key: 'nReviewed', label: "What's being reviewed? rounds", min: 0, max: 30 },
  { group: 'Length', key: 'nBlank', label: 'Fill in the blanks rounds', min: 0, max: 30 },
  { group: 'Length', key: 'nWrite', label: 'Write the review rounds', min: 0, max: 30 },
  { group: 'Length', key: 'nManager', label: "Manager's response rounds", min: 0, max: 30 },
  { group: 'Length', key: 'order', label: 'Round order', options: [['mixed', 'Evenly mixed'], ['blocks', 'One type at a time'], ['shuffle', 'Random'], ['choose', 'Host or reader picks each time']] },
  { group: 'Length', key: 'source', label: 'Cards come from', options: [['all', 'Real reviews first, then starter deck'], ['real', 'Real reviews and my cards'], ['google', 'Google reviews only'], ['custom', 'My cards only'], ['original', 'Starter deck only']] },
  { group: 'Stars and points', key: 'startStars', label: 'Starting stars', min: 1, max: 10 },
  { group: 'Stars and points', key: 'finishStars', label: 'Stars left to win', min: 0, max: 9 },
  { group: 'Stars and points', key: 'pointsPerStar', label: 'Points to lose a star', min: 1, max: 50 },
  { group: 'Stars and points', key: 'ptsCorrect', label: 'Spotting the real one', min: 0, max: 20, unit: 'pts' },
  { group: 'Stars and points', key: 'ptsFooled', label: 'Each player you fool', min: 0, max: 20, unit: 'pts' },
  { group: 'Stars and points', key: 'ptsReal', label: 'Writing the real answer', min: 0, max: 20, unit: 'pts' },
  { group: 'Length', key: 'tieRule', label: 'If two people win at once', options: [['share', 'They share the win'], ['highest', 'Most points wins'], ['sudden', 'Sudden death']] },
  { group: 'Length', key: 'doubleLast', label: 'Double points on the last round' },
  { group: 'Stars and points', key: 'ptsWrong', label: 'Penalty for a wrong guess', min: 0, max: 20, unit: 'pts' },
  { group: 'Stars and points', key: 'ptsAll', label: 'Bonus for fooling everyone', min: 0, max: 20, unit: 'pts' },
  { group: 'Stars and points', key: 'ptsReader', label: 'Points for the reader', min: 0, max: 20, unit: 'pts' },
  { group: 'Timing', key: 'autoAdvance', label: 'Move on when time runs out', help: 'Off means every step waits for you.' },
  { group: 'Timing', key: 'earlyFinish', label: 'Move on once everyone is in' },
  { group: 'Timing', key: 'rulesSecs', label: 'Rules (0 waits for you)', min: 0, max: 300, unit: 's' },
  { group: 'Timing', key: 'categorySecs', label: 'Announcing the category (0 skips)', min: 0, max: 60, unit: 's' },
  { group: 'Timing', key: 'readSecs', label: 'Reading the card (0 skips)', min: 0, max: 120, unit: 's' },
  { group: 'Timing', key: 'reviewedSecs', label: "Writing: what's being reviewed?", min: 5, max: 600, unit: 's' },
  { group: 'Timing', key: 'blankSecs', label: 'Writing: fill in the blanks', min: 5, max: 600, unit: 's' },
  { group: 'Timing', key: 'writeSecs', label: 'Writing: write the review', min: 5, max: 600, unit: 's' },
  { group: 'Timing', key: 'managerSecs', label: "Writing: manager's response", min: 5, max: 600, unit: 's' },
  { group: 'Timing', key: 'arriveSecs', label: 'Pause after the last answer lands', min: 0, max: 30, unit: 's' },
  { group: 'Timing', key: 'presentSecs', label: 'Reading out each answer (0 waits for you)', min: 0, max: 60, unit: 's' },
  { group: 'Timing', key: 'voteSecs', label: 'Voting', min: 5, max: 600, unit: 's' },
  { group: 'Timing', key: 'revealSecs', label: 'Each reveal (0 waits for you)', min: 0, max: 60, unit: 's' },
  { group: 'Timing', key: 'scoresSecs', label: 'Scoreboard (0 waits for you)', min: 0, max: 120, unit: 's' },
  { group: 'Play', key: 'reader', label: 'Who reads the card', options: [['everyone', 'Big screen, so everyone plays'], ['rotate', 'A different player each round']], help: 'In rotating mode the reader sees the answer and sits out, like the box game.' },
  { group: 'Play', key: 'presentMode', label: 'Show answers before voting', options: [['one', 'One at a time'], ['all', 'All at once']] },
  { group: 'Play', key: 'match', label: 'Joining matching answers', options: [['smart', 'Allow typos and plurals'], ['exact', 'Identical only'], ['off', 'Never join them']] },
  { group: 'Play', key: 'tidy', label: 'Tidy capitals and full stops', help: 'So nobody spots the real answer by how it was typed.' },
  { group: 'Play', key: 'changeAnswer', label: 'Players can change answers' },
  { group: 'Play', key: 'changeVote', label: 'Players can change votes' },
  { group: 'Play', key: 'showProgress', label: "Show who's finished on the big screen" },
  { group: 'Play', key: 'showTimer', label: 'Show the timer to players' },
  { group: 'Play', key: 'awards', label: 'Awards at the end' },
  { group: 'Play', key: 'moderate', label: 'Check answers before voting' },
  { group: 'Play', key: 'minOptions', label: 'Top up to this many answers', min: 0, max: 10, help: 'Adds decoys from other cards. Useful with 2 players.' },
  { group: 'Play', key: 'maxAnswer', label: 'Longest answer', min: 20, max: 400, unit: 'chars' },
  { group: 'Play', key: 'showVoters', label: 'Show who picked what' },
  { group: 'Play', key: 'family', label: 'Family filter', help: 'Stars out swearing in answers and reviews.' },
  { group: 'Play', key: 'voice', label: 'Read cards aloud on the big screen' },
]
export const TYPE_INFO: Record<CardType, { name: string; ask: string; how: string; place: string; colour: string }> = {
  reviewed: { name: "What's being reviewed?", ask: 'What is this review about?', how: 'Hear a review. Make up what it could be about.', place: 'e.g. a garden gnome', colour: 'yellow' },
  blank: { name: 'Fill in the blanks', ask: 'What goes in the blank?', how: 'A word or two is missing. Fill the gap with something believable.', place: 'Just the missing word or words', colour: 'black' },
  write: { name: 'Write the review', ask: 'Write a one-star review of this', how: 'You get the product. Write the terrible review.', place: 'Dear oh dear. Where do I start...', colour: 'red' },
  manager: { name: "Manager's response", ask: 'Write the reply from the manager', how: 'Read the complaint. Write what the manager said back.', place: 'Dear valued customer...', colour: 'purple' },
}
