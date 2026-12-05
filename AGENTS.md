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

**One shared base for every flavor:** `lib/work-request.mjs` (plain ESM) holds the questions (`STEPS`), choices, limits,
answer parsing, the API's `checkRequest` and `submitRequest`. The Guided and Terminal tabs, the SSH app and the API all
import it; change the questions or checks there only. `via` is `guided`, `terminal` or `ssh`.

`components/ContactForm.tsx` (tabs: Guided, Terminal; same answers) → `POST /api/contact` (`lib/contact.ts`: honeypot,
3 s minimum, 5 per IP an hour, ≤2 links, length caps). Each request is appended to `leads.jsonl` (data dir, 600) first,
then sent to the owner's notifications as a `message.received` (`platform: dalew.com`, `hint: urgent`, `ai: false`, so
no cloud AI tags it) via the droplet's local nats-bridge (`DALEW_BRIDGE_URL`, default `http://127.0.0.1:8080/message.received`)
with the token in `<data dir>/bridge-token`. No token file = saved only. Tokens are made by the owner on the droplet:
`~/apps/droplet/bin/bridge-token dalew-contact ~/data/dalew/bridge-token` (preview: `dalew-preview-contact
~/data/dalew-preview/bridge-token`; its titles start with "[preview]"); log it in droplet SECURITY-LOG.md. Admin →
Requests lists them (`GET /api/contact`, admin only). No email anywhere.

## SSH app (`ssh dalew.com`)

A public terminal app, not a shell: `ssh/main.mjs` → `ssh/server.mjs` (ssh2; any user name, no password or key; no forwarding, sftp,
agent or x11) runs `ssh/session.mjs` (help, work-with-me, about, now, projects, links, exit; `ssh dalew.com now` prints
and leaves). Its text comes from the site's `GET /api/terminal` (markdown already turned into terminal text,
`lib/terminal-text.ts`); work-with-me posts the shared request to `/api/contact` with the visitor's IP in `X-Real-IP`,
so `DALEW_SITE_URL` must reach Next directly (or a loopback-only nginx listener passing `X-Real-IP` through), never the
public nginx. Limits (`LIMITS` in `ssh/server.mjs`, counted from the raw TCP connection): 60 open, 3 per address (IPv6:
per /64), 30 new per address an hour, 20 s to finish the handshake, 30 s to open a terminal, 10 min idle, 45 min max,
256 KB of unread output and 64 KB of queued input before a visitor is dropped; site text is stripped of control
characters before it reaches a terminal. Host key:
`$DALEW_DATA_DIR/ssh_host_ed25519_key` (made on first start; keep it, or visitors get a "host key changed" warning).
Env: `DALEW_SSH_PORT` (2222), `DALEW_SSH_BIND` (0.0.0.0), `DALEW_SITE_URL`, `DALEW_SSH_LABEL`, `DALEW_SSH_HOST_KEY`.
Locally: `npm run ssh` with the site on :3000, then `ssh -p 2222 localhost`. Work With Me shows the command only when
the build has `DALEW_SSH_COMMAND` set (e.g. `ssh dalew.com`), so the page never advertises it before it's public.

**Test copy (2026-12-04):** the shared preview slot was busy with another branch, so this branch runs as its own
copy: worktree `~/apps/slots/dalew-sshtest`, pm2 `dalew-sshtest-web` (127.0.0.1:3019) and `dalew-ssh-preview`
(127.0.0.1:2222, not public), data `~/data/dalew-sshtest` (no bridge token: requests are saved, not notified). Try it through the admin SSH as a jump host:
`ssh -J fairyboo.art -p 2222 hi@localhost`. Started by hand (not in the droplet's `ecosystem.config.js`); remove with `pm2 delete dalew-sshtest-web
dalew-ssh-preview` and `git worktree remove ~/apps/slots/dalew-sshtest` (in `~/apps/dalew.com`).

**Going live (owner chose port 2222, 2026-12-04: visitors type `ssh -p 2222 dalew.com`):** after the owner approves
the preview and this branch reaches main:
1. droplet `ecosystem.config.js`: a `dalew-ssh` pm2 app, `script: ssh/main.mjs`, cwd `~/apps/dalew.com` (the main
   checkout), env `DALEW_DATA_DIR=/home/dale/data/dalew`, `DALEW_SSH_PORT=2222`, `DALEW_SITE_URL=http://127.0.0.1:3090`,
   `max_memory_restart: 120M`; restart it after each deploy that changes `ssh/` or `lib/work-request.mjs`.
2. droplet nginx: a loopback-only server, `listen 127.0.0.1:3090;` → `proxy_pass http://dalew_live;` with
   `proxy_set_header X-Real-IP $http_x_real_ip;` (keeps the SSH app's visitor IP; never listen on a public address).
3. `sudo ufw allow 2222/tcp`; log it in the droplet SECURITY-LOG.md.
4. Build env `DALEW_SSH_COMMAND="ssh -p 2222 dalew.com"` so Work With Me shows the line.
5. Check from outside: `ssh -p 2222 dalew.com now`, and one work-with-me request reaching the owner's notifications.
Then remove the test copy (above).

**On the preview slot (2026-12-04):** `dalew-ssh-preview` now runs from `~/apps/slots/dalew-preview` against :3012 (data
`~/data/dalew-preview`, host key still `~/data/dalew-sshtest/ssh_host_ed25519_key`). site-preview passes only
`NEXT_PUBLIC_*` keys to the build, so the "$ ssh" tab on the preview needs a hand rebuild in that folder with
`DALEW_SSH_COMMAND="ssh -J fairyboo.art -p 2222 hi@localhost"`, then `pm2 reload dalew-website-preview`; a new
`site-preview` run drops the tab again.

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

**Pictures of private apps (review first):** the source list is `~/.local/share/dalew-shots/sources.json`
(`$DALEW_SHOTS_DIR`; kept out of this public repo because it names local ports): per project a page on this computer
(`http://127.0.0.1:<port>`), a public page, or an image in a project's repo (`<repo>/<path>`); never tokens or access
codes. `scripts/projects-sync review [key…]` captures them into `review/` there with a contact sheet
`review/index.html`; `projects-sync approve <key…>` / `drop <key…>`. A send includes only approved pictures whose file
still matches the sha256 recorded at approval (`bin/app-shots.mjs`), so nothing private reaches the site unseen. A URL source may list `click` selectors (up to 5) to close a pop-up or open a
calmer screen first, page-only steps; never ones that change an app's shared state (big-screen's channel is server
state, so no key presses there). An app
that isn't running is skipped (its approved picture stays). Look for personal data (inbox items, names, money,
hostnames) before approving.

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
