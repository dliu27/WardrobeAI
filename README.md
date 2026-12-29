# WardrobeAI

Photograph your clothes, then get outfits, packing lists and shopping advice based on what you own.

- **Closet**: upload one photo per piece and tag its category, color, vibe and warmth. Color is guessed for you. Search and filter by any tag.
- **Outfits**: pick Work, Hangout, Date or Cold Weather for three combinations from your closet. Lock a piece to build around it, or shuffle for new ones.
- **Saved & trips**: keep favorite outfits and pack from named lists.
- **Weak spots**: see what your wardrobe lacks, what to buy, and how many outfits each purchase adds.
- **Use in Gemini**: download your closet as a skill for the Gemini app, so its chat can answer using your clothes. Free, no API key.

## Setup

Needs Node 20.12 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5180. No accounts, API keys or paid services are needed. Set `PORT` to use another port.

## Your data

Everything lives in `photos/`: one image file per piece, plus `wardrobe.json` with tags, saved outfits and trips. The folder is gitignored, so it is **never on GitHub**. Back it up or copy it to move your closet to another computer. Removed photos are deleted from disk about a minute later.

Nothing leaves your computer unless you upload the Gemini export yourself. The server listens on localhost only: add authentication before deploying it, because it serves your photos.

## Development

`npm test` runs the tests, `npm run build && npm start` runs the production build.

- `src/lib/outfits.ts`: outfit rules and scoring
- `src/lib/analysis.ts`: weak spot rules
- `server/storage.ts`: the photos folder
