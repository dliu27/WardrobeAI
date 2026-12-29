# WardrobeAI

Photograph your clothes, then get outfits, try-on previews, packing lists and shopping advice based on what you own.

- **Closet**: upload photos (one photo can hold several pieces). Claude names each piece and tags its category, color, vibe and warmth. Search and filter by any tag.
- **Outfits**: pick Work, Hangout, Date or Cold Weather for three combinations from your closet. Lock a piece to build around it, or shuffle for new ones.
- **Try on**: save full-body photos and generate a picture of an outfit on the one you select.
- **Saved & trips**: keep favorite outfits and pack from named lists.
- **Weak spots**: see what your wardrobe lacks, what to buy, and how many outfits each purchase adds.

## Setup

Needs Node 20.12 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5180. Everything except the two AI features works without keys.

| Feature | Credential | Without it |
|---|---|---|
| Photo tagging | `ant auth login`   # or set `ANTHROPIC_API_KEY`, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart | You fill in tags by hand; color is guessed from the photo |
| Try-on images | `GEMINI_API_KEY` in `.env` ([get one](https://aistudio.google.com/apikey)) | Try-on is disabled |

Both services bill per use. Restart after changing `.env`.

## Privacy

Photos and lists live in this browser's IndexedDB. Clearing site data deletes them, and they do not sync between devices. Clothing photos go to Anthropic when tagged (Claude Opus 5.6 has 30-day data retention). Your full-body photo and the outfit's pieces go to Google only when you press Generate. The server listens on localhost only: add authentication before deploying it, because its routes spend your API credits.

## Development

`npm test` runs the tests, `npm run build && npm start` runs the production build.

- `src/lib/outfits.ts`: outfit rules and scoring
- `src/lib/analysis.ts`: weak spot rules
- `server/tagging.ts`, `server/tryon.ts`: Claude and Gemini calls
