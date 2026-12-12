import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reviewClassification } from './reviewed-classifications.mjs';
import { sense } from '../web-fixtures.mjs';

const hash = 'd3882c5e9da6f9af011ed2b54099b07c8bf9bda4dde27802e2233a3a93739d98';
const candidate = {
  ...sense('1', { labels: ['classification-conflict'] }),
  entryId: 'jawiktionary-20261001-wiktextract-20261002:580',
  senseId: '1',
  spellings: ['固有名詞'],
  eligible: false,
  reasons: ['excluded-label'],
};

test('review applies to a single pinned sense and preserves the original candidate', () => {
  const reviewed = reviewClassification(candidate, hash);
  assert.equal(reviewed.eligible, true);
  assert.deepEqual(reviewed.reasons, []);
  assert.deepEqual(reviewed.classificationEvidence.at(-1).previousLabels, [
    'classification-conflict',
  ]);
  assert.deepEqual(candidate.labels, ['classification-conflict']);
  assert.equal(candidate.eligible, false);
  assert.equal(reviewClassification(candidate, '0'.repeat(64)), candidate);
  for (const change of [{ senseId: '2' }, { entryId: 'other:580' }, { spellings: ['別語'] }]) {
    const other = { ...candidate, ...change };
    assert.equal(reviewClassification(other, hash), other);
  }
});

test('resolving classification never waives the other exclusions', () => {
  for (const change of [
    { labels: [...candidate.labels, 'person'] },
    { pos: ['verb'] },
    { definitions: [] },
  ])
    assert.equal(reviewClassification({ ...candidate, ...change }, hash).eligible, false);
  const name = reviewClassification(
    {
      ...candidate,
      spellings: ['玄圃'],
      entryId: 'jawiktionary-20261001-wiktextract-20261002:650904',
    },
    hash,
  );
  assert.deepEqual(name.labels, ['proper-name']);
  assert.equal(name.eligible, false);
});
