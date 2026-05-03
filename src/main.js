import { Actor, log } from 'apify';
import { chromium } from 'playwright';
import { DEFAULT_ROUTES, scoreDeal, sortDeals, tomorrowIso } from './scoring.js';
import { buildSearchUrl, extractSearchResults } from './frontier.js';

await Actor.init();

try {
  const input = await Actor.getInput() ?? {};
  const routes = normalizeRoutes(input.routes ?? DEFAULT_ROUTES);
  const dates = normalizeDates(input.dates);
  const searches = buildSearches(routes, dates).slice(0, input.maxSearchesPerRun ?? 10);
  const store = await Actor.openKeyValueStore('gowild-cache');

  log.info(`Starting GoWild scan for ${searches.length} one-way searches.`);

  const browser = await chromium.launch({ headless: input.headless ?? true });
  const context = await browser.newContext({
    viewport: { width: 1365, height: 900 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36',
  });

  const results = [];

  for (const search of searches) {
    const cached = await readFreshCache(store, search, input.cacheTtlHours ?? 2);
    if (cached) {
      log.info(`Using cached result for ${search.origin}-${search.destination} ${search.date}.`);
      const cachedResult = { ...cached, fromCache: true };
      await Actor.pushData(cachedResult);
      results.push(cachedResult);
      continue;
    }

    const page = await context.newPage();
    const url = buildSearchUrl(search);

    try {
      log.info(`Searching ${search.origin} -> ${search.destination} on ${search.date}.`);
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

      if ((input.loginWaitSeconds ?? 0) > 0) {
        await page.waitForTimeout(input.loginWaitSeconds * 1000);
      }

      const extracted = await extractSearchResults(page, search);
      const scored = scoreDeal(extracted);
      await writeCache(store, search, scored);
      await Actor.pushData(scored);
      results.push(scored);
    } catch (error) {
      log.warning(`Search failed for ${search.origin}-${search.destination} ${search.date}: ${error.message}`);
      const failure = scoreDeal({
        ...search,
        searchUrl: url,
        gowildAvailable: false,
        gowildFare: null,
        regularFare: null,
        extractionError: error.message,
        extractedAt: new Date().toISOString(),
      });

      if (input.debugArtifacts ?? true) {
        await saveDebugArtifacts(store, page, search);
      }

      await Actor.pushData(failure);
      results.push(failure);
    } finally {
      await page.close().catch(() => {});
      await politeDelay(input.minDelaySeconds ?? 25);
    }
  }

  await browser.close();

  const ranked = sortDeals(results);
  await Actor.setValue('BEST_DEALS', ranked);
  log.info(`Finished. Best category: ${ranked[0]?.category ?? 'none'}.`);
} finally {
  await Actor.exit();
}

function normalizeRoutes(routes) {
  return routes
    .filter((route) => route?.origin && route?.destination)
    .map((route) => ({
      origin: String(route.origin).trim().toUpperCase(),
      destination: String(route.destination).trim().toUpperCase(),
    }));
}

function normalizeDates(dates) {
  if (Array.isArray(dates) && dates.length > 0) {
    return dates.map((date) => String(date).slice(0, 10));
  }
  return [tomorrowIso()];
}

function buildSearches(routes, dates) {
  return routes.flatMap((route) => dates.map((date) => ({ ...route, date })));
}

async function readFreshCache(store, search, ttlHours) {
  if (ttlHours <= 0) return null;
  const cached = await store.getValue(cacheKey(search));
  if (!cached?.extractedAt) return null;

  const ageMs = Date.now() - new Date(cached.extractedAt).getTime();
  return ageMs < ttlHours * 60 * 60 * 1000 ? cached : null;
}

async function writeCache(store, search, value) {
  await store.setValue(cacheKey(search), value);
}

function cacheKey({ origin, destination, date }) {
  return `${origin}-${destination}-${date}`;
}

async function politeDelay(seconds) {
  await new Promise((resolve) => {
    setTimeout(resolve, Math.max(0, seconds) * 1000);
  });
}

async function saveDebugArtifacts(store, page, search) {
  const prefix = `debug-${cacheKey(search)}`;
  await store.setValue(`${prefix}.html`, await page.content(), { contentType: 'text/html' }).catch(() => {});
  await store.setValue(`${prefix}.png`, await page.screenshot({ fullPage: true }), { contentType: 'image/png' }).catch(() => {});
}
