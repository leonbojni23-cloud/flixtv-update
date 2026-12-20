/**
 * Seed fetcher — builds src/data/seed.json from the public boredflix.to JSON API
 * and the server-rendered detail pages (TMDB metadata embedded in the RSC payload).
 *
 * Usage: npm run seed
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const ORIGIN = "https://boredflix.to";
const OUT = resolve(ROOT, "src/data/seed.json");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getText(url, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 30000);
      const res = await fetch(url, {
        signal: ac.signal,
        headers: {
          "user-agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
          accept: "*/*",
        },
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      await sleep(1200 * (i + 1));
    }
  }
  throw new Error(`GET ${url} failed: ${lastErr?.message}`);
}

async function getJson(url) {
  const text = await getText(url);
  return JSON.parse(text);
}

function slugify(s) {
  return (
    String(s || "title")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "title"
  );
}

function normalize(item, fallbackType) {
  if (!item || typeof item !== "object" || !item.id) return null;
  const type = item.media_type === "tv" || item.media_type === "movie" ? item.media_type : fallbackType;
  if (type !== "movie" && type !== "tv") return null;
  if (item.adult === true) return null;
  const title = type === "movie" ? item.title || item.name : item.name || item.title;
  if (!title) return null;
  return {
    id: Number(item.id),
    media_type: type,
    title: String(title),
    original_title: item.original_title || item.original_name || title,
    overview: item.overview || "",
    poster_path: item.poster_path || null,
    backdrop_path: item.backdrop_path || null,
    release_date: type === "movie" ? item.release_date || null : undefined,
    first_air_date: type === "tv" ? item.first_air_date || item.release_date || null : undefined,
    vote_average: Number(item.vote_average ?? 0),
    vote_count: Number(item.vote_count ?? 0),
    popularity: Number(item.popularity ?? 0),
    genre_ids: Array.isArray(item.genre_ids) ? item.genre_ids : [],
    original_language: item.original_language || "en",
    adult: false,
  };
}

function dedupe(items) {
  const seen = new Set();
  const out = [];
  for (const it of items) {
    if (!it) continue;
    const key = `${it.media_type}:${it.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(it);
  }
  return out;
}

/* ---------- RSC flight payload decoder (for detail pages) ---------- */

function decodeFlight(html) {
  const re = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
  let m;
  const parts = [];
  while ((m = re.exec(html))) {
    try {
      parts.push(JSON.parse('"' + m[1] + '"'));
    } catch {
      /* ignore malformed fragment */
    }
  }
  return parts.join("");
}

function findDeep(obj, predicate, depth = 0) {
  if (!obj || depth > 9 || typeof obj !== "object") return null;
  if (predicate(obj)) return obj;
  const values = Array.isArray(obj) ? obj : Object.values(obj);
  for (const v of values) {
    const found = findDeep(v, predicate, depth + 1);
    if (found) return found;
  }
  return null;
}

function trimDetail(flight, kind, wantedId) {
  for (const line of flight.split("\n")) {
    const idx = line.indexOf(":");
    if (idx <= 0 || idx > 8 || !/^\d+/.test(line.slice(0, idx))) continue;
    if (!line.includes('"kind":"' + kind + '"')) continue;
    let parsed;
    try {
      parsed = JSON.parse(line.slice(idx + 1));
    } catch {
      continue;
    }
    const props = findDeep(
      parsed,
      (o) => o && typeof o === "object" && (o.kind === "movie" || o.kind === "tv") && o.item && Number(o.item.id) === Number(wantedId)
    );
    if (!props) continue;
    const item = props.item;
    const seasonWrap = findDeep(parsed, (o) => o && typeof o === "object" && o.initialSeasonData && o.initialSeasonData.data);
    const initialSeason = seasonWrap?.initialSeasonData || null;

    const cast = (item.credits?.cast || []).slice(0, 24).map((c) => ({
      id: c.id,
      name: c.name,
      character: c.character || "",
      profile_path: c.profile_path || null,
      order: c.order ?? 0,
    }));
    const crew = (item.credits?.crew || [])
      .filter((c) => ["Director", "Writer", "Screenplay", "Story", "Producer", "Executive Producer", "Creator"].includes(c.job))
      .slice(0, 14)
      .map((c) => ({ id: c.id, name: c.name, job: c.job, department: c.department, profile_path: c.profile_path || null }));
    const videos = (item.videos?.results || [])
      .filter((v) => v.site === "YouTube" && v.key)
      .slice(0, 12)
      .map((v) => ({
        key: v.key,
        name: v.name,
        type: v.type,
        site: v.site,
        official: !!v.official,
        published_at: v.published_at || null,
      }));

    const base = {
      kind,
      id: Number(item.id),
      media_type: kind,
      title: kind === "movie" ? item.title || props.title : item.name || props.title,
      original_title: item.original_title || item.original_name || "",
      overview: item.overview || props.overview || "",
      tagline: item.tagline || "",
      poster_path: item.poster_path || null,
      backdrop_path: item.backdrop_path || props.backdropPath || null,
      logo_path: props.logoPath || null,
      release_date: item.release_date || null,
      first_air_date: item.first_air_date || null,
      last_air_date: item.last_air_date || null,
      vote_average: Number(item.vote_average ?? props.rating ?? 0),
      vote_count: Number(item.vote_count ?? 0),
      popularity: Number(item.popularity ?? 0),
      runtime: kind === "movie" ? item.runtime ?? props.runtimeMin ?? null : null,
      episode_run_time: item.episode_run_time || [],
      status: item.status || "",
      original_language: item.original_language || "en",
      genres: (item.genres || props.genres || []).map((g) => (typeof g === "string" ? { id: 0, name: g } : { id: g.id, name: g.name })),
      certification: props.certification || null,
      trailerKey: props.trailerKey || null,
      companies: (item.production_companies || []).slice(0, 6).map((c) => ({ id: c.id, name: c.name, logo_path: c.logo_path || null })),
      credits: { cast, crew },
      videos,
      facts: props.facts || [],
      info: props.info || [],
      created_by: (item.created_by || []).map((c) => ({ id: c.id, name: c.name, profile_path: c.profile_path || null })),
      number_of_seasons: item.number_of_seasons ?? null,
      number_of_episodes: item.number_of_episodes ?? null,
      in_production: !!item.in_production,
      seasons: [],
      belongs_to_collection: item.belongs_to_collection
        ? { id: item.belongs_to_collection.id, name: item.belongs_to_collection.name }
        : null,
    };

    if (kind === "tv") {
      const seasons = (item.seasons || []).map((s) => ({
        season_number: s.season_number,
        name: s.name || (s.season_number === 0 ? "Specials" : `Season ${s.season_number}`),
        episode_count: s.episode_count ?? 0,
        air_date: s.air_date || null,
        poster_path: s.poster_path || null,
        overview: s.overview || "",
        episodes: [],
      }));
      if (initialSeason?.data) {
        const sn = Number(initialSeason.season ?? initialSeason.data.season_number ?? 1);
        const target = seasons.find((s) => s.season_number === sn);
        const episodes = (initialSeason.data.episodes || []).map((e) => ({
          episode_number: e.episode_number,
          season_number: e.season_number ?? sn,
          name: e.name || `Episode ${e.episode_number}`,
          overview: e.overview || "",
          runtime: e.runtime ?? null,
          still_path: e.still_path || null,
          air_date: e.air_date || null,
          vote_average: Number(e.vote_average ?? 0),
        }));
        if (target) target.episodes = episodes;
        else
          seasons.push({
            season_number: sn,
            name: `Season ${sn}`,
            episode_count: episodes.length,
            air_date: initialSeason.data.air_date || null,
            poster_path: null,
            overview: "",
            episodes,
          });
      }
      base.seasons = seasons.sort((a, b) => a.season_number - b.season_number);
    }
    return base;
  }
  return null;
}

async function fetchDetail(item) {
  const slug = slugify(item.title);
  const path = `/${item.media_type}/${item.id}/${slug}`;
  try {
    const html = await getText(ORIGIN + path);
    const flight = decodeFlight(html);
    const detail = trimDetail(flight, item.media_type, item.id);
    if (detail) {
      console.log(`  detail ${item.media_type}:${item.id} ${item.title} (cast ${detail.credits.cast.length}, videos ${detail.videos.length}${item.media_type === "tv" ? `, seasons ${detail.seasons.length}` : ""})`);
      return detail;
    }
    console.warn(`  ! detail parse failed ${path}`);
  } catch (err) {
    console.warn(`  ! detail fetch failed ${path}: ${err.message}`);
  }
  return null;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const i = cursor++;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/* ---------- main ---------- */

const api = (p) => `${ORIGIN}${p}`;

async function main() {
  console.log("[seed] fetching catalog rows…");
  const safe = async (p, fallbackType = "movie") => {
    try {
      const data = await getJson(api(p));
      const arr = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];
      const norm = arr.map((x) => normalize(x, fallbackType)).filter(Boolean);
      console.log(`  ${p} -> ${norm.length}`);
      return norm;
    } catch (err) {
      console.warn(`  ! ${p}: ${err.message}`);
      return [];
    }
  };

  const [
    trendingDayMovies,
    trendingWeekMovies,
    trendingDayTv,
    trendingWeekTv,
    popularMovies,
    popularTv,
    topRatedMovies,
    topRatedTv,
    anime,
    discoverMovies,
    discoverTv,
  ] = await Promise.all([
    safe("/api/trending?timeWindow=day&mediaType=movie&limit=20", "movie"),
    safe("/api/trending?timeWindow=week&mediaType=movie&limit=20", "movie"),
    safe("/api/trending?timeWindow=day&mediaType=tv&limit=20", "tv"),
    safe("/api/trending?timeWindow=week&mediaType=tv&limit=20", "tv"),
    safe("/api/popular?mediaType=movie", "movie"),
    safe("/api/popular?mediaType=tv", "tv"),
    safe("/api/top-rated?mediaType=movie", "movie"),
    safe("/api/top-rated?mediaType=tv", "tv"),
    safe("/api/discover?mediaType=anime&limit=20", "tv"),
    (async () => {
      const pages = await Promise.all([1, 2, 3, 4].map((p) => safe(`/api/discover?mediaType=movie&limit=20&page=${p}`, "movie")));
      return pages.flat();
    })(),
    (async () => {
      const pages = await Promise.all([1, 2, 3, 4].map((p) => safe(`/api/discover?mediaType=tv&limit=20&page=${p}`, "tv")));
      return pages.flat();
    })(),
  ]);

  const rows = {
    trendingDayMovies: dedupe(trendingDayMovies),
    trendingWeekMovies: dedupe(trendingWeekMovies),
    trendingDayTv: dedupe(trendingDayTv),
    trendingWeekTv: dedupe(trendingWeekTv),
    popularMovies: dedupe(popularMovies),
    popularTv: dedupe(popularTv),
    topRatedMovies: dedupe(topRatedMovies),
    topRatedTv: dedupe(topRatedTv),
    anime: dedupe(anime),
  };

  const catalogMap = new Map();
  for (const list of [...Object.values(rows), discoverMovies, discoverTv]) {
    for (const it of list) {
      const key = `${it.media_type}:${it.id}`;
      if (!catalogMap.has(key)) catalogMap.set(key, it);
    }
  }
  const catalog = [...catalogMap.values()];
  console.log(`[seed] catalog size: ${catalog.length}`);

  // Choose detail targets: hero + top titles from each zone
  const heroItems = trendingDayMovies.filter((x) => x.backdrop_path).slice(0, 10);
  const targets = dedupe([
    ...heroItems,
    ...topRatedMovies.slice(0, 5),
    ...popularMovies.slice(0, 5),
    ...trendingDayTv.slice(0, 6),
    ...topRatedTv.slice(0, 5),
    ...popularTv.slice(0, 5),
    ...anime.slice(0, 4),
  ]).slice(0, 34);

  console.log(`[seed] fetching ${targets.length} detail pages…`);
  const detailsArr = await mapLimit(targets, 4, async (item) => {
    const d = await fetchDetail(item);
    return d ? [`${d.media_type}:${d.id}`, d] : null;
  });
  const details = {};
  for (const pair of detailsArr) if (pair) details[pair[0]] = pair[1];
  console.log(`[seed] details: ${Object.keys(details).length}`);

  const payload = {
    generatedAt: new Date().toISOString(),
    source: ORIGIN,
    rows,
    catalog,
    heroKeys: targets.slice(0, 10).map((x) => `${x.media_type}:${x.id}`),
    details,
  };

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(payload), "utf8");
  const size = JSON.stringify(payload).length;
  console.log(`[seed] wrote ${OUT} (${(size / 1024).toFixed(0)} KB)`);
}

main().catch((err) => {
  console.error("[seed] fatal:", err);
  process.exit(1);
});
