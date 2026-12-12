import { evaluateSense } from '../dictionary.mjs';

// 公開区画の原文を確認した語義だけに適用。区画のSHAで読み・語義・出典をまとめて固定する。
// 判断の内訳と保留継続分は docs/pending-review.md を参照。
const sourceId = 'jawiktionary-20261001-wiktextract-20261002';
const reviews = [
  {
    word: '固有名詞',
    line: 580,
    senses: ['1'],
    label: 'common-noun',
    sha256: 'd3882c5e9da6f9af011ed2b54099b07c8bf9bda4dde27802e2233a3a93739d98',
  },
  {
    word: '道政',
    line: 36554,
    senses: ['1'],
    label: 'common-noun',
    sha256: '89e2cc75be58d9472ae9be9c0534beed9b757481b9430f898dfd3ff3ce38293f',
  },
  {
    word: '国家主席',
    line: 599326,
    senses: ['1'],
    label: 'common-noun',
    sha256: 'ffb0f7619b7b64278fbbaae0ae0e940d6f8ff5dd8b30810b6261c65a84e5f7fb',
  },
  {
    word: '空海',
    line: 36735,
    senses: ['1', '2'],
    label: 'person',
    sha256: '3ef9b03ed0d0b409b3c245bd8dacf364389c2449c907b37f437008c1da832886',
  },
  {
    word: 'かわぐち',
    line: 202683,
    senses: ['1'],
    label: 'person',
    sha256: '19fae2fee85b3b2fd62f222b3a57c92c1827d7e954ecaa1f3dd7b27299d69d1c',
  },
  {
    word: 'ナチ',
    line: 70263,
    senses: ['1'],
    label: 'abbreviation',
    sha256: '8f623f805826aed48aba5182c2d90ee66261de1df2d4066422a5a9e311e76797',
  },
  {
    word: 'ビザンチン',
    line: 572852,
    senses: ['1'],
    label: 'abbreviation',
    sha256: 'bd0d5cf824a44954eec4576605e26caad6e4cd2d847a6f85350031e5eeacf22d',
  },
  {
    word: '薄雲',
    line: 150986,
    senses: ['3'],
    label: 'proper-name',
    sha256: '4900f879927b74a37ff7df14f040c399b901a4c6405522b957613cdcc4310e00',
  },
  {
    word: '天皇',
    line: 7025,
    senses: ['5', '6'],
    label: 'proper-name',
    sha256: 'ca82e0ae567389caff1eb4dccb3de1888ac74c6d488f9c081126d83215be3c29',
  },
  {
    word: 'ケンタウルス座',
    line: 152199,
    senses: ['1'],
    label: 'proper-name',
    sha256: '53029d29783f8fb38b037763c76bda39bcf0866bf58939c4bb1af3b2977924d5',
  },
  {
    word: '清朝',
    line: 559957,
    senses: ['1'],
    label: 'proper-name',
    sha256: '53029d29783f8fb38b037763c76bda39bcf0866bf58939c4bb1af3b2977924d5',
  },
  {
    word: '玄圃',
    line: 650904,
    senses: ['1'],
    label: 'proper-name',
    sha256: 'd3882c5e9da6f9af011ed2b54099b07c8bf9bda4dde27802e2233a3a93739d98',
  },
  {
    word: '八索',
    line: 530118,
    senses: ['2'],
    label: 'proper-name',
    sha256: 'bbdb8af204989853e3d9e0879550fc0e24bcec00171da074b85ad3a7a7377f65',
  },
  {
    word: '飛鳥時代',
    line: 200622,
    senses: ['1'],
    label: 'proper-name',
    sha256: 'a51aa8416d92a7e3ae46748b626fc9653a18eddcebfc39491f8d6a09f1e27e66',
  },
  {
    word: '窮子',
    line: 651830,
    senses: ['2'],
    label: 'proper-name',
    sha256: 'dcb756b8efd4994f1839604b5b6de0b8ad6e534f2d41933d4e5bd7f862e57d26',
  },
  {
    word: '日中戦争',
    line: 537991,
    senses: ['1'],
    label: 'proper-name',
    sha256: '911e597b63bf166700e4e48fd5f53aa3d3a5ba56a5f036721de2c20362a83f55',
  },
];

/**
 * 検証済み区画の検索結果に対戦用の分類を適用する。読み・語義・元データは変えない。
 * @param {object} candidate createDictionaryの語義候補。
 * @param {string} hash 取得した区画全体の実測SHA-256。
 * @returns {object} 再判定した候補。未確認・版違いなら入力のまま。
 */
export function reviewClassification(candidate, hash) {
  if (!candidate.labels.includes('classification-conflict')) return candidate;
  const rule = reviews.find(
    (r) =>
      hash === r.sha256 &&
      candidate.entryId === sourceId + ':' + r.line &&
      candidate.spellings[0] === r.word &&
      r.senses.includes(candidate.senseId),
  );
  if (!rule) return candidate;
  const labels = candidate.labels.filter((label) => label !== 'classification-conflict');
  if (rule.label !== 'common-noun' && !labels.includes(rule.label)) labels.push(rule.label);
  const reviewed = {
    ...candidate,
    labels,
    classificationEvidence: [
      ...(candidate.classificationEvidence ?? []),
      {
        scope: 'sense',
        field: 'reviewed-classification',
        label: rule.label,
        previousLabels: candidate.labels,
        shardSha256: hash,
      },
    ],
  };
  return { ...reviewed, ...evaluateSense(reviewed) };
}
