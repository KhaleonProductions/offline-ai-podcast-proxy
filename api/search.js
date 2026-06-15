import crypto from "node:crypto";

/**
 * Podcast search proxy.
 *
 * The app calls THIS endpoint (not Podcast Index directly), so the API key+secret
 * live only here (as Vercel env vars), never in the shipped APK. This also lets us
 * cache popular searches and absorb rate limits across all users behind one key.
 *
 * GET /api/search?q=<term>&max=<n>
 *   -> the Podcast Index search/byterm JSON response
 *
 * Env vars (set in the Vercel dashboard, NOT in code):
 *   PODCAST_INDEX_KEY     your Podcast Index API key
 *   PODCAST_INDEX_SECRET  your Podcast Index API secret
 */
export default async function handler(req, res) {
  const q = (req.query.q || "").toString().trim();
  const max = Math.min(parseInt(req.query.max || "25", 10) || 25, 50);
  if (!q) {
    res.status(400).json({ error: "missing query ?q=" });
    return;
  }

  const key = process.env.PODCAST_INDEX_KEY;
  const secret = process.env.PODCAST_INDEX_SECRET;
  if (!key || !secret) {
    res.status(500).json({ error: "proxy not configured" });
    return;
  }

  // Podcast Index "Amazon style" auth: sha1(key + secret + unixSeconds) hex.
  const date = Math.floor(Date.now() / 1000).toString();
  const auth = crypto.createHash("sha1").update(key + secret + date).digest("hex");

  const url =
    "https://api.podcastindex.org/api/1.0/search/byterm" +
    `?q=${encodeURIComponent(q)}&max=${max}`;

  try {
    const upstream = await fetch(url, {
      headers: {
        "User-Agent": "OfflineAI-PodcastProxy/1.0",
        "X-Auth-Key": key,
        "X-Auth-Date": date,
        "Authorization": auth,
      },
    });
    const body = await upstream.text();

    // Cache popular searches at the edge: 500 users searching "astronomy" hit
    // Podcast Index once, then serve from cache for an hour. Keeps us well under
    // the rate limit and makes repeat searches instant.
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    res.setHeader("Content-Type", "application/json");
    res.status(upstream.ok ? 200 : upstream.status).send(body);
  } catch (e) {
    res.status(502).json({ error: "upstream failed", detail: String(e) });
  }
}
