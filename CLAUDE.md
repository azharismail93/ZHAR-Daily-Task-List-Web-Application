# Guide for Claude

Six small web apps and a home page by Azhar Ismail, in plain HTML, CSS and JavaScript. No framework and no packages to install. README.md says what each folder and file does; read the section for the app you are changing.

People who ask you for changes here are often not technical. Explain in short, plain words, show a picture of the result, and don't make them run commands.

## How a change goes out

1. Work on a new branch, one change at a time. Never push to `main`.
2. Build and test (below), and look at the page at 320, 390 and 1100 pixels wide.
3. Open a pull request that says in plain words what changes for the person using the app, and anything the owner has to do.
4. The owner checks, merges and publishes. Merging alone publishes nothing: the Vercel projects are not linked to GitHub.

Don't ask for access to Vercel, Supabase, Resend or the domain. If a change needs the database, a server function or a hosting setting, put the code in the pull request and list the step for the owner.

## Build and test

- `sh build.sh` builds Work Tasks into `public/`, `sh build.sh life` My Days, `sh build.sh recipes` Our Recipes, `sh build.sh trivia` Pusing, `sh build.sh towkay` Towkay, `sh build.sh shophouse` Shophouse. `home/` has no build. `public/` is not committed.
- `web/` is shared: a change there reaches both Work Tasks and My Days. Check both.
- `node tests/game.mjs` plays thousands of games of Pusing; `node tests/towkay.mjs` does the same for Towkay; `node tests/shophouse.mjs` plays Shophouse and shows how the businesses do; `node tests/reminder.mjs` checks the reminders.
- The pages talk to the live database. In tests, replace the Supabase client with a stand-in; never create accounts, tasks, rooms or messages in the live one.

## Rules

- This repository is public. No phone numbers, private emails, customer names, passwords or secret keys, in files or in commit messages. The Supabase publishable key in the code is meant to be public.
- Free services only, for personal and non-commercial use.
- The home page must not name the owner's employer, job title, education or certifications.
- Database: add every change to the end of `supabase/schema.sql`. Every table needs row level security, and people may only reach their own rows. Accounts are by invitation only, except for Pusing, Towkay and Shophouse, which have none.
- Pages run under a strict content security policy: no inline scripts, and no scripts from other sites. Put text on the page with `textContent`, never as HTML.
- Pusing: answers stay on the server until they are shown. Add new phrases at the end of `more.js`, because phones remember what they have seen by position. Check every fact, and use facts that don't change. It is its own game: don't use the name or look of a TV show.
- Towkay: it is its own game too. Don't use the name, board, cards or characters of a published board game. The dice, cards and secret bids stay on the server.
- Shophouse: luck and the final result stay on the server. A company's save code is its only key, so never show it in the ranking or a log. After changing numbers, run its test: every business should be able to make money, and a careless player should not.
- Shophouse: raise the version number in `shophouse/index.html` with every change (1.8, 1.9, 1.10 and so on).
- Reminders: every push must show a notification, or an iPhone stops them all.

## Look and wording

- Phone first, and easy to tap. Each app has its own look; keep to the colors and fonts it has.
- Work Tasks is businesslike. My Days, Our Recipes, Pusing, Towkay and Shophouse are warm and friendly.
- Short sentences and everyday words. British spelling on the pages. No text in all capitals.
