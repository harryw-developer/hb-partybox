// The live server: a Supabase Edge Function called "partybox". See README for how it is deployed.
import { handle, type Env } from './api.ts'
declare const Deno: { env: { get(k: string): string | undefined }; serve(f: (r: Request) => Response | Promise<Response>): void }
const URL_ = Deno.env.get('SUPABASE_URL')!, SITES = ['https://harryw-developer.github.io', 'https://hb-partybox.harry-01f.workers.dev']
let env: Promise<Env> | null = null
/** The secret stays in Supabase Vault. Only this function's service role can read it. */
async function secrets(): Promise<Env> {
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const r = await fetch(URL_ + '/rest/v1/rpc/partybox_secret', { method: 'POST', headers: { apikey: key, authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: '{}' })
  if (!r.ok) throw new Error('secret ' + r.status)
  return { SUPABASE_URL: URL_, SUPABASE_KEY: 'sb_publishable_YnJ_7_xPLACDanPkk6pyVg_IV37K55s', GATEWAY_SECRET: await r.json(), SETUP_CODE: Deno.env.get('PARTYBOX_SETUP_CODE') }
}
Deno.serve(async req => {
  const from = req.headers.get('origin') ?? ''
  const cors = { 'access-control-allow-origin': SITES.includes(from) ? from : SITES[0]!, 'access-control-allow-headers': 'content-type, x-partybox', 'access-control-allow-methods': 'POST, GET', 'access-control-max-age': '86400', vary: 'origin' }
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  try {
    env ??= secrets(); const res = await handle(req, await env, new URL(req.url).pathname.replace(/^\/(functions\/v1\/)?partybox\/?/, ''))
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v); return res
  } catch (e) { env = null; console.error(e); return new Response('{"error":"The game server is not ready. Try again."}', { status: 503, headers: { ...cors, 'content-type': 'application/json' } }) }
})
