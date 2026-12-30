// Usage: node scripts/check.mjs [url]. Fails if any file the page needs is missing, on disk or on the live site.
import { BASE, OUT } from './out.mjs'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
const url = process.argv[2], html = readFileSync(OUT + '/index.html', 'utf8')
const need = [...new Set([...[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1].slice(BASE.length)), 'host/index.html', 'screen/index.html', ...['assets', 'places'].flatMap(d => readdirSync(`${OUT}/${d}`).map(f => `${d}/${f}`))])]
let bad = need.filter(f => !existsSync(`${OUT}/${f}`))
// GitHub Pages takes up to a couple of minutes to show a new version.
if (url && !bad.length) for (let i = 0; i < 40; i++) {
  const same = await fetch(url + '?t=' + Date.now(), { cache: 'no-store' }).then(r => r.text()).then(t => t === html, () => false)
  bad = same ? (await Promise.all(need.map(async f => (await fetch(url + f).catch(() => ({ ok: false }))).ok ? null : f))).filter(Boolean) : ['the new version']
  if (!bad.length) break; await new Promise(r => setTimeout(r, 5000))
}
if (bad.length) { console.error('MISSING:', bad.join(', ')); process.exit(1) }
console.log(`All ${need.length} files present${url ? ' on ' + url : ''}`)
