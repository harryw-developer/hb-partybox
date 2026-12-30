# HB Partybox

Live at https://harryw-developer.github.io/hb-partybox/

| Side | Address | For |
| --- | --- | --- |
| Players | `/` | Phones. Join with the four-letter code or QR. |
| Host | `/host/` | Control room. Sign in with a username and password. |
| Big screen | opened from the host panel | Drag to the TV and press F for full screen. |

Host shortcuts: Space next, P pause, Z undo, B black, R rules, S scores, J join code, + and - for 15 seconds.

## How it fits together

- `shared/` game rules, card deck, and what each device is allowed to see. The real answer never leaves the server early.
- `server/` the game server. It runs as a Supabase Edge Function called `partybox`.
- `src/` the three interfaces (React).
- `supabase/migrations/` the database. It lives in its own `partybox` schema in the KES Crust Co project and is only reachable through three functions, `partybox_gateway`, `partybox_accounts` and `partybox_photos`, which need the server's secret.

Rooms delete themselves 24 hours after last use, along with any reviews lined up in them. Saved playlists, presets and cards are kept.

## Photos

Players take a photo when they join (the host can make this optional or turn it off in the Room tab). Photos are shrunk on the phone, kept in `partybox.photos`, and deleted when the host closes the room, removes the player or asks for a new one. Rooms left open are cleared, photos included, the next time a host opens the home page after 24 hours.

Card pictures are in `public/places`, and `shared/photos.ts` says which card gets which picture. Sources and licences are in `CREDITS.txt`. Real reviews show the place and reviewer pictures straight from Google. The host's Hide photos button removes every picture from every screen until it is pressed again.

## Commands

- `npm test` checks the game rules
- `npm run dev` runs everything on this computer, using the live database
- `npm run deploy` tests, builds and publishes the site to the `gh-pages` branch, which GitHub Pages serves
- `npm run deploy:cloudflare` publishes the copy at https://hb-partybox.harry-01f.workers.dev. Both addresses use the same accounts, rooms and game server. Any new address must be added to `SITES` in `server/edge.ts`
- `node tests/simulate.ts <server address> <file with a host session token> 16` plays a whole game with 16 phones

`.dev.vars` holds the server secret for local use. It is never committed. The live server reads the same secret from Supabase Vault.

The live server loads its code from one exact commit of this repository, so changes to `server/` or `shared/` also need the `partybox` function redeployed with the new commit id. Its whole source is one line: `import 'https://raw.githubusercontent.com/harryw-developer/hb-partybox/<commit>/server/edge.ts'`.

## Accounts

The first account is made with the one-time code in `SETUP-CODE.txt` and becomes the owner. The owner makes invite codes for other hosts under Hosts and invites. Each code works once, for 7 days. All hosts can see and run every open room.

Another host forgot their password: remove them and send a new invite. The owner forgot theirs: run `delete from partybox.users;` in the Supabase SQL editor (this removes every host, but keeps cards and playlists), add a function secret called `PARTYBOX_SETUP_CODE` in the Supabase dashboard, then sign up with that code.

## Google reviews

Reviews come from [SerpApi](https://serpapi.com). The owner pastes the key in the Google reviews tab. It is stored encrypted and only used on the server. Each place search and each page of reviews uses one search from the SerpApi plan. Without a key the game uses the starter deck in `shared/deck.ts` and `shared/deck2.ts`, which is made up, not real reviews.

## Adding a game

Add its item kind and settings in `shared/types.ts`, its stages in `shared/engine.ts`, what each device sees in `shared/views.ts`, then draw it in `src/Screen.tsx` and `src/Player.tsx`.
