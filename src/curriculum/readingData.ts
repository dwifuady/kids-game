import type { LetterCase, ReadingWorld, TileOption, WorldId } from '../types';

const TILE_COLORS = [
  '#FF595E', // bright coral red
  '#FFCA3A', // sunny yellow
  '#1982C4', // bright sky blue
  '#8AC926', // fresh lime green
  '#9B5DE5', // playful purple
  '#FF924C', // tangerine orange
];

export function formatLabel(text: string, letterCase: LetterCase): string {
  return letterCase === 'lower' ? text.toLowerCase() : text.toUpperCase();
}

function makeOptions(
  target: string,
  targetSpoken: string,
  distractors: Array<{ label: string; spoken: string }>,
  seed: number,
): TileOption[] {
  const raw: Array<{ label: string; spoken: string; isCorrect: boolean }> = [
    { label: target, spoken: targetSpoken, isCorrect: true },
    ...distractors.map((d) => ({ ...d, isCorrect: false })),
  ];

  // Deterministic friendly shuffle so positions vary across stages
  const n = raw.length;
  const shift = seed % n;
  const ordered = raw.map((_, idx) => raw[(idx + shift) % n]);

  return ordered.map((item, idx) => ({
    id: `${seed}-${idx}-${item.label}`,
    label: item.label,
    spoken: item.spoken,
    isCorrect: item.isCorrect,
    color: TILE_COLORS[(seed + idx * 2) % TILE_COLORS.length],
  }));
}

export const READING_WORLDS: ReadingWorld[] = [
  {
    id: 'huruf',
    title: 'Pulau Huruf',
    shortTitle: 'Huruf',
    emoji: '🔤',
    accentColor: '#FF6B6B',
    skyTop: '#56CCF2',
    skyBottom: '#D6F5FF',
    introSpeech: 'Selamat datang di Pulau Huruf! Ayo lompat ke balok huruf yang benar!',
    victorySpeech: 'Hore! Kamu hebat sekali di Pulau Huruf! Ayo ambil pialamu!',
    steps: [
      {
        id: 'h-a',
        emoji: '🍎',
        word: 'APEL',
        targetLabel: 'A',
        promptSpeech: 'Ayo cari huruf... A! A seperti Apel!',
        successSpeech: 'Hebat! Itu huruf A! Apel!',
        retryPromptSpeech: 'Ayo cari huruf A!',
        options: makeOptions('A', 'A', [{ label: 'O', spoken: 'O' }], 1),
        rewardModel: 'apple',
      },
      {
        id: 'h-i',
        emoji: '🐟',
        word: 'IKAN',
        targetLabel: 'I',
        promptSpeech: 'Sekarang cari huruf... I! I seperti Ikan!',
        successSpeech: 'Pintar! Itu huruf I! Ikan!',
        retryPromptSpeech: 'Ayo cari huruf I!',
        options: makeOptions('I', 'I', [{ label: 'U', spoken: 'U' }], 2),
        rewardModel: 'fish',
      },
      {
        id: 'h-u',
        emoji: '🐛',
        word: 'ULAT',
        targetLabel: 'U',
        promptSpeech: 'Ayo lompat ke huruf... U! U seperti Ulat!',
        successSpeech: 'Keren! Itu huruf U! Ulat!',
        retryPromptSpeech: 'Ayo cari huruf U!',
        options: makeOptions(
          'U',
          'U',
          [
            { label: 'A', spoken: 'A' },
            { label: 'E', spoken: 'E' },
          ],
          3,
        ),
        rewardModel: 'star',
      },
      {
        id: 'h-e',
        emoji: '🦅',
        word: 'ELANG',
        targetLabel: 'E',
        promptSpeech: 'Mana ya huruf... E? E seperti Elang!',
        successSpeech: 'Yeay! Itu huruf E! Elang!',
        retryPromptSpeech: 'Ayo cari huruf E!',
        options: makeOptions(
          'E',
          'E',
          [
            { label: 'O', spoken: 'O' },
            { label: 'I', spoken: 'I' },
          ],
          4,
        ),
        rewardModel: 'star',
      },
      {
        id: 'h-o',
        emoji: '🍊',
        word: 'ORANYE',
        targetLabel: 'O',
        promptSpeech: 'Ayo cari huruf bulat... O! O seperti Oranye!',
        successSpeech: 'Mantap! Itu huruf O!',
        retryPromptSpeech: 'Ayo cari huruf O!',
        options: makeOptions(
          'O',
          'O',
          [
            { label: 'A', spoken: 'A' },
            { label: 'U', spoken: 'U' },
          ],
          5,
        ),
        rewardModel: 'ball',
      },
      {
        id: 'h-b',
        emoji: '⚽',
        word: 'BOLA',
        targetLabel: 'B',
        promptSpeech: 'Satu lagi! Ayo cari huruf... B! B seperti Bola!',
        successSpeech: 'Luar biasa! Itu huruf B! Bola!',
        retryPromptSpeech: 'Ayo cari huruf B!',
        options: makeOptions(
          'B',
          'B',
          [
            { label: 'M', spoken: 'M' },
            { label: 'S', spoken: 'S' },
          ],
          6,
        ),
        rewardModel: 'ball',
      },
    ],
  },
  {
    id: 'sukukata',
    title: 'Pulau Suku Kata',
    shortTitle: 'Suku Kata',
    emoji: '🧩',
    accentColor: '#4ECDC4',
    skyTop: '#4FACFE',
    skyBottom: '#E0F9FF',
    introSpeech: 'Selamat datang di Pulau Suku Kata! Ayo kita baca suku kata bersama!',
    victorySpeech: 'Wah hebat! Kamu jago baca suku kata! Ayo ambil pialamu!',
    steps: [
      {
        id: 'sk-ba',
        emoji: '🎈',
        word: 'BALON',
        targetLabel: 'BA',
        promptSpeech: 'Ayo cari balok... BA! B, A... BA! Seperti Balon!',
        successSpeech: 'Hebat! BA! Balon!',
        retryPromptSpeech: 'Ayo cari balok BA!',
        options: makeOptions('BA', 'BA', [{ label: 'BI', spoken: 'BI' }], 1),
        rewardModel: 'ball',
      },
      {
        id: 'sk-bi',
        emoji: '⭐',
        word: 'BINTANG',
        targetLabel: 'BI',
        promptSpeech: 'Sekarang lompat ke... BI! B, I... BI! Seperti Bintang!',
        successSpeech: 'Pintar! BI! Bintang!',
        retryPromptSpeech: 'Ayo cari balok BI!',
        options: makeOptions('BI', 'BI', [{ label: 'BU', spoken: 'BU' }], 2),
        rewardModel: 'star',
      },
      {
        id: 'sk-bu',
        emoji: '📖',
        word: 'BUKU',
        targetLabel: 'BU',
        promptSpeech: 'Mana ya balok... BU? B, U... BU! Seperti Buku!',
        successSpeech: 'Bagus sekali! BU! Buku!',
        retryPromptSpeech: 'Ayo cari balok BU!',
        options: makeOptions(
          'BU',
          'BU',
          [
            { label: 'BA', spoken: 'BA' },
            { label: 'BO', spoken: 'BO' },
          ],
          3,
        ),
        rewardModel: 'book',
      },
      {
        id: 'sk-ma',
        emoji: '👀',
        word: 'MATA',
        targetLabel: 'MA',
        promptSpeech: 'Ayo cari balok... MA! M, A... MA! Seperti Mata!',
        successSpeech: 'Keren! MA! Mata!',
        retryPromptSpeech: 'Ayo cari balok MA!',
        options: makeOptions(
          'MA',
          'MA',
          [
            { label: 'MI', spoken: 'MI' },
            { label: 'MU', spoken: 'MU' },
          ],
          4,
        ),
        rewardModel: 'star',
      },
      {
        id: 'sk-sa',
        emoji: '🐄',
        word: 'SAPI',
        targetLabel: 'SA',
        promptSpeech: 'Ayo lompat ke... SA! S, A... SA! Seperti Sapi!',
        successSpeech: 'Yeay! SA! Sapi!',
        retryPromptSpeech: 'Ayo cari balok SA!',
        options: makeOptions(
          'SA',
          'SA',
          [
            { label: 'SI', spoken: 'SI' },
            { label: 'SU', spoken: 'SU' },
          ],
          5,
        ),
        rewardModel: 'cow',
      },
      {
        id: 'sk-ku',
        emoji: '🦆',
        word: 'KWEK',
        targetLabel: 'KU',
        promptSpeech: 'Terakhir! Ayo cari balok... KU! K, U... KU!',
        successSpeech: 'Juara! Itu balok KU!',
        retryPromptSpeech: 'Ayo cari balok KU!',
        options: makeOptions(
          'KU',
          'KU',
          [
            { label: 'KA', spoken: 'KA' },
            { label: 'KI', spoken: 'KI' },
          ],
          6,
        ),
        rewardModel: 'duck',
      },
    ],
  },
  {
    id: 'kata',
    title: 'Pulau Rakit Kata',
    shortTitle: 'Rakit Kata',
    emoji: '🚀',
    accentColor: '#9B5DE5',
    skyTop: '#6A82FB',
    skyBottom: '#FCEABB',
    introSpeech: 'Selamat datang di Pulau Rakit Kata! Ayo rakit suku kata menjadi kata!',
    victorySpeech: 'Luar biasa! Kamu sudah bisa merakit kata! Kamu juara membaca!',
    steps: [
      {
        id: 'k-bola-1',
        emoji: '⚽',
        word: 'BOLA',
        targetLabel: 'BO',
        wordParts: ['BO', 'LA'],
        activePartIndex: 0,
        promptSpeech: 'Ayo buat kata BOLA! Pertama, cari balok... BO!',
        successSpeech: 'Bagus! BO!',
        retryPromptSpeech: 'Ayo cari balok BO untuk BOLA!',
        options: makeOptions('BO', 'BO', [{ label: 'BI', spoken: 'BI' }], 1),
      },
      {
        id: 'k-bola-2',
        emoji: '⚽',
        word: 'BOLA',
        targetLabel: 'LA',
        wordParts: ['BO', 'LA'],
        activePartIndex: 1,
        promptSpeech: 'Sekarang lanjutkan BOLA! Cari balok... LA!',
        successSpeech: 'Yeay! BO... LA... BOLA!',
        retryPromptSpeech: 'Ayo cari balok LA untuk BOLA!',
        options: makeOptions('LA', 'LA', [{ label: 'LU', spoken: 'LU' }], 2),
        rewardModel: 'ball',
      },
      {
        id: 'k-buku-1',
        emoji: '📖',
        word: 'BUKU',
        targetLabel: 'BU',
        wordParts: ['BU', 'KU'],
        activePartIndex: 0,
        promptSpeech: 'Ayo buat kata BUKU! Pertama, cari balok... BU!',
        successSpeech: 'Pintar! BU!',
        retryPromptSpeech: 'Ayo cari balok BU untuk BUKU!',
        options: makeOptions(
          'BU',
          'BU',
          [
            { label: 'BA', spoken: 'BA' },
            { label: 'BI', spoken: 'BI' },
          ],
          3,
        ),
      },
      {
        id: 'k-buku-2',
        emoji: '📖',
        word: 'BUKU',
        targetLabel: 'KU',
        wordParts: ['BU', 'KU'],
        activePartIndex: 1,
        promptSpeech: 'Sekarang lanjutkan BUKU! Cari balok... KU!',
        successSpeech: 'Hebat! BU... KU... BUKU!',
        retryPromptSpeech: 'Ayo cari balok KU untuk BUKU!',
        options: makeOptions(
          'KU',
          'KU',
          [
            { label: 'KA', spoken: 'KA' },
            { label: 'KI', spoken: 'KI' },
          ],
          4,
        ),
        rewardModel: 'book',
      },
      {
        id: 'k-sapi-1',
        emoji: '🐄',
        word: 'SAPI',
        targetLabel: 'SA',
        wordParts: ['SA', 'PI'],
        activePartIndex: 0,
        promptSpeech: 'Ayo buat kata SAPI! Pertama, cari balok... SA!',
        successSpeech: 'Keren! SA!',
        retryPromptSpeech: 'Ayo cari balok SA untuk SAPI!',
        options: makeOptions(
          'SA',
          'SA',
          [
            { label: 'SU', spoken: 'SU' },
            { label: 'SO', spoken: 'SO' },
          ],
          5,
        ),
      },
      {
        id: 'k-sapi-2',
        emoji: '🐄',
        word: 'SAPI',
        targetLabel: 'PI',
        wordParts: ['SA', 'PI'],
        activePartIndex: 1,
        promptSpeech: 'Sekarang lanjutkan SAPI! Cari balok... PI!',
        successSpeech: 'Mantap! SA... PI... SAPI! Moo!',
        retryPromptSpeech: 'Ayo cari balok PI untuk SAPI!',
        options: makeOptions(
          'PI',
          'PI',
          [
            { label: 'PA', spoken: 'PA' },
            { label: 'PU', spoken: 'PU' },
          ],
          6,
        ),
        rewardModel: 'cow',
      },
    ],
  },
];

export function getWorldById(id: WorldId): ReadingWorld {
  return READING_WORLDS.find((w) => w.id === id) ?? READING_WORLDS[0];
}
