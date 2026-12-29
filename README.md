# WardrobeAI

Photograph your clothes, then get outfits, packing lists and shopping advice based on what you own.

- **Closet**: upload photos (one photo can hold several pieces). Claude names each piece and tags its category, color, vibe and warmth. Search and filter by any tag.
- **Outfits**: pick Work, Hangout, Date or Cold Weather for three combinations from your closet. Lock a piece to build around it, or shuffle for new ones.
- **Saved & trips**: keep favorite outfits and pack from named lists.
- **Weak spots**: see what your wardrobe lacks, what to buy, and how many outfits each purchase adds.

## Setup

Needs Node 20.12 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5180. Everything works without a key except automatic photo tagging.

**Photo tagging:** `ant auth login`   # or set `ANTHROPIC_API_KEY`, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart

Without it you fill in tags by hand, and color is guessed from the photo. Tagging is billed per photo to your Claude Console organization; set a cap at https://platform.claude.com/spending/spend-limits.

**Try-on pictures (off for now):** the code is included but hidden until `GEMINI_API_KEY` is set in `.env`. It has not been tested against the live Gemini API.

## Your data

Everything lives in `photos/`: one image file per piece, plus `wardrobe.json` with tags, saved outfits and trips. The folder is gitignored, so it is **never on GitHub**. Back it up or copy it to move your closet to another computer. Removed photos are deleted from disk about a minute later.

Clothing photos are sent to Anthropic when tagged (Claude Opus 5.6 has 30-day data retention). The server listens on localhost only: add authentication before deploying it, because it serves your photos and spends your API credits.

## Development

`npm test` runs the tests, `npm run build && npm start` runs the production build.

- `src/lib/outfits.ts`: outfit rules and scoring
- `src/lib/analysis.ts`: weak spot rules
- `server/storage.ts`: the photos folder
- `server/tagging.ts`, `server/tryon.ts`: Claude and Gemini calls
