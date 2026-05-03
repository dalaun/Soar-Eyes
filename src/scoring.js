export const DEFAULT_ROUTES = [
  { origin: 'ORD', destination: 'DEN' },
  { origin: 'ORD', destination: 'LAS' },
  { origin: 'ORD', destination: 'MCO' },
  { origin: 'ORD', destination: 'MIA' },
  { origin: 'ORD', destination: 'TPA' },
  { origin: 'ORD', destination: 'PHX' },
  { origin: 'ORD', destination: 'ATL' },
  { origin: 'ORD', destination: 'DFW' },
  { origin: 'ORD', destination: 'IAH' },
  { origin: 'ORD', destination: 'HOU' },
];

const BLACKOUT_2026 = new Set([
  '2026-01-01',
  '2026-01-03',
  '2026-01-04',
  '2026-01-15',
  '2026-01-16',
  '2026-01-19',
  '2026-02-12',
  '2026-02-13',
  '2026-02-16',
  '2026-03-13',
  '2026-03-14',
  '2026-03-15',
  '2026-03-20',
  '2026-03-21',
  '2026-03-22',
  '2026-03-27',
  '2026-03-28',
  '2026-03-29',
  '2026-04-03',
  '2026-04-04',
  '2026-04-05',
  '2026-04-06',
  '2026-04-10',
  '2026-04-11',
  '2026-04-12',
  '2026-05-21',
  '2026-05-22',
  '2026-05-25',
  '2026-06-25',
  '2026-06-26',
  '2026-06-27',
  '2026-06-28',
  '2026-07-02',
  '2026-07-03',
  '2026-07-04',
  '2026-07-05',
  '2026-07-06',
  '2026-09-03',
  '2026-09-04',
  '2026-09-07',
  '2026-10-08',
  '2026-10-09',
  '2026-10-11',
  '2026-10-12',
  '2026-11-24',
  '2026-11-25',
  '2026-11-28',
  '2026-11-29',
  '2026-11-30',
  '2026-12-19',
  '2026-12-20',
  '2026-12-21',
  '2026-12-22',
  '2026-12-23',
  '2026-12-24',
  '2026-12-26',
  '2026-12-27',
  '2026-12-28',
  '2026-12-29',
  '2026-12-30',
  '2026-12-31',
]);

export function tomorrowIso(now = new Date()) {
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.toISOString().slice(0, 10);
}

export function normalizeMoney(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;

  const cleaned = String(value).replace(/,/g, '').match(/-?\d+(?:\.\d{1,2})?/);
  return cleaned ? Number(cleaned[0]) : null;
}

export function isBlackoutDate(date) {
  return BLACKOUT_2026.has(date);
}

export function scoreDeal(raw) {
  const gowildFare = normalizeMoney(raw.gowildFare);
  const regularFare = normalizeMoney(raw.regularFare);
  const savings = gowildFare !== null && regularFare !== null ? regularFare - gowildFare : null;
  const blackout = Boolean(raw.blackoutDate ?? isBlackoutDate(raw.date));
  const gowildAvailable = Boolean(raw.gowildAvailable) && gowildFare !== null && !blackout;

  let category = 'bad';
  let priority = 0;
  const reasons = [];

  if (blackout) reasons.push('blackout date');
  if (!gowildAvailable) reasons.push('GoWild unavailable');

  if (gowildAvailable) {
    if (regularFare !== null && regularFare <= gowildFare) {
      category = 'bad';
      priority = 0;
      reasons.push('regular fare is cheaper or equal');
    } else if (savings !== null && savings <= 10) {
      category = 'weak';
      priority = 1;
      reasons.push('savings are too small');
    } else if (gowildFare < 35 && (savings === null || savings >= 75)) {
      category = 'great';
      priority = 3;
      reasons.push('low GoWild fare with strong savings');
    } else if (gowildFare < 60 && (savings === null || savings >= 50)) {
      category = 'good';
      priority = 2;
      reasons.push('solid GoWild fare');
    } else {
      category = 'weak';
      priority = 1;
      reasons.push('GoWild fare is not compelling enough');
    }
  }

  return {
    ...raw,
    gowildFare,
    regularFare,
    savings,
    blackoutDate: blackout,
    category,
    priority,
    valueScore: priority * 100 + Math.max(0, Math.round(savings ?? 0)) - Math.round(gowildFare ?? 999),
    reasons,
  };
}

export function sortDeals(deals) {
  return [...deals].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.valueScore - a.valueScore;
  });
}
