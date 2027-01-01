# zhar-apps

My personal web apps and website, written in plain HTML, CSS and JavaScript. They run on Vercel and Supabase.

| App | Address | Folder |
|---|---|---|
| Work Tasks, a to-do list for the working week | [tasks.zhar.work](https://tasks.zhar.work) | `web/` |
| My Days, a to-do list for everyday life | [life.zhar.work](https://life.zhar.work) | `life/`, on top of `web/` |
| Our Recipes, a shared recipe book | [recipe.zhar.work](https://recipe.zhar.work) | `recipes/` |
| Pusing, a Singapore trivia game | [trivia.zhar.work](https://trivia.zhar.work) | `trivia/` |
| Towkay, a Singapore property game | [towkay.zhar.work](https://towkay.zhar.work) | `towkay/` |
| Shophouse, a business game | [shophouse.zhar.work](https://shophouse.zhar.work) | `shophouse/` |
| My website | [zhar.work](https://zhar.work) | `home/` |

## Work Tasks

Runs on Vercel, with sign-in and storage by Supabase.

| File | What it does |
|---|---|
| `web/index.html`, `web/app.js` | The page: login, the day's list, voice input |
| `web/store.js` | Reads and saves tasks, customers, files and invites in Supabase |
| `web/theme.js` | The color themes; their colors are at the top of `index.html` |
| `web/sw.js`, `supabase/functions/reminders/` | Hourly reminders: showing them on the device, and sending them |
| `web/holidays.js` | Singapore public holidays; add each new year here |
| `web/supabase.js` | supabase-js 2.120.1, MIT License, unchanged |
| `supabase/schema.sql` | Database tables and the rules that keep each list private |
| `build.sh`, `vercel.json` | Gather the files into `public/`; hosting settings and security headers |

Only invited emails can create an account. The owner invites people from inside the app. The key in `store.js` is Supabase's publishable key, which is meant to be public; never put a secret key in this repository.

## My Days

"My days", at life.zhar.work, is the same app with the files in `life/` on top: seven days a week, no customers, its own look and wording. `sh build.sh life` builds it; `sh build.sh` builds the work app. Both use the same accounts and database; each task's `space` column says which app it belongs to, so a change in `web/` reaches both.

| File | What it does |
|---|---|
| `life/config.js` | The switches and wording (the work app's copy is `web/config.js`) |
| `life/life.css`, `life/life.js` | The look, the greeting and the sky |
| `life/page.sed` | The changes made to `web/index.html` when building |

## Our Recipes

"Our recipes", at recipe.zhar.work: a recipe book shared by the people in a home, with photos, cooking times and timers. `sh build.sh recipes` builds it. It uses the same accounts and Supabase project.

| File | What it does |
|---|---|
| `recipes/index.html`, `recipes/app.js`, `recipes/style.css` | The screens |
| `recipes/store.js` | Homes, recipes and photos in Supabase |
| `recipes/ideas.js` | Recipe sites by cuisine, and reading "steam for 12 minutes" from a step |
| `supabase/functions/join/` | The invite link: shows who invites you and makes the account |

## Home page

`home/` is the page at zhar.work. It is a separate Vercel project (`zhar-home`) and has no build step. `slides.js` turns the pictures in the phone at the top; the pictures (`work.webp` and so on) show made-up tasks and players. A new app needs its tile, its picture and its line under Projects. Its contact form goes through `supabase/functions/contact/`, which keeps each message for 90 days and emails it to the owner.

## Claude version

`claude-app/` is the version that runs as a Claude artifact. It relies on Claude for sign-in, for saving tasks and for correcting voice text, so those parts do not work if the folder is hosted elsewhere.

| File | What it does |
|---|---|
| `index.html` | The whole app: layout, styles and task logic |
| `voice.js` | Records from the microphone and passes the audio to the worker |
| `recorder.js` | Collects sound on the browser's audio thread |
| `voice-worker.js` | Turns the recording into text on the device |
| `big0.ort` to `big4.ort`, `tokens-big.json` | Main speech model, split into parts |
| `encoder.ort`, `decoder.ort`, `tokens.json` | Smaller backup speech model |
| `ort.js`, `ort.wasm` | ONNX Runtime Web, which runs the models |

No tasks, names or passwords are stored in this repository.

## Third-party parts

- **Parakeet TDT-CTC 110M** by NVIDIA NeMo and Suno, converted by the [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) project. Model page: https://catalog.ngc.nvidia.com/orgs/nvidia/teams/nemo/models/parakeet-tdt_ctc-110m (check its license terms before reusing it)
- **Moonshine tiny (English)** by Moonshine AI, MIT License, see `claude-app/model-license.txt`
- **[ONNX Runtime Web](https://github.com/microsoft/onnxruntime)** 1.27.0 by Microsoft, MIT License

## Pusing, the game (trivia.zhar.work)

A wheel game about Singapore for 1 to 6 people, each on their own phone. No account: one person starts a room and the others join with its 4-letter code.

- **Phrase rounds**: spin for points, pick letters, buy vowels, and solve the hidden phrase. Kena saman takes the round's points; MRT delay skips the turn.
- **Quiz rounds**: the wheel picks a category and everyone answers at once. Faster answers earn more.

The **scoreboard** adds up points by nickname, for today and for this week (from Monday, Singapore time): 3 for a solved phrase, 1 for a right quiz answer and 5 for winning against others.

`trivia/` has the page and `supabase/functions/trivia/` has the server: `content.js` and `more.js` (phrases and hand-written questions; add new ones at the end), `make.js` (makes most quiz questions on the spot from tables of facts), `game.js` (the rules) and `index.ts` (rooms). The server spins the wheel and keeps the answers, so a phone never holds an answer before it is shown. A weekly task adds checked phrases to the `private.trivia_phrases` table, and the game uses them within ten minutes. Each phone remembers what it has had, and the server picks things that nobody in the room has seen. Rooms are deleted 12 hours after the last move. Build it with `sh build.sh trivia`.

## Towkay, the property game (towkay.zhar.work)

A property game around Singapore for 2 to 6 players in a room, with computer players for empty seats. No account. It has its own board, cards and name.

- **Your turn**: roll, travel the loop, and buy the place you land on or let everyone make one secret bid. Others pay rent when they stop there.
- **Sets**: own all three places of a colour to build blocks, then a condo. You can also trade, pawn and redeem.
- **The end**: after 10, 20 or 60 rounds the player worth the most wins, or the last one left.
- Someone who misses two turns is played by the computer until they come back.

`towkay/` has the page and `supabase/functions/towkay/` has the server: `board.js` (stops, prices and rents, shared with the page by `build.sh`), `cards.js`, `game.js` (the rules and the computer players) and `index.ts` (rooms). The server rolls the dice and keeps the bids secret until all are in. Rooms are deleted 12 hours after the last move. Build it with `sh build.sh towkay` and check the rules with `node tests/towkay.mjs`.

## Shophouse, the game (shophouse.zhar.work)

A business game for one player, or two in the same city: start with one small shop in Singapore, open more, hire people, and look after your own food, rest, friends and fun. No account: the company is saved under a code. `sh build.sh shophouse` builds it, and `node tests/shophouse.mjs` plays hundreds of games to check the books and the balance.

| File | What it does |
|---|---|
| `supabase/functions/shophouse/game.js` | The rules. The page and the server both run them; the server's result is the one that counts |
| `supabase/functions/shophouse/world.js` | The city, businesses, prices, events, homes and goals. Change numbers here |
| `supabase/functions/shophouse/duo.js` | The rules for two players in one city |
| `supabase/functions/shophouse/index.ts` | Keeps each company and the ranking |
| `shophouse/app.js`, `shophouse/art.js`, `shophouse/buildings.js`, `shophouse/style.css` | The screens, the drawings and the look |

Each kind of business has its own opening hours: a 0 under `time` in `world.js` means it never opens in that shift. `mend` in `game.js` brings saved companies up to date when a rule like this changes.

The page plays each move at once and sends them together when the day is run. The warehouse manager (`wareWork`) and the advice on the Company page (`wareAdvice`) use the same forecast as the shop managers. In `world.js`, each place has what people pay (`spend`), what fittings cost (`fit`) and its `kind`; each business says where it `suits`. Add new places and businesses at the end of their lists. Goals work the same way: saved companies remember them by position, so add new ones at the end. Love, children and dreams are in `romance` and `homeLife`; the expansion manager is in `expandPlan` and `expand`. Shop managers upgrade their own shops (`improve`, set on the Company page). Small problems in a shop go to its manager, and the boss only gets the bigger questions (`ASKS`, `comesUp`). A listed company can sell more shares or buy them back (`shareSale`, `shareBuy`). Cities abroad are in `CITIES`, their areas at the end of `DISTRICTS`; the numbers of all places must stay as they are (`UNITS`). Places abroad are flagships, where each person leads a local team (`teamPay`). A full shop can be extended twice (`extend`), and a rival can be bought (`buyout`). **Two players:** each has their own company and save code, and a row in `shophouse_rooms` holds the city they share (`duo.js`). Whoever reaches a day first decides its weather, news and rivals, and the other gets the same. An invite code or link (`#join=CODE`) lets one other person in. Games for two stay out of the ranking. Companies nobody has played for 90 days are deleted. The line at the bottom of each page shows the version number and whether a newer one is out. The number is in `shophouse/index.html`; raise it with every change you publish.
