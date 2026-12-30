// Local copy of the site and server: http://localhost:8790/hb-partybox/ . Uses the live database.
import { createServer } from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { handle } from '../server/api.ts'
import { BASE, OUT } from './out.mjs'
const vars = Object.fromEntries([...readFileSync('.dev.vars', 'utf8').matchAll(/^(\w+)="?([^"\n]*)/gm)].map(m => [m[1], m[2]]))
const env = { SUPABASE_URL: 'https://hscrebmqjapqxdhaylod.supabase.co', SUPABASE_KEY: 'sb_publishable_YnJ_7_xPLACDanPkk6pyVg_IV37K55s', ...vars }
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain' }
createServer(async (q, r) => {
  const url = new URL(q.url, 'http://localhost'), path = decodeURIComponent(url.pathname)
  if (!path.startsWith(BASE)) { r.writeHead(302, { location: BASE }); return r.end() }
  const rel = path.slice(BASE.length)
  if (rel.startsWith('api/')) {
    const body = []; for await (const c of q) body.push(c)
    const res = await handle(new Request(url, { method: q.method, headers: q.headers, body: q.method === 'POST' ? Buffer.concat(body) : undefined }), env, rel.slice(4))
    r.writeHead(res.status, Object.fromEntries(res.headers)); return r.end(Buffer.from(await res.arrayBuffer()))
  }
  let f = join(OUT, normalize('/' + rel)); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html')
  if (!existsSync(f)) { r.writeHead(404); return r.end('Not found') }
  r.writeHead(200, { 'content-type': TYPE[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f))
}).listen(8790, '127.0.0.1', () => console.log('http://localhost:8790' + BASE))
