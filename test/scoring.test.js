import test from 'node:test';
import assert from 'node:assert/strict';
import { isBlackoutDate, normalizeMoney, scoreDeal, sortDeals } from '../src/scoring.js';

test('normalizes money strings', () => {
  assert.equal(normalizeMoney('$153.00'), 153);
  assert.equal(normalizeMoney('From $1,234'), 1234);
  assert.equal(normalizeMoney(''), null);
});

test('scores fake savings as weak', () => {
  const deal = scoreDeal({
    date: '2026-05-20',
    route: 'ORD-MIA',
    gowildAvailable: true,
    gowildFare: '$153',
    regularFare: '$156',
  });

  assert.equal(deal.category, 'weak');
  assert.equal(deal.savings, 3);
});

test('scores cheap high-savings fares as great', () => {
  const deal = scoreDeal({
    date: '2026-05-20',
    route: 'ORD-DEN',
    gowildAvailable: true,
    gowildFare: '$18',
    regularFare: '$146',
  });

  assert.equal(deal.category, 'great');
  assert.equal(deal.priority, 3);
});

test('blackout dates suppress good fares', () => {
  assert.equal(isBlackoutDate('2026-07-04'), true);

  const deal = scoreDeal({
    date: '2026-07-04',
    route: 'ORD-DEN',
    gowildAvailable: true,
    gowildFare: '$18',
    regularFare: '$146',
  });

  assert.equal(deal.category, 'bad');
});

test('sorts best deals first', () => {
  const sorted = sortDeals([
    scoreDeal({ date: '2026-05-20', gowildAvailable: true, gowildFare: '$55', regularFare: '$140' }),
    scoreDeal({ date: '2026-05-20', gowildAvailable: true, gowildFare: '$18', regularFare: '$146' }),
  ]);

  assert.equal(sorted[0].category, 'great');
});
