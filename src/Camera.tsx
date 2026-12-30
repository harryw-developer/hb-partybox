import { useCallback, useEffect, useRef, useState } from 'react'
/** Square, small JPEG. Selfies are mirrored so they match what people saw. */
function squash(src: CanvasImageSource, w: number, h: number, mirror: boolean) {
  const c = document.createElement('canvas'), n = c.width = c.height = 360, s = Math.min(w, h), x = c.getContext('2d')!
  if (mirror) { x.translate(n, 0); x.scale(-1, 1) }
  x.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, n, n)
  for (const q of [.82, .6, .4]) { const u = c.toDataURL('image/jpeg', q); if (u.length < 100_000) return u } return c.toDataURL('image/jpeg', .25)
}
export function Camera({ done, busy, skip, label = 'Use this photo' }: { done: (photo: string) => void; busy?: boolean; skip?: () => void; label?: string }) {
  const video = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream | null>(null), [state, setState] = useState<'wait' | 'live' | 'none'>('wait'), [shot, setShot] = useState(''), [err, setErr] = useState('')
  const stop = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null }
  const start = useCallback(async () => {
    setShot(''); setState('wait')
    try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 960 } } }); if (!video.current) return s.getTracks().forEach(t => t.stop()); stop(); stream.current = s; video.current.srcObject = s; await video.current.play().catch(() => {}); setState('live') } catch { setState('none') }
  }, [])
  useEffect(() => { void start(); return stop }, [start])
  const snap = () => { const v = video.current; if (!v?.videoWidth) return; setShot(squash(v, v.videoWidth, v.videoHeight, true)); stop() }
  const file = async (f?: File) => { if (!f) return; const u = URL.createObjectURL(f), i = new Image(); try { i.src = u; await i.decode(); setErr(''); setShot(squash(i, i.naturalWidth, i.naturalHeight, false)) } catch { setErr("That picture didn't open. Try another.") } URL.revokeObjectURL(u) }
  return <div className="camera">
    <div className="lens">{shot ? <img src={shot} alt="Your photo" /> : <><video ref={video} playsInline muted hidden={state !== 'live'} />{state !== 'live' && <span>{state === 'wait' ? 'Allow the camera when your phone asks' : 'No live camera here. Use the button below.'}</span>}</>}</div>
    {err && <p className="err" role="alert">{err}</p>}
    {shot ? <><button type="button" className="go" disabled={busy} onClick={() => done(shot)}>{busy ? 'Just a second' : label}</button><button type="button" className="plain" disabled={busy} onClick={() => void start()}>Take it again</button></>
      : <>{state === 'live' && <button type="button" className="go" onClick={snap}>Take photo</button>}{state === 'none' && <label className="go">Take a photo<input type="file" accept="image/*" capture="user" onChange={e => void file(e.target.files?.[0])} /></label>}</>}
    {skip && !busy && <button type="button" className="plain" onClick={skip}>Use a cartoon face instead</button>}
  </div>
}
