import test from 'node:test';
import assert from 'node:assert/strict';
import { findNearbyPrice } from '../src/frontier.js';

test('ignores zero-dollar page text when extracting regular fares', () => {
  const text = 'Standard bundle $0 seat choice regular fare $156 GoWild $110';

  assert.equal(findNearbyPrice(text, /standard/i, { min: 10, max: 1000 }), '$156');
});
