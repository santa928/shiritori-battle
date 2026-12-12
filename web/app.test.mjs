import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSearchController, safeSourceUrl, reasonText } from './app.mjs';
test('IME submit is ignored; valid submit updates state', async () => {
  let calls = 0;
  const states = [];
  const c = createSearchController(
    {
      search: async (input) => {
        calls++;
        return { reading: input, status: 'eligible', candidates: [], review: [] };
      },
    },
    (s) => states.push(s),
  );
  await c.submit('かな', { isComposing: true });
  assert.equal(calls, 0);
  await c.submit('かな');
  assert.equal(calls, 1);
  assert.equal(states.at(-1).result.reading, 'かな');
  assert.equal(states.at(-1).phase, 'result');
});
test('stale responses and destroyed controller cannot update state', async () => {
  const resolves = [];
  const states = [];
  const c = createSearchController(
    {
      search: (input) => new Promise((resolve) => resolves.push(() => resolve({ reading: input }))),
    },
    (s) => states.push(s),
  );
  const old = c.submit('ふるい');
  const current = c.submit('あたらしい');
  resolves[1]();
  await current;
  resolves[0]();
  await old;
  assert.equal(states.at(-1).result.reading, 'あたらしい');
  const pending = c.submit('さいご');
  c.destroy();
  const length = states.length;
  resolves[2]();
  await pending;
  assert.equal(states.length, length);
});
test('error is distinct and retry succeeds', async () => {
  let attempt = 0;
  let state;
  const c = createSearchController(
    {
      search: async () => {
        if (!attempt++) throw Error('offline');
        return { status: 'unconfirmed' };
      },
    },
    (s) => (state = s),
  );
  await c.submit('かな');
  assert.equal(state.phase, 'error');
  await c.submit('かな');
  assert.equal(state.result.status, 'unconfirmed');
});
test('only web source links and safe reason copy are accepted', () => {
  assert.equal(safeSourceUrl('javascript:alert(1)'), null);
  assert.equal(safeSourceUrl('data:text/html,hi'), null);
  assert.equal(
    safeSourceUrl('https://ja.wiktionary.org/wiki/蛙'),
    'https://ja.wiktionary.org/wiki/%E8%9B%99',
  );
  assert.equal(reasonText('unknown'), '要確認');
  assert.match(reasonText('part-of-speech'), /品詞/);
});

test('review notice distinguishes matching accepted aliases from unrelated homophones', async () => {
  const { parseHTML } = await import('linkedom');
  const { mountDictionaryApp } = await import('./app.mjs');
  const { document } = parseHTML(
    '<html><body><form><input><button type="submit"></button></form><div id="results"></div><p id="feedback"></p></body></html>',
  );
  const client = {
    search: async (reading) => ({
      reading,
      status: 'eligible',
      version: 'test',
      candidates: [
        {
          spellings: ['かな', '仮名'],
          labels: [],
          pos: ['noun'],
          eligible: true,
          definitions: [],
          sourceUrl: 'https://example.invalid/kana',
        },
      ],
      review: ['仮名', '別項'].map((spelling) => ({
        spelling,
        reason: 'ambiguous-reading',
        sourceUrl: 'https://example.invalid/' + spelling,
      })),
    }),
  };
  const app = mountDictionaryApp(document.body, { client });
  document.querySelector('input').value = 'かな';
  document
    .querySelector('form')
    .dispatchEvent(new document.defaultView.Event('submit', { cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 0));
  const rows = document.querySelectorAll('.review-notice p');
  assert.match(rows[0].textContent, /仮名.*採用可/);
  assert.match(rows[1].textContent, /別項.*未確定/);
  assert.doesNotMatch(rows[1].textContent, /採用可/);
  assert.equal(document.querySelectorAll('.review-notice a').length, 2);
  app.destroy();
});
