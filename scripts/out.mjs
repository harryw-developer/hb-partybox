// Builds go outside the project: OneDrive moves and renames files in folders it is syncing.
import { homedir } from 'node:os'
import { join } from 'node:path'
export const OUT = join(homedir(), 'Library/Caches/hb-partybox', process.env.BACKUP ? 'backup' : 'dist')
/** BACKUP=1 builds the copy for Cloudflare Pages, which sits at the top of its own address. */
export const BASE = process.env.BACKUP ? '/' : '/hb-partybox/'
