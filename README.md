# RideWindow

RideWindow answers one question for motorcycle riders. I have some free time right now, so where should I ride?

You pick your bike, where you are starting from and how much time you have. The app ranks real Texas routes for that exact moment using live weather, typical traffic for the time of day and when the sun sets. Then it hands you off to Google Maps to actually ride it. A Photo Spots page shows good places to stop for pictures and tells you which ones will have the best light today.

Built on the DeepSpace SDK.

## Run it

You need Node 22 or 24 and npm 11.6 or newer.

```bash
npm install
npx deepspace auth login
npx deepspace app init --json
npx deepspace dev start
```

Open the local URL it prints, sign in once, and go to Ride now. The first visit loads the routes, the photo spots and live weather.

## Test it

```bash
npm run validate
npx deepspace test run all
```

The two-rider test needs two test accounts. `tests/collab.spec.ts` explains how to create them.

## Deploy it

```bash
git add -A
git commit -m "RideWindow"
npx deepspace deploy
```

After the first deploy, open the live site and sign in once so the routes and weather load right away. After that the scheduled job keeps everything fresh every 30 minutes.

## Where things live

| Path | What it does |
| --- | --- |
| `src/pages/(app)/home.tsx` | Ride now, the main screen |
| `src/pages/(app)/route/[slug].tsx` | Route details with weather, traffic and nearby photo spots |
| `src/pages/(app)/spots.tsx` | Photo spots map and list |
| `src/pages/(app)/(protected)/garage.tsx` | Pick your bike and home area |
| `src/lib/score.ts` | The ranking logic |
| `src/lib/sun.ts` | Sunset times and which way the light falls on each spot |
| `src/server/ride-sync.ts` | Seeds routes, pulls weather and snaps routes to real roads |
| `src/cron.ts` | Scheduled refresh every 30 minutes |
| `src/actions/index.ts` | Server actions for warm up and the AI explanation |
| `src/ai/tools.ts` | The ride_now tool for AI assistants |
| `src/schemas/ride-schemas.ts` | Data collections and who can read or write them |
| `src/data/seed.ts` | Starting routes and photo spots |
