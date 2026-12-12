// 検証した公開区画から、対戦に影響する保留候補を列挙する。辞書は変更しない。
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { verifyDictionaryArtifacts } from '../build-web.mjs';
import { bucketForReading } from '../reading-bucket.mjs';
import { createDictionary } from '../dictionary.mjs';
import { reviewClassification } from '../web/reviewed-classifications.mjs';
import { inspectDraft, KANA } from '../web/battle-rules.mjs';

const site = process.argv[2];
if (!site) throw Error('Usage: node scripts/audit-pending.mjs EXTRACTED_SITE');
const release = JSON.parse(
  await readFile(new URL('../publish/site-manifest.json', import.meta.url)),
);
const { version, artifacts } = release;
await verifyDictionaryArtifacts(site, version, artifacts);

const counts = { sameSpelling: 0, otherSpelling: 0, noEligible: 0 };
const readings = new Set(),
  priority = new Map(),
  classifications = [];
for (let i = 0; i < 256; i++) {
  const bucket = i.toString(16).padStart(2, '0');
  const path = 'data/' + version + '/' + bucket + '.json';
  const { dataset, review } = JSON.parse(await readFile(join(site, path)));
  const dictionary = createDictionary(dataset);
  const lookup = (reading) =>
    dictionary.lookup(reading).candidates.map((c) => reviewClassification(c, artifacts[path]));
  for (const { reading, spelling, sourceUrl } of review) {
    readings.add(reading);
    const eligible = lookup(reading).filter((c) => c.eligible);
    if (eligible.some((c) => c.spellings.includes(spelling))) counts.sameSpelling++;
    else if (eligible.length) counts.otherSpelling++;
    else {
      counts.noEligible++;
      // 先頭が指定されたと仮定し、未消費の盤面で次へつながるものを優先する。
      if (!reading.endsWith('ん') && inspectDraft(reading, { start: reading[0], pool: KANA }).ok) {
        if (!priority.has(reading)) priority.set(reading, []);
        priority.get(reading).push({ spelling, sourceUrl });
      }
    }
  }
  for (const entry of dataset.entries)
    for (const sense of entry.senses) {
      if (!sense.labels.includes('classification-conflict')) continue;
      for (const reading of sense.readings ?? entry.readings) {
        if ((await bucketForReading(reading)) !== bucket) continue;
        const candidate = lookup(reading).find(
          (c) => c.entryId === entry.id && c.senseId === sense.id,
        );
        if (!candidate) throw Error('missing sense: ' + entry.id);
        const key = entry.id + '#' + sense.id;
        const decision = candidate.eligible
          ? 'eligible'
          : candidate.labels.includes('classification-conflict')
            ? 'pending'
            : 'ineligible';
        classifications.push({ key, spelling: entry.spellings[0], reading, decision });
      }
    }
}
const sorted = [...priority].sort(([a], [b]) => a.length - b.length || a.localeCompare(b, 'ja'));
console.log(
  JSON.stringify(
    {
      version,
      readingCount: readings.size,
      counts,
      priorityCount: priority.size,
      classifications,
      priority: Object.fromEntries(sorted),
    },
    null,
    2,
  ),
);
