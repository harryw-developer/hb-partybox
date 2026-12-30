// Builds go outside the project: OneDrive moves and renames files in folders it is syncing.
import { homedir } from 'node:os'
import { join } from 'node:path'
export const OUT = join(homedir(), 'Library/Caches/hb-partybox/dist')
export const BASE = '/hb-partybox/'
export const LIVE = 'https://harryw-developer.github.io' + BASE
