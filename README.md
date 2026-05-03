# Soar Eyes

A personal GoWild deal radar for spotting high-value Frontier flights.

This is intentionally conservative:

- one browser tab at a time
- capped searches per run
- delay between searches
- cache per route/date
- no CAPTCHA bypassing
- debug artifacts instead of aggressive retries

## What It Produces

Each dataset row includes:

- `origin`
- `destination`
- `date`
- `gowildAvailable`
- `gowildFare`
- `regularFare`
- `savings`
- `blackoutDate`
- `category`
- `priority`
- `valueScore`
- `reasons`
- `searchUrl`

The actor also writes a `BEST_DEALS` key-value record containing the sorted results.

## Scoring

Current scoring rules:

- `great`: GoWild under `$35` and saves at least `$75`
- `good`: GoWild under `$60` and saves at least `$50`
- `weak`: GoWild exists but savings are small or fare is not compelling
- `bad`: GoWild unavailable, blackout date, or regular fare is cheaper/equal

## Local Test

The scoring logic has no Apify or browser dependency:

```bash
npm test
```

## Apify Setup

1. Create a new Actor on Apify.
2. Push this folder with the Apify CLI or connect it to a Git repository.
3. Run once manually with a very small route list.
4. Check the dataset and debug artifacts.
5. Only then add a schedule.

Suggested Chicago schedule:

- `12:05 AM America/Chicago`
- `8:00 AM America/Chicago`
- `3:00 PM America/Chicago`
- `9:00 PM America/Chicago`

## Important Notes

Frontier may change page structure, login requirements, or automation protections. If extraction fails, the actor saves screenshot and HTML artifacts in the `gowild-cache` key-value store so the selectors can be adjusted without guessing.

Keep this as a personal alert system: limited route list, slow pacing, and no bypassing access controls.
