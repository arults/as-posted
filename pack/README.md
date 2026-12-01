# As Posted — submission pack

**Not filed. Do not submit this.**

This folder is a draft for a later Open Agentic Web Challenge filing. Nothing here has been sent to Devpost. Do not file, edit, or submit an entry from this pack.

## Hard blocker

The official rules require a public YouTube video of the entrant explaining the project. That video has not been made. The official YouTube video of Arul explaining the project is still missing. It has to be Arul, not an AI-generated or scripted stand-in. This pack does not include an explanation video, a script, a shot list, or a YouTube URL. Filing is blocked until that recording exists.

The clip in `site/demo.mp4` is a silent product-use recording. It is not the official explanation video.

## What a stranger should see

As Posted is a sample shop desk (Loft Hire), not a live hire counter. If a sentence is not on that desk's published board, the desk says **Not posted.** The default reader uses no API key. A visitor may optionally bring their own model; the cite gate still refuses any sentence that is not on the board. There is no live inventory.

On the page:

1. The Counter board is visible before anyone asks.
2. "Open Saturday?" answers in one line: "Saturday we are open 10am–4pm." That line is marked on the board. Weekdays are the same posted hours, written as 10am–6pm.
3. "Open Sunday?" answers **Not posted.** No board line is marked. Sunday is not on the board.
4. "Size 42 harness?" asks before it loads the Hire desk network: "Load the Hire desk network? It may only say a line from its board."
5. After load, the hire board is shown and "Size 42 sit harness is on the hire board." is marked.
6. "Size 39 harness?" answers **Not posted.** The hire board lists sizes 40 and 42, not 39.

## Silent product demo

| | |
|---|---|
| File | `site/demo.mp4` |
| Length | 19.7 seconds |
| Picture | 1280×800, H.264, no audio, no title cards |
| What it shows | The path above, with the consent question held long enough to read |

Production `https://asposted.vercel.app/demo.mp4` is still the older clip until this pull request is merged. Do not describe the production clip as this one.

## Screenshots

Taken from this branch, desktop 1280×800 unless noted.

| File | What it shows |
|---|---|
| `screenshots/01-counter-board.png` | Counter board before a question |
| `screenshots/02-saturday.png` | Saturday hours on one line, line marked |
| `screenshots/03-sunday.png` | Not posted, no line marked |
| `screenshots/04-consent.png` | Hire-desk consent, counter board still visible |
| `screenshots/05-size-42.png` | Size 42 posted on the hire board |
| `screenshots/06-size-39.png` | Size 39 not posted; 40 and 42 remain |
| `screenshots/07-declined.png` | "Don't load" stays on the counter |
| `screenshots/08-mobile-saturday.png` | Phone width; Saturday hours stay together |
| `screenshots/09-mobile-consent.png` | Phone width; consent question is on screen |
| `screenshots/before-phone-idle.png` | Phone, before this pass: the large line is "Ask the desk." |
| `screenshots/before-phone-saturday.png` | Phone, before this pass: Saturday hours wrap onto two lines |
| `screenshots/after-phone-idle.png` | Phone, after: "Only what's posted." and the Saturday and Sunday examples |
| `screenshots/after-phone-saturday.png` | Phone, after: Saturday hours on one line, answer focused |

## Public artifacts

Source of truth for this pack is the pull request branch, not production.

Repo: https://github.com/arults/as-posted

Pull request: https://github.com/arults/as-posted/pull/1

Branch: `cursor/glance-board-8342`

| Artifact | In the repo | On production today |
|---|---|---|
| Page | `site/index.html` | https://asposted.vercel.app/ still serves the pre-PR page (no board on the page; Saturday line is still "10-16") |
| Counter board | `site/boards/counter.json` | https://asposted.vercel.app/boards/counter.json is the old "10-16" / "10-18" board |
| Hire board | `site/boards/hire.json` | https://asposted.vercel.app/boards/hire.json |
| Manifest | `site/agent-manifest.json` | https://asposted.vercel.app/agent-manifest.json |
| Counter network | `site/counter.network.json` | https://asposted.vercel.app/counter.network.json |
| Hire network | `site/hire.network.json` | https://asposted.vercel.app/hire.network.json |
| Peer map | `site/links.json` | https://asposted.vercel.app/links.json |
| Runtime | `site/runtime/runtime.mjs` | https://asposted.vercel.app/runtime/runtime.mjs |
| Silent demo | `site/demo.mp4` | https://asposted.vercel.app/demo.mp4 is the older clip |

Production was last deployed as a single production deployment. It does not update when this pull request is pushed. Merge is waiting on Arul. This pack must not be described as what https://asposted.vercel.app/ shows today.

A preview URL, if one was created without promoting production, is recorded at the bottom of this file.

## Honesty limits to keep in any later filing

- Sample shop, not a live hire desk.
- No required API key. The optional key stays in the browser.
- No live inventory. Sizes and hours are posted sentences, not a stock system.
- Both desks are on one origin. Cross-origin peer load fails closed and is not enabled on the live site.
- No public MCP facade.
- The project has not been submitted.

## Tests

`npm test` — 29 tests. The earlier CI run 46351065848 was `1..28`, `# tests 28`, `# pass 28`. This pass adds one test for the first-visit line, the answer focus, and the focus ring. GitHub Actions workflow `.github/workflows/test.yml` runs that command on pull requests and on pushes to `main`.

## What changed on this pass

A first visit was hard to read in one look. Three small page changes, with the board rule, cite gate, hire consent, peer policy, and key handling left as they were:

- The large first line is "Only what's posted." The line under it names Open Saturday? and says Sunday is not on the board.
- On a phone, the Saturday sentence stays on one line. There is no horizontal scroll, and the answer and the board stay on the screen.
- The answer can take keyboard focus, with a visible gold ring. Enter in an empty question field repeats the Saturday and Sunday hint. `aria-live` on the answer is still there.

## Preview

https://asposted-j7fxl3f04-eden-0d67.vercel.app/

This is the PR demo URL. It is a preview deployment of the site files on this branch. It was not promoted. `target` is empty and it has no production alias, so https://asposted.vercel.app/ is unchanged. The preview sends `x-robots-tag: noindex`.

An earlier preview, https://asposted-8so989hib-eden-0d67.vercel.app/, is the one the official checker first rejected. The previous passing preview was https://asposted-dc267vhmz-eden-0d67.vercel.app/. Use the URL above.

The official checker `skills/agentify-website/scripts/check_partner.mjs` from cognizant-ai-labs/agentic-web at `90d561d6185d3b5625f9d8055da4d259074af745` exited 0 for both `/counter` and `/hire` of that previous preview. That pass is not Stage One certification. The official Stage One / submission validation script is still unpublished. A later pass on 1 Dec 2026, 07:43 Asia/Hong_Kong reconfirmed exit 0 on both `/counter` and `/hire` of that previous preview, using a `check_partner.mjs` identical to official repo `1bf8022e00ad86284caf13094799be49f0708112` (the script blob is unchanged since `90d561d`).

On 1 Dec 2026, 12:15 Asia/Hong_Kong, the same `check_partner.mjs` (identical to `1bf8022e00ad86284caf13094799be49f0708112`) exited 0 for both:

- `https://asposted-j7fxl3f04-eden-0d67.vercel.app/counter`
- `https://asposted-j7fxl3f04-eden-0d67.vercel.app/hire`

| Artifact | Preview |
|---|---|
| Page | https://asposted-j7fxl3f04-eden-0d67.vercel.app/ |
| Counter board | https://asposted-j7fxl3f04-eden-0d67.vercel.app/boards/counter.json |
| Hire board | https://asposted-j7fxl3f04-eden-0d67.vercel.app/boards/hire.json |
| Manifest | https://asposted-j7fxl3f04-eden-0d67.vercel.app/agent-manifest.json |
| Counter network | https://asposted-j7fxl3f04-eden-0d67.vercel.app/counter.network.json |
| Hire network | https://asposted-j7fxl3f04-eden-0d67.vercel.app/hire.network.json |
| Peer map | https://asposted-j7fxl3f04-eden-0d67.vercel.app/links.json |
| Runtime | https://asposted-j7fxl3f04-eden-0d67.vercel.app/runtime/runtime.mjs |
| Action bridge | https://asposted-j7fxl3f04-eden-0d67.vercel.app/action-bridge.html |
| Silent demo | https://asposted-j7fxl3f04-eden-0d67.vercel.app/demo.mp4 |

Deployment id: `dpl_J2XpzUrN8SFiZTgdyupBi2zmurTW`.

The PR demo URL is this noindex preview, not production.

## On file

No idea-lock time is on file.

The first commit on main is `e9159dd08d06fdb205d3c3931ba9045186f1cf0a`. Its author date is 2026-11-29T18:16:59Z, which is 30 Nov 2026, 02:16:59 Asia/Hong_Kong. The GitHub repository `created_at` is 2026-11-29T18:17:01Z, which is 30 Nov 2026, 02:17:01 Asia/Hong_Kong.

The first public URL on file is production https://asposted.vercel.app/, deployment `dpl_6w1HHW6F7pJnFr8CPfHp4nd1Rzno`, also aliased at https://asposted-eden-0d67.vercel.app/. That is from the STATUS packed 30 Nov 2026, about 02:19 AM Asia/Hong_Kong. The first HTTP 200 clock time is not recorded.

Talks/usage: none on file.
