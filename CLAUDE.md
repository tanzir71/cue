# Cue: instructions for Claude Code

You are building **Cue** (working name): a creator console for a solo creator. It has sound pads, a bleep key, voice effects, a phrase board in five language packs (Arabic first, then French, Spanish, Chinese, and Malay and Indonesian), mic clean-up and camera extras. It comes in three sizes (Pill, Deck, Desk) and must be usable in streams, recordings and office calls.

This folder is the repository. The owner designs in Figma first and ships in milestones that go live on GitHub Pages, so people can use each one straight away.

## Read first, in this order

1. `HANDOVER.md`: what exists, the decisions already made, how the milestones run.
2. `docs/milestones.md`: the plan. Work on one milestone at a time, in order.
3. The spec for the milestone you are on (each milestone names its docs).

## Sources of truth

- Figma file "Stream - Podcast": https://www.figma.com/design/P1eF2bRhad7AeqaX1fdkfA/Stream---Podcast
  If a Figma MCP server is connected, use `get_design_context` / `get_screenshot` on the node IDs in `docs/design/figma-nodes.md` for exact values.
- `docs/design/*.md`, `docs/design/tokens.css` and the images in `docs/design/reference/`.
- Copy: use the exact strings in `docs/design/landing.md` and `docs/design/console.md`. Do not rewrite copy. If a string is missing, write it in the same voice: plain, sentence case, no exclamation marks except inside phrase content.
- Phrase content: `content/phrases/*.json`. Do not edit phrases, meanings or romanisation unless the owner asks.

If the docs and Figma disagree, Figma wins for visuals and the docs win for behaviour. Note the conflict in your milestone report.

## Hard rules

- No italics anywhere: no `font-style: italic`, no `<em>`/`<i>` styling, and no synthesised obliques.
- Use only colours from `tokens.css`. Red (`--live-base`) means "the call can hear this", and nothing else (the wordmark lamp is the one brand use).
- Overusing any element makes it cheap. Don't add decoration, gradients, glows, shadows, extra icons or extra sections the design doesn't have.
- Labels are words, not icons, unless the design shows an icon.
- Static site only, hosted on GitHub Pages. No server, no accounts, no analytics, no cookies, no third-party requests at runtime. Self-host fonts and ML models.
- Sound and video are processed on the user's computer. Never upload audio, video or phrase text anywhere.
- Never commit secrets. The Speechify CLI handles its own key; the key never goes in this repo, a log or a commit.
- **Phrase voices are the owner's cloned voice, in every language.** Generate them only with the owner's Speechify CLI, as described in `docs/phrases/README.md`. Never use a stock voice, another TTS tool or browser speech instead, even as a placeholder, unless the owner says so. The clone's voice ID stays in the gitignored `content/phrases/voices.local.json`.
- Accessibility floor: visible keyboard focus, every control reachable by keyboard, `aria-pressed`/`aria-checked` on toggles, `role="slider"` on knobs, `prefers-reduced-motion` respected, text contrast 4.5:1.
- Windows is the owner's main machine. npm scripts must work in PowerShell (no bash-only syntax). Use Node scripts for tooling.

## How every milestone runs

1. Re-read the milestone in `docs/milestones.md` and list its tasks in your todo list.
2. Build it. Keep commits small and named `M<n>: <what changed>`.
3. Run the gates: `npm run typecheck`, `npm run build`, `npm test` (where tests exist), and `npm run shots` to screenshot the built pages at 1440 and 390 wide. Compare the shots with `docs/design/reference/` and fix what's off.
4. Update `README.md` (what works now, live URL) and `CHANGELOG.md` (one short entry per milestone).
5. Commit, tag `m<n>`, push to `main`. GitHub Actions deploys to Pages.
6. Wait for the deploy to finish (`gh run watch`), then open the live URL and check the milestone's "Live check" items.
7. Report to the owner in five lines or fewer: what's live, the URL, anything skipped, and what needs their input.
8. Start the next milestone only when its "Before you start" items are met.

Push at the end of each milestone without asking, once the gates pass. Never force-push, rewrite published history or delete tags.

## Stop and ask the owner when

- `gh auth status` fails, or the repo name is already taken.
- The Speechify CLI can't be found (the owner says Claude Code has access to it), or its `--help` doesn't show how to pass voice, model, language and output path.
- The owner's cloned voice can't be found in the CLI's voice list, or there is more than one cloned voice.
- The listening check for phrase voices is due (M3); the owner must approve the six samples (one per voice locale) in their cloned voice.
- Something needs money, an account or a store listing (Chrome Web Store, code signing).
- A decision in `docs/decisions.md` is marked "owner decides" and the milestone needs it.
- You'd have to break a hard rule above to finish.

For anything else, make the sensible call, note it in the milestone report and carry on.
