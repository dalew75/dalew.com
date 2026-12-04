# dalew.com

Personal website: Next.js 14 (app router), React 18, TypeScript. Pages (one per menu tab): `/`, `/projects` + `/projects/[slug]` (from `content/projects/*.md`), `/work-with-me`, `/about` (`content/about.md`), `/now` (`content/now.md`), `/resume`. Everything under `content/` is public. Static files are in `public/`; e.g. `public/oauth/aiengineerjobs-client.json` is the OAuth client metadata the aiengineerjobs poller (workstation) points at, so it must stay at that URL. `archive/html/` is the old static site, kept for reference and not served.

**Hosting:** the combined droplet (`ssh fairyboo.art`) with **warm-standby slots** (`dalew75/droplet` `lib/slots.sh`, since 2026-11-24): two worktrees of `/home/dale/apps/dalew.com`, `~/apps/slots/dalew-a` (pm2 `dalew-website-a`, 127.0.0.1:3002) and `dalew-b` (`dalew-website-b`, :3005); nginx's upstream `dalew_live` points at the live one. `/api/health` reports `{ok, slot, sha, branch}`; the deploy checks the public one reports the new sha after switching. Server config and the deploy tool live in the `dalew75/droplet` repo (`../droplet`).

## Production approval

**Never push to production** (`promote`, `latest`, `rollback`, a target deploy) without the owner's final approval after they have been able to preview a preview site (owner, 2026-11-27). Changes go on a branch with a preview (`ssh fairyboo.art '~/apps/droplet/bin/site-preview dalew <branch>'`) and reach `main` only after that approval. This overrides the push and deploy rules below.

## Public-site standard (SEO, sharing, analytics)

Follows skill `web-standard` "Public sites": `lib/seo.ts` (`pageMeta()` per page, site URL, socials, Person JSON-LD),
`lib/og-card.tsx` + an `opengraph-image.tsx` per route (1200x630, no emoji: next/og would fetch them from a CDN),
`components/JsonLd.tsx`, `app/sitemap.ts`, `app/robots.ts`, `app/manifest.ts`. **GA4:** set
`NEXT_PUBLIC_GA_MEASUREMENT_ID=G-…` in the build env; unset = no analytics script at all. Events: `generate_lead`
(contact links), `select_content` (social links), via `data-ga` attributes. Owner opt-out: open any page once with
`?owner=1`. Before a preview: `scripts/check-public.sh` (leak guard) and `site-check <url>` (skill web-standard).

## Admin and profile photo

The live site has an owner admin (Admin pill, bottom right) for the profile photo, using the shared
`packages/photo-framer` (vendored in `lib/vendor/photo-framer.js`; update by copying, don't edit). Sign in with a
**one-time admin link**: `scripts/admin-link new "Dale"` (live) or `scripts/admin-link --preview new "Dale"` (preview),
also `list` and `revoke <id|label>`; it runs `bin/admin-link.mjs` on the server over ssh. Opening the link swaps it for a
session (`dw_admin` cookie, HttpOnly; `dw_ui=1` only shows the tools and skips analytics); revoking the link ends that
session. Data lives in `DALEW_DATA_DIR` (`~/data/dalew` live, shared by both slots; `~/data/dalew-preview`; `./.data`
locally, gitignored): `photo.json` (type + base64 image, one file so a change is one rename), `admins.json`,
`sessions.json` (hashes only). Routes: `/admin/[code]`, `POST /admin/signout`, `PUT|DELETE /api/photo` (admin +
`x-dalew: 1` header; see Original photo below), `GET /photo`. The home page and the home/About share cards
render per request so the photo is always current. nginx (droplet `nginx/dalew-website`): 25 MB bodies, `/admin/` out of
the access log. Tests: `npm test` (`test/*.test.mjs`).

**Original photo:** the upload is one multipart PUT (`photo` = the framer's 256 px copy, public at `/photo`;
`original` = the file as picked, up to 20 MB, JPEG/PNG/WebP/HEIC/AVIF; `crop`). The original lands in
`originals/<ts>-<hex>.<ext>` (named in photo.json, previous one deleted) and is served only by the admin-only
`GET /api/photo/original` (private, no-store). It keeps the camera's EXIF (GPS), so it must never get a public route.
nginx allows 25 MB for dalew (droplet `nginx/dalew-website`).

## Work With Me form

`components/ContactForm.tsx` (tabs: Guided, Terminal; same answers) → `POST /api/contact` (`lib/contact.ts`: honeypot,
3 s minimum, 5 per IP an hour, ≤2 links, length caps). Each request is appended to `leads.jsonl` (data dir, 600) first,
then sent to the owner's notifications as a `message.received` (`platform: dalew.com`, `hint: urgent`, `ai: false`, so
no cloud AI tags it) via the droplet's local nats-bridge (`DALEW_BRIDGE_URL`, default `http://127.0.0.1:8080/message.received`)
with the token in `<data dir>/bridge-token`. No token file = saved only. Tokens are made by the owner on the droplet:
`~/apps/droplet/bin/bridge-token dalew-contact ~/data/dalew/bridge-token` (preview: `dalew-preview-contact
~/data/dalew-preview/bridge-token`; its titles start with "[preview]"); log it in droplet SECURITY-LOG.md. Admin →
Requests lists them (`GET /api/contact`, admin only). No email anywhere.

## Projects (picked in Admin)

The site shows the projects the owner ticks and orders in Admin → "Pick and order projects…" (`projects.json` in the
data dir; `/api/projects`, admin + CSRF header to save). The list to pick from is `catalog.json` + `thumbs/<key>.jpg`,
made on the workstation by **`scripts/projects-sync --preview --live`** (also `--local`, `--no-shots`): every project in
the project map (`~/scripts/project-map.d/meta.json`, share-safe descriptions; `excluded` skipped), its last commit
date, and screenshots of public live URLs only (`link:` in content/projects/*.md with `repo:`, or
`content/live-sites.json`; never code-gated or private sites). **Re-run it whenever projects change** (new project,
new live site, big release) so the site stays current. A picked project with a write-up in `content/projects/<slug>.md`
(matched by `repo:` = its folder name) shows it; others get a page built from the catalog. No `projects.json` = the
site shows the content/projects files in `order:`. First 3 picked = the home page's featured. Thumbs: `/thumbs/<key>.jpg`.

## Tip jar (/tip)

The footer's "Send a tip" goes to `/tip`: Buy me a coffee, PayPal, Venmo, and crypto (`components/tip/`, `lib/tip/`).
**The seed never touches this repo, the server or a browser.** It lives only on the owner's workstation, encrypted,
in the private `tipwallet` tool (`~/dev/github/dalew75/tipwallet`); the owner runs `init`/`export` themselves in a
terminal (it refuses pipes, so not through Claude). What the site holds is public:
- `lib/tip/addresses.json` (repo): the mainnet EVM address (one normal wallet address for all EVM chains) and Solana
  address, written by `tipwallet export --repo`. Empty = that option is hidden.
- `tip.json` in `DALEW_DATA_DIR` (server only, `tipwallet server`): `{ "btcAccountKey": "zpub…" }`; `/api/tip/btc`
  derives a new bc1q address per visitor who clicks "Show my Bitcoin address" (counter `tip-btc-index.json`, cookie
  keeps theirs a day, budgets reuse old ones). The preview's data dir gets `{ "testnet": true, … }`
  (`tipwallet server --preview`): Bitcoin testnet4, Base Sepolia, Solana devnet. Sweeps must scan Bitcoin 0..`next`
  from the counter, not a 20-address gap limit (`tipwallet balances` does).
- USDC addresses in `lib/tip/chains.ts` are Circle's native ones (checked 2026-12-04); change only against Circle's list.
- `/api/tip/sol` only fetches a recent Solana blockhash for wallet sends (mainnet RPC: `TIP_SOLANA_RPC` or Solana's).

## Resume

`/resume` renders `content/profile.md` (the owner's own resume: summary, skills, experience, education) with `content/resume.md` at its `<!-- projects -->` line. `resume.md` is only ever talent-agent's approved export (`talent resume export`), never drafts or profile facts: this repo is public, so keep phone, address and the source PDF (`docs/*.pdf`, ignored) out. Neither file = 404 and no link on the home page. Both are read at build time and has to be committed to show on a preview or in production.

## Git

When a change is done, commit it and push `main` to `origin` without asking (user decision). Use Conventional Commit subjects. Never commit secrets or env files.

## Deploying after changes

- **Deploy:** `scripts/deploy-remote.sh <args>` (= `npm run deploy -- <args>`). It refuses unpushed commits on the branch being deployed, then SSHes to the droplet, pulls `~/apps/droplet` and runs `bin/site-deploy dalew <args>`. `stage <latest|n|sha|branch>` builds and starts that version in the standby slot (a minute or two; long timeout) while live keeps serving; `peek` tunnels the standby to http://localhost:23920; `promote` points nginx at it (seconds) and keeps the old one warm; `rollback` flips back (seconds); `slots` shows both; `latest|<target>` = stage + promote; also `status`, `list` (numbered, 0 = newest), `history`. A feature branch may go live; merge it before the next deploy (`stage` refuses otherwise unless `--force`).
- **Flow after a push:** the droplet auto-stages every new main commit within ~2 min (docs-only skipped) and speaks "ready to go live"; check with `scripts/deploy-remote.sh slots`. Then ask the question below; "Deploy latest" = `scripts/deploy-remote.sh promote <sha>` (seconds; refuses if a newer push got staged meanwhile). Not staged yet: `stage latest`. Offer `peek` first for visible changes.
- After committing and pushing a change that affects the live site (anything outside docs/markdown, e.g. `app/`, `components/`, `public/`, `package*.json`, config), **ask with AskUserQuestion** (one question, single choice): "Deploy latest (Recommended)" / "Don't deploy now" / "Deploy a different version". Include the commit subject(s) in the question. Don't deploy without that answer.
- Deploy latest → `promote <sha>` once it's staged (see above), else `scripts/deploy-remote.sh latest` (stage + promote). Report success, or the build error from the tail of the output.
- A different version, or a request in chat ("deploy the previous version", "roll back to before the now page"): run `status` and `list`, and match the description against commit subjects (use `git show --stat <sha>` and this chat's context when subjects are vague). Then confirm with AskUserQuestion offering the 1–3 likeliest commits as `sha  date  subject`, ask about main (next bullet), and deploy. "Previous version" means the commit before the one **currently deployed** (from `status`). "Before feature X" means the parent of the commit that added X.
- **Rolling back to an older version: ask whether to move `main` back too** (AskUserQuestion, single choice): "Keep main as is, just deploy the old version" / "Reset main to it and park the newer commits on a branch". Suggest a branch name from what the newer commits do, `parked/<kebab-feature>`, and list the commits that would move. If they choose reset: `git branch <name> origin/main` → `git push origin <name>` → `git checkout main && git reset --hard <sha>` (local `main` must be clean and pushed first) → `git push --force-with-lease origin main` → `scripts/deploy-remote.sh latest` (site-deploy resets the server's `main` to `origin/main`). Otherwise `scripts/deploy-remote.sh <sha>`.
- When the user asks for a list of versions, show a table: `#` (0 = newest), Commit (short sha), Date, Time (local, HH:MM), Author, Change (plain-words summary), and mark the live one with **← live now**. Always look up the live commit on the server first (`status`); if it's older than the rows shown, add it as an extra row below. `history` shows the deploy log.
- Afterwards run `scripts/deploy-remote.sh status` and tell the user what's live.

## History

`docs/TIMELINE.md`: origin, milestones and one line per finished task (dates only, public repo).
