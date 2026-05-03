const MONEY_PATTERN = /\$\s?\d{1,4}(?:,\d{3})*(?:\.\d{2})?/g;

export function formatFrontierDate(date) {
  const parsed = new Date(`${date}T12:00:00Z`);
  return parsed.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function buildSearchUrl({ origin, destination, date }) {
  const params = new URLSearchParams({
    o1: origin,
    d1: destination,
    dd1: formatFrontierDate(date),
    ADT: '1',
    r: 'false',
    mon: 'true',
    promo: '',
    ftype: 'STD',
  });

  return `https://booking.flyfrontier.com/Flight/InternalSelect?${params.toString()}`;
}

export async function extractSearchResults(page, search) {
  await page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});

  const text = await page.locator('body').innerText({ timeout: 15000 });
  const prices = [...text.matchAll(MONEY_PATTERN)].map((match) => match[0]);
  const gowildAvailable = /gowild/i.test(text) && !/gowild[^.\n]{0,80}(unavailable|sold out|not available)/i.test(text);

  return {
    ...search,
    searchUrl: page.url(),
    gowildAvailable,
    gowildFare: findNearbyPrice(text, /gowild/i, { min: 1, max: 1000 }) ?? guessLowestGoWildPrice(prices),
    regularFare: findNearbyPrice(text, /(standard|basic|economy|discount den|regular|dollars)/i, { min: 10, max: 1000 }) ?? guessHighestRelevantPrice(prices),
    departureTime: findFirst(text, /\b(?:[01]?\d|2[0-3]):[0-5]\d\s?(?:AM|PM)?\b/i),
    arrivalTime: null,
    connectionCount: inferConnectionCount(text),
    totalTravelTime: findFirst(text, /\b\d+h(?:\s?\d+m)?\b/i),
    priceCandidates: prices.slice(0, 20),
    extractedAt: new Date().toISOString(),
  };
}

export function findNearbyPrice(text, labelPattern, { min = 0, max = Number.POSITIVE_INFINITY } = {}) {
  const label = labelPattern.exec(text);
  if (!label) return null;

  const start = Math.max(0, label.index - 300);
  const end = Math.min(text.length, label.index + 500);
  const nearby = text.slice(start, end).match(MONEY_PATTERN) ?? [];
  return nearby.find((price) => {
    const numeric = Number(price.replace(/[$,\s]/g, ''));
    return Number.isFinite(numeric) && numeric >= min && numeric <= max;
  }) ?? null;
}

function guessLowestGoWildPrice(prices) {
  if (!prices.length) return null;
  const numeric = prices.map((price) => Number(price.replace(/[$,\s]/g, ''))).filter(Number.isFinite);
  const plausible = numeric.filter((price) => price > 0 && price < 100);
  if (!plausible.length) return null;
  return Math.min(...plausible);
}

function guessHighestRelevantPrice(prices) {
  if (!prices.length) return null;
  const numeric = prices.map((price) => Number(price.replace(/[$,\s]/g, ''))).filter(Number.isFinite);
  const plausible = numeric.filter((price) => price > 10 && price < 1000);
  if (!plausible.length) return null;
  return Math.max(...plausible);
}

function findFirst(text, pattern) {
  return text.match(pattern)?.[0] ?? null;
}

function inferConnectionCount(text) {
  if (/nonstop|non-stop/i.test(text)) return 0;
  const match = text.match(/\b(\d+)\s+stops?\b/i);
  return match ? Number(match[1]) : null;
}
