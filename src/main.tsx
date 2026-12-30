import '@fontsource/bowlby-one/latin-400.css'
import '@fontsource/gochi-hand/latin-400.css'
import '@fontsource-variable/outfit'
import './styles.css'
import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { PlayerApp } from './Player.tsx'
import { ScreenApp } from './Screen.tsx'
const HostApp = lazy(() => import('./Host.tsx'))
const p = '/' + location.pathname.slice(import.meta.env.BASE_URL.length)
// GitHub Pages can't send anti-framing headers, so refuse to run inside someone else's page.
if (top !== self) throw new Error('Open Partybox in its own tab')
createRoot(document.getElementById('root')!).render(p.startsWith('/host') ? <Suspense fallback={null}><HostApp /></Suspense> : p.startsWith('/screen') ? <ScreenApp /> : <PlayerApp />)
