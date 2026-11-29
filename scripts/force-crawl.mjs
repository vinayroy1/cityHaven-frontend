/**
 * IndexNow submitter for awasio.com (Bing, Yandex, Seznam, Naver, Yep; not Google).
 *
 * Reads every URL from the live sitemap index (/sitemap_index.xml and any nested indexes),
 * dedupes them, and POSTs them to api.indexnow.org in batches of 10,000.
 * The key file public/<KEY>.txt must be deployed to production before a real run.
 *
 * Usage:
 *   npm run seo:indexnow                                  # all sitemap URLs
 *   npm run seo:indexnow -- --dry-run                     # list counts, submit nothing
 *   npm run seo:indexnow -- --only=/nearby/               # only URLs containing this text
 *   npm run seo:indexnow -- --sitemap=https://awasio.com/nearby/sitemaps/uk.xml
 *   npm run seo:indexnow -- --limit=10000                # only the first N URLs (e.g. to retry batch 1)
 *   npm run seo:indexnow -- https://awasio.com/a https://awasio.com/b   # specific URLs
 */

const KEY = process.env.INDEXNOW_KEY || "fcfbbc3c1d6642e7b4cc9f50855df5d7";
const SITE_URL = (process.env.SITE_URL || "https://awasio.com").replace(/\/$/, "");
const HOST = new URL(SITE_URL).host;
const ENDPOINT = "https://api.indexnow.org/indexnow";
const BATCH = 10_000;

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=");
const dryRun = args.includes("--dry-run");
const only = flag("only");
const sitemapArg = flag("sitemap");
const limit = Number(flag("limit")) || 0;
const explicitUrls = args.filter((a) => /^https?:\/\//.test(a));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));

async function fetchText(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "awasio-indexnow/1.0" } });
      if (res.ok) return await res.text();
      if (i >= tries || ![429, 500, 502, 503, 504].includes(res.status)) throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      if (i >= tries) throw e;
    }
    await sleep(2000 * i);
  }
}

/** Walks a sitemap or sitemap index, returning every page URL. */
async function collect(url, seen = new Set()) {
  if (seen.has(url)) return [];
  seen.add(url);
  let xml;
  try {
    xml = await fetchText(url);
  } catch (e) {
    console.warn(`  [skip] ${url}: ${e.message}`);
    return [];
  }
  if (/<sitemapindex[\s>]/.test(xml)) {
    const out = [];
    for (const child of locs(xml)) out.push(...(await collect(child, seen)));
    return out;
  }
  const urls = locs(xml);
  console.log(`  ${String(urls.length).padStart(6)}  ${url}`);
  return urls;
}

async function verifyKey() {
  const loc = `${SITE_URL}/${KEY}.txt`;
  try {
    const body = (await fetchText(loc, 1)).trim();
    if (body === KEY) return true;
    console.error(`[ERROR] ${loc} does not contain the key.`);
  } catch (e) {
    console.error(`[ERROR] Key file not reachable at ${loc} (${e.message}). Deploy public/${KEY}.txt first.`);
  }
  return false;
}

async function submit(urlList, n, total) {
  const body = JSON.stringify({ host: HOST, key: KEY, keyLocation: `${SITE_URL}/${KEY}.txt`, urlList });
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body });
    const label = `batch ${n}/${total} (${urlList.length} URLs)`;
    if (res.status === 200 || res.status === 202) return console.log(`  [ok] ${label}: HTTP ${res.status}`), true;
    const text = (await res.text().catch(() => "")).slice(0, 200);
    if (res.status === 429 && attempt < 3) {
      console.warn(`  [429] ${label}: rate limited, waiting 60s`);
      await sleep(60_000);
      continue;
    }
    const why = { 400: "bad request", 403: "key not valid / key file missing", 422: "URLs not on host or key mismatch" }[res.status] || "";
    console.error(`  [fail] ${label}: HTTP ${res.status} ${why} ${text}`);
    return false;
  }
  return false;
}

async function main() {
  console.log(`IndexNow → ${ENDPOINT}  host=${HOST}${dryRun ? "  (dry run)" : ""}\n`);

  let urls;
  if (explicitUrls.length) {
    urls = explicitUrls;
  } else {
    const root = sitemapArg || `${SITE_URL}/sitemap_index.xml`;
    console.log(`Reading ${root}`);
    urls = await collect(root);
  }

  urls = [...new Set(urls)].filter((u) => {
    try {
      return new URL(u).host === HOST && (!only || u.includes(only));
    } catch {
      return false;
    }
  });
  if (limit) urls = urls.slice(0, limit);
  console.log(`\n${urls.length} unique URLs to submit${only ? ` (matching "${only}")` : ""}.`);
  if (!urls.length) process.exit(1);
  if (dryRun) return;

  if (!(await verifyKey())) process.exit(1);

  const batches = [];
  for (let i = 0; i < urls.length; i += BATCH) batches.push(urls.slice(i, i + BATCH));
  let ok = 0;
  for (let i = 0; i < batches.length; i++) {
    if (await submit(batches[i], i + 1, batches.length)) ok += batches[i].length;
    if (i < batches.length - 1) await sleep(5000);
  }
  console.log(`\nDone: ${ok}/${urls.length} URLs accepted. Check Bing Webmaster Tools → IndexNow to confirm.`);
  if (ok < urls.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
