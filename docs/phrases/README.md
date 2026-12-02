# Phrase board: content and voices

## Languages

| Code | Language | Shown as | Direction | Script style | Voice locale | Voice |
|---|---|---|---|---|---|---|
| `ar` | Arabic (primary, opens first) | العربية | rtl | Phrase/Arabic | `ar-AE` | Owner's cloned voice |
| `fr` | French | Français | ltr | Phrase/Latin | `fr-FR` | Owner's cloned voice |
| `es` | Spanish | Español | ltr | Phrase/Latin | `es-ES` | Owner's cloned voice |
| `zh` | Chinese (Mandarin, simplified) | 中文 | ltr | Phrase/Han | `zh-CN` | Owner's cloned voice |
| `ms` | Malay and Indonesian (one pack) | Bahasa | ltr | Phrase/Latin | `ms-MY`; Indonesia-only items `id-ID` | Owner's cloned voice |

Each pack has 4 categories of 8 items, 160 items in all:

| Category | What goes in it |
|---|---|
| Idioms | Colourful expressions whose literal meaning is fun (على راسي: "on my head" means "with pleasure") |
| Proverbs | Short sayings with a point, good for a podcast line or a meeting wrap-up |
| Reactions | Native-sounding exclamations, slang included, with the region in the note |
| Rare words | Words English has no single word for (طرب, sobremesa, 缘分, dépaysement) |

**Content rule: nothing generic.** The owner asked for phrases worth a key: no textbook basics like hello, thank you, yes or no, which anyone can memorise. Every item should be something a learner wouldn't meet on day one and a native speaker would smile at. The five "When pigs fly" idioms (في المشمش, Quand les poules auront des dents, Cuando las ranas críen pelo, 太阳从西边出来, Tunggu kucing bertanduk) are used together on the landing page, so keep them in every pack.

## Pack format (`content/phrases/<lang>.json`)

```json
{
  "lang": "ar", "name": "Arabic", "endonym": "العربية", "dir": "rtl", "script": "Arabic", "order": 1,
  "variety": "Modern Standard Arabic and well-known spoken expressions; the note names the region when a phrase is regional",
  "sayLabel": "Romanised", "meaningLanguage": "en", "reviewed": false,
  "categories": [
    { "id": "idioms", "name": "Idioms", "items": [
      { "id": "ar-ala-rasi", "native": "على راسي", "say": "'ala rasi", "meaning": "With pleasure",
        "literal": "On my head", "note": "Said when you are glad to do what someone asks." },
      { "id": "ar-fil-mishmish", "native": "في المشمش", "say": "fil-mishmish", "meaning": "When pigs fly",
        "literal": "In apricot season", "note": "Egyptian and Levantine. Apricot season is famously short." }
    ] }
  ]
}
```

| Field | Use |
|---|---|
| `native` | Shown on the key. Sent to Speechify unless `tts` is set. |
| `say` | How to say it. Arabic: a simple romanisation, with ʿayn and hamza written as `'`. Chinese: pinyin with tone marks. French and Spanish: an English-reader respelling, with the stressed syllable in capitals. |
| `meaning` | What it means, in natural English, shown on the key. 22 characters or fewer, so it fits the Deck without being cut off. |
| `literal` | Optional. The word-for-word translation, shown in the tooltip and in "Copy for chat". This is half the fun of an idiom, so fill it whenever it differs from the meaning. |
| `note` | Optional. Region, gender forms, when to say it, the source (Confucius, Sun Tzu). Shown in the tooltip. |
| `tts` | Optional. Text sent to Speechify instead of `native`, for when the voice mispronounces it (for example Arabic with vowel marks). Never shown. |
| `id` | Stable. It names the audio file. Never reuse or rename an ID; add a new one instead. |
| `where` | Malay and Indonesian pack only: `MY`, `ID` or `both`. Shown in the tooltip as "Used in …" and picks the item's `lang` attribute through the pack's `htmlLang`. |
| `locale` | Optional. Overrides the pack's voice locale for this item. The Malay and Indonesian pack sets `id-ID` on Indonesia-only items. |

Pack-level extras, Malay and Indonesian only:
- `regions`: display names for `MY`, `ID` and `both`.
- `htmlLang`: `{ "MY": "ms", "ID": "id", "both": "ms" }`.

The other packs don't have these fields. Code must treat them as optional.

Rules:
- IDs are unique across all packs.
- Every category has exactly 8 items: keys 1 to 8, two columns of four.
- Long natives are fine (proverbs are long). The key steps the text down and wraps to two lines (see `system.md`, phrase key).
- French uses typographic apostrophes (’) and a no-break space before `?` and `!`.
- Arabic: never letter-space or justify, never split a word, and keep the Arabic question mark `؟`.
- Chinese proverbs keep the full-width comma `，`.
- Malay and Indonesian: keep standard spelling (`rezeki`, `syok`). Where the two countries use different words, the item belongs to one country and the note gives the other country's word (`Tak apa lah` notes `gak apa-apa`; `Gemas` notes `geram`).

### Review

Every pack ships with `"reviewed": false`. Before the phrase board is announced, the owner gets a native speaker to check the native text, romanisation, meaning, literal translation and recording. Once done, set `"reviewed": true`; the app doesn't show this flag.

What the reviewer should look at closely:
- Regional items, which are marked in their notes: Egyptian, Levantine, Mexico, Spain.
- Slang: 666, 吃瓜, ¡Qué crack!
- Three Arabic expressions that invoke God in everyday speech: ما شاء الله، والله، يا ساتر. Confirm their tone suits the audience.
- Malay and Indonesian: have one reviewer from each country check the `where` tags, the slang (syok gila, jayus, kiasu) and the respellings. Malaysians often soften a final -a to -uh, which the respellings don't show.

## Generating the voices: the owner's cloned voice, with the owner's Speechify CLI

**Every phrase in every language is spoken in the owner's own cloned voice.** Use the owner's Speechify CLI, which Claude Code can run from this machine. Never substitute a stock Speechify voice, another TTS tool or browser speech, even for one language or as a placeholder, unless the owner says so in the chat. Don't call the Speechify API directly either.

Speechify's `simba-3.5` model lets a workspace's cloned voices speak all of its 48 languages, Arabic, French, Spanish, Chinese, Malay and Indonesian included. Two things follow from its docs:
- A voice keeps the accent of the recording it was cloned from, so the owner's clone will speak every pack with the owner's own accent. That is expected. The listening check (step 5) is where the owner decides whether it works, especially for Chinese tones.
- The language must be passed on every call, because without it the voice's own locale decides. The script always passes `{locale}`: the pack's locale, or the item's own `locale` if it has one.

`scripts/voices/generate.mjs` does the work. It reads the packs and `content/phrases/voices.config.json`, runs the CLI once per phrase, applies the cuts in `voices.cuts.json` (step 8), and writes:
- `public/phrases/<lang>/<id>.mp3`
- `public/phrases/index.json` (which IDs have audio, and a version for each clip)
- `content/phrases/voices.lock.json` (a hash per phrase, so unchanged phrases are skipped on the next run)

The script was tested end to end against a stand-in CLI: dry run, samples, a full run of all 160, a re-run that skips all 160, per-item locales for the Malay and Indonesian pack, a missing voice ID (it refuses rather than falling back), a changed voice ID (it regenerates), and a missing CLI.

### Step 1: find the CLI

In PowerShell:

```powershell
Get-Command speechify -ErrorAction SilentlyContinue
speechify --help
```

The owner says the CLI is available to Claude Code. If `speechify` isn't the command name, look for it with `Get-Command *speechify*` and in the npm global bin. If it still isn't found, **stop and ask the owner** for the command name or path.

### Step 2: map its options

From `--help` (and the help of any subcommand, for example `speechify tts --help`), find how to pass:
- the text, preferably from a file or stdin, because that avoids quoting Arabic and Chinese on Windows
- the voice ID
- the model
- the language or locale
- the output format
- the output path

Then fill `cli` in `voices.config.json`:

```json
"cli": {
  "command": "speechify",
  "args": ["tts", "--file", "{textFile}", "--voice", "{voice}", "--model", "{model}", "--language", "{locale}", "--format", "{format}", "--out", "{out}"],
  "textVia": "file",
  "shell": false
}
```

The `args` above are only an illustration. Use the real flags from `--help`.

Placeholders:

| Placeholder | Replaced with |
|---|---|
| `{text}` | The phrase text |
| `{textFile}` | Path to a UTF-8 temp file containing the text |
| `{voice}` | The owner's cloned voice ID (see step 3) |
| `{model}`, `{locale}`, `{lang}`, `{format}` | The values from the config |
| `{out}` | The output file path |

- Text from stdin: set `"textVia": "stdin"` and leave out the text placeholders.
- If the CLI only writes to stdout, wrap the command in a small Node script that pipes stdout to `{out}`, and point `command` at that script.
- Windows: if the command is a `.cmd` or `.ps1` shim (common for npm-installed tools), either set `"shell": true` or use the full path of the real executable.
- Set `"configured": true`.
- The model is `simba-3.0`: the owner's CLI (0.0.2) doesn't accept `simba-3.5` yet, and the owner approved the samples made with `simba-3.0` (2026-12-02). Switch to `simba-3.5` once the CLI offers it, re-run the samples and ask again. If the CLI has no model option, drop `{model}`, but confirm from `--help` or the CLI's defaults that it doesn't fall back to an English-only model.
- The CLI keeps its own key. Never write a key into the config, the repo or a log.

### Step 3: find the owner's cloned voice

1. List the voices with the CLI (for example `speechify voices list`; check `--help` for the real command). Look for the voice the owner cloned. It is the one marked as cloned, personal or custom, or the one that isn't in Speechify's shared catalogue.
2. **If there is exactly one cloned voice, use it. If there are none, or more than one, stop and ask the owner** which voice to use. Never guess and never pick a stock voice instead.
3. Put its ID in `content/phrases/voices.local.json`. This file is gitignored, so the ID of the owner's voice never goes into the public repo:

   ```json
   { "clonedVoiceId": "<the ID from the CLI>" }
   ```

   Setting the `CUE_CLONED_VOICE_ID` environment variable instead also works.
4. Every language in `voices.config.json` already says `"voice": "@cloned"`, which the script replaces with this ID. Leave it that way.

Without the ID the script stops with a message; it never falls back. The lock file and `index.json` record `@cloned`, not the ID.

### Step 4: dry run

```powershell
npm run voices -- --dry-run --lang ar --id ar-ala-rasi
```

Check that the printed command has the cloned voice ID, `ar-AE` and the right flags.

### Step 5: listening check (hard stop)

```powershell
npm run voices -- --sample
```

This writes one sample per voice locale to `public/phrases/_samples/`:
- `ar-AE.mp3`, `fr-FR.mp3`, `es-ES.mp3`, `zh-CN.mp3`: the first idiom in each pack
- `ms-MY.mp3` and `id-ID.mp3`: Malay (Buah tangan) and Indonesian (Jam karet)

All six are in the owner's voice. The folder is gitignored. Send the owner the six full paths and wait for approval before generating anything else.

If the owner isn't happy with a language, the usual fixes are:
- a `tts` field with clearer text (for Arabic, the same words with vowel marks);
- a different `locale` for that language (for example `ar-EG` or `ar-SA` instead of `ar-AE`, or `es-MX` instead of `es-ES`), if the CLI accepts it;
- a fresh clone. That's the owner's call: Speechify notes that pronunciation is most natural when the clone is made from a recording in the language it will speak.

Only use a stock voice for a language if the owner explicitly asks for it. Then set that language's `voice` to the stock ID and note it on the credits page.

### Step 6: generate everything

```powershell
npm run voices
```

Expect `done: 160 made, 0 unchanged, 0 failed`. Failures are listed with the reason; fix the cause and re-run, and only the missing ones are made.

Then commit `public/phrases/**`, `content/phrases/voices.lock.json` and `voices.config.json`. Never commit `voices.local.json`.

### Step 7: later changes

- Edited or added a phrase: run `npm run voices` and only the changed items regenerate.
- Mispronounced: add a `tts` field to that item, then run `npm run voices -- --id <id>`.
- The owner re-clones their voice: update `voices.local.json`. Every phrase's hash changes, so `npm run voices` regenerates all 160.

### Step 8: cut the extra sound after a phrase

The model sometimes runs on after the phrase: a pause, then up to a second of unrelated syllables (most often after short Arabic phrases). Making the clip again doesn't help, because Speechify returns the same audio for the same text. So the clip is cut instead.

- `npm run voices:cuts -- --scan` lists the clips where sound (above −45 dBFS, at least 50 ms) follows a pause of 0.3 s or more. Two-part proverbs show up there too (Perro ladrador, poco mordedor), so listen before cutting. A transcription helps: in December 2026 each part was run through Whisper on this computer to tell a real second half (غزال, alors, tebing, 非福) from junk.
- Add the cut to `content/phrases/voices.cuts.json`: `"<id>": { "from": "<first 16 hex digits of the clip's SHA-256>", "end": <seconds> }`. End it about 0.1 s after the phrase, inside the pause.
- `npm run voices:cuts` applies the list. It keeps the MP3 frames up to `end` with ffmpeg's stream copy (no re-encode), records `{ from, end }` in `voices.lock.json` and rewrites `index.json`. `npm run voices` does the same after generating. It needs ffmpeg on PATH, or `FFMPEG` set to its path.
- A clip made again after its cut was chosen no longer matches `from`. It's left alone, and the script says to listen to it and update its entry.
- `index.json` carries a short hash of every clip under `versions`. The console and the OBS overlay add it to the clip's URL, so a changed clip is fetched again instead of played from the cache.

As of December 2026, 57 clips are cut. One phrase has a `tts` field because the model dropped a word: Tak apa lah is sent as "Tak apa, lah." The phrase, its romanisation and its meaning are unchanged.

Before pushing generated audio to the public repo, the owner confirms that their Speechify plan allows publishing it in a free public app (decision 4 in `docs/decisions.md`).

## Adding a language later

1. Add `content/phrases/<code>.json` with the same 4 × 8 shape and the next `order`.
2. Add its locale and voice to `voices.config.json`, then run the samples and generate.
3. Check that the fonts cover the script. Add a self-hosted face and a Phrase style if not.
4. The Language switch holds five segments, 67 px each in the Deck and 58 in the Desk. A sixth won't fit. Beyond five packs, the switch needs a new design: for example the four most recent languages plus a "More" segment that opens a sheet. Design that in Figma first.
