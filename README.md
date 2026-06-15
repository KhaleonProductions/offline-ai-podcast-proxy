# Offline AI — Podcast Search Proxy

A tiny Vercel serverless function that forwards podcast searches to the
[Podcast Index API](https://podcastindex.org), attaching the API key+secret
**server-side**. The app calls this proxy instead of Podcast Index directly, so:

- the API credentials **never ship in the Android APK** (they'd be extractable);
- popular searches are **cached** at the edge, so thousands of users stay well
  under the free-tier rate limit (and repeat searches are instant).

## Endpoint

```
GET /api/search?q=<term>&max=<n>
```
Returns the Podcast Index `search/byterm` JSON (a `feeds` array of shows).

## Deploy (one time)

1. Push this repo to GitHub.
2. In Vercel: **New Project → import this repo → Deploy.** (No build config needed.)
3. In the Vercel project **Settings → Environment Variables**, add:
   - `PODCAST_INDEX_KEY`    = your Podcast Index API key
   - `PODCAST_INDEX_SECRET` = your Podcast Index API secret
   (Get both free at https://api.podcastindex.org/signup. The SECRET stays only
   here — never put it in code or git.)
4. Redeploy so the env vars take effect.

Your search URL is then:
```
https://<your-project>.vercel.app/api/search?q=astronomy
```
Put that base URL into the app's `PodcastApiConfig.PROXY_BASE_URL`.

## Test it

```
curl "https://<your-project>.vercel.app/api/search?q=astronomy"
```
Should return JSON with a `feeds` array. (Returns `{"error":"proxy not configured"}`
until the env vars are set.)
