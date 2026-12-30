let ctx: AudioContext | null = null, vol = 0.7
export const audioReady = () => ctx?.state === 'running'
export async function wakeAudio() { ctx ??= new AudioContext(); await ctx.resume().catch(() => {}); return audioReady() }
export const setVolume = (v: number) => { vol = v }
function note(f: number, at: number, len: number, type: OscillatorType = 'triangle', g = 0.3) {
  if (!ctx || ctx.state !== 'running' || !vol) return
  const o = ctx.createOscillator(), a = ctx.createGain(), t = ctx.currentTime + at
  o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g * vol, t + 0.01); a.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(a).connect(ctx.destination); o.start(t); o.stop(t + len + 0.05)
}
export const sfx = {
  join: () => { note(520, 0, .12); note(780, .08, .18) }, tick: () => note(900, 0, .06, 'square', .08), done: () => note(660, 0, .14),
  open: () => [330, 440, 550].forEach((f, i) => note(f, i * .09, .22)), fake: () => { note(220, 0, .25, 'sawtooth', .14); note(165, .16, .4, 'sawtooth', .14) },
  real: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * .1, .45)), scores: () => [392, 523, 659].forEach((f, i) => note(f, i * .12, .3)),
  win: () => [523, 523, 523, 698, 880, 784, 1047].forEach((f, i) => note(f, i * .15, .5)),
}
function noise(at: number, len: number, freq: number, g = 0.3, q = 1) {
  if (!ctx || ctx.state !== 'running' || !vol) return
  const b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; a.gain.value = g * vol; s.connect(f).connect(a).connect(ctx.destination); s.start(ctx.currentTime + at)
}
export const board: Record<string, () => void> = {
  drumroll: () => { for (let i = 0; i < 44; i++) noise(i * .045, .07, 190, .25 + i * .012); noise(2, .7, 5000, .6, .4) }, tada: () => { [392, 523, 659, 784].forEach(f => note(f, 0, .16)); [523, 659, 784, 1047].forEach(f => note(f, .18, 1)) },
  applause: () => { for (let i = 0; i < 130; i++) noise(Math.random() * 2.6, .05, 900 + Math.random() * 1800, .28) }, airhorn: () => [0, .22, .44].forEach((t, i) => [466, 470, 587].forEach(f => note(f, t, i === 2 ? .9 : .17, 'sawtooth', .16))),
  boo: () => { for (let i = 0; i < 6; i++) note(150 + i * 13, i * .02, 1.6, 'sawtooth', .07) }, crickets: () => { for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) note(4300, i * .6 + k * .05, .035, 'sine', .15) },
  buzzer: () => { note(120, 0, .8, 'square', .2); note(127, 0, .8, 'square', .2) }, ding: () => { note(1568, 0, 1.2, 'sine'); note(2093, 0, .8, 'sine', .15) },
}
export function say(t: string) {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/____/g, ' blank ').replace(/\[name\]/g, 'this place'))
  u.lang = 'en-GB'; u.volume = vol; const v = speechSynthesis.getVoices().filter(v => v.lang === 'en-GB'); u.voice = v.find(x => /serena|kate|martha|female|stephanie/i.test(x.name)) ?? v[0] ?? null; u.pitch = 1.1; speechSynthesis.speak(u)
}
export const hush = () => { if ('speechSynthesis' in window) speechSynthesis.cancel() }
