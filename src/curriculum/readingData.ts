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

interface RawOption {
  label: string;
  spoken: string;
  color?: string;
  badgeEmoji?: string;
}

function makeOptions(
  target: string | RawOption,
  targetSpoken: string,
  distractors: RawOption[],
  seed: number,
): TileOption[] {
  const targetObj: RawOption =
    typeof target === 'string' ? { label: target, spoken: targetSpoken } : target;

  const raw: Array<RawOption & { isCorrect: boolean }> = [
    { ...targetObj, isCorrect: true },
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
    color: item.color ?? TILE_COLORS[(seed + idx * 2) % TILE_COLORS.length],
    badgeEmoji: item.badgeEmoji,
  }));
}

export const READING_WORLDS: ReadingWorld[] = [
  {
    id: 'huruf',
    mode: 'obby',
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
    mode: 'obby',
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
    mode: 'obby',
    title: 'Pulau Rakit Kata',
    shortTitle: 'Rakit Kata',
    emoji: '🧱',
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
  {
    id: 'roket',
    mode: 'rocket',
    title: 'Roket Angka',
    shortTitle: 'Roket',
    emoji: '🚀',
    accentColor: '#F97316',
    skyTop: '#0F172A',
    skyBottom: '#1E1B4B',
    introSpeech: 'Wuuush! Roket meluncur ke luar angkasa! Ayo hitung dan terbang ke planet angka yang benar!',
    victorySpeech: 'Hore! Astronot hebat! Roketmu berhasil menaklukkan semua angka di luar angkasa!',
    steps: [
      {
        id: 'r-1',
        emoji: '⭐',
        word: 'SATU',
        targetLabel: '1',
        promptSpeech: 'Ada satu bintang! Ayo arahkan roket ke angka... satu!',
        successSpeech: 'Wuuush! Hebat! Itu angka satu!',
        retryPromptSpeech: 'Ayo cari planet angka satu!',
        options: makeOptions(
          { label: '1', spoken: 'angka satu', color: '#FF595E' },
          'angka satu',
          [{ label: '2', spoken: 'angka dua', color: '#1982C4' }],
          1,
        ),
      },
      {
        id: 'r-2',
        emoji: '🍎🍎',
        word: 'DUA',
        targetLabel: '2',
        promptSpeech: 'Hitung apelnya! Satu, dua! Terbang ke angka... dua!',
        successSpeech: 'Keren! Itu angka dua!',
        retryPromptSpeech: 'Ayo cari planet angka dua!',
        options: makeOptions(
          { label: '2', spoken: 'angka dua', color: '#FFCA3A' },
          'angka dua',
          [{ label: '3', spoken: 'angka tiga', color: '#9B5DE5' }],
          2,
        ),
      },
      {
        id: 'r-3',
        emoji: '🎈🎈🎈',
        word: 'TIGA',
        targetLabel: '3',
        promptSpeech: 'Ayo hitung balonnya! Satu, dua, tiga! Terbang ke angka... tiga!',
        successSpeech: 'Pintar sekali! Itu angka tiga!',
        retryPromptSpeech: 'Ayo cari planet angka tiga!',
        options: makeOptions(
          { label: '3', spoken: 'angka tiga', color: '#8AC926' },
          'angka tiga',
          [
            { label: '1', spoken: 'angka satu', color: '#FF595E' },
            { label: '4', spoken: 'angka empat', color: '#1982C4' },
          ],
          3,
        ),
      },
      {
        id: 'r-4',
        emoji: '🐟🐟🐟🐟',
        word: 'EMPAT',
        targetLabel: '4',
        promptSpeech: 'Ada empat ikan lucu! Satu, dua, tiga, empat! Terbang ke angka... empat!',
        successSpeech: 'Yeay! Itu angka empat!',
        retryPromptSpeech: 'Ayo cari planet angka empat!',
        options: makeOptions(
          { label: '4', spoken: 'angka empat', color: '#1982C4' },
          'angka empat',
          [
            { label: '2', spoken: 'angka dua', color: '#FF924C' },
            { label: '5', spoken: 'angka lima', color: '#9B5DE5' },
          ],
          4,
        ),
      },
      {
        id: 'r-5',
        emoji: '🦋🦋🦋🦋🦋',
        word: 'LIMA',
        targetLabel: '5',
        promptSpeech: 'Hitung kupu-kupunya! Satu, dua, tiga, empat, lima! Cari angka... lima!',
        successSpeech: 'Mantap! Itu angka lima!',
        retryPromptSpeech: 'Ayo cari planet angka lima!',
        options: makeOptions(
          { label: '5', spoken: 'angka lima', color: '#9B5DE5' },
          'angka lima',
          [
            { label: '3', spoken: 'angka tiga', color: '#8AC926' },
            { label: '6', spoken: 'angka enam', color: '#FF595E' },
          ],
          5,
        ),
      },
      {
        id: 'r-6',
        emoji: '🍓🍓🍓🍓🍓🍓',
        word: 'ENAM',
        targetLabel: '6',
        promptSpeech: 'Terakhir! Ada enam stroberi! Ayo terbang ke planet angka... enam!',
        successSpeech: 'Luar biasa! Itu angka enam! Roket juara!',
        retryPromptSpeech: 'Ayo cari planet angka enam!',
        options: makeOptions(
          { label: '6', spoken: 'angka enam', color: '#FF595E' },
          'angka enam',
          [
            { label: '4', spoken: 'angka empat', color: '#1982C4' },
            { label: '5', spoken: 'angka lima', color: '#FFCA3A' },
          ],
          6,
        ),
      },
    ],
  },
  {
    id: 'pesawat',
    mode: 'plane',
    title: 'Pesawat Awan',
    shortTitle: 'Pesawat',
    emoji: '✈️',
    accentColor: '#0EA5E9',
    skyTop: '#38BDF8',
    skyBottom: '#E0F2FE',
    introSpeech: 'Ngeeeng! Ayo terbang naik pesawat! Lewati gerbang warna dan bentuk yang benar di langit!',
    victorySpeech: 'Wah hebat sekali, Pilot Cilik! Kamu mengenal semua warna dan bentuk di langit!',
    steps: [
      {
        id: 'p-merah',
        emoji: '🔴',
        word: 'MERAH',
        targetLabel: 'MERAH',
        promptSpeech: 'Ayo arahkan pesawat ke gerbang warna... merah!',
        successSpeech: 'Ngeeeng! Hebat! Itu warna merah!',
        retryPromptSpeech: 'Ayo terbang ke gerbang warna merah!',
        options: makeOptions(
          { label: 'MERAH', spoken: 'warna merah', color: '#EF4444', badgeEmoji: '🔴' },
          'warna merah',
          [{ label: 'BIRU', spoken: 'warna biru', color: '#3B82F6', badgeEmoji: '🔵' }],
          1,
        ),
      },
      {
        id: 'p-biru',
        emoji: '🔵',
        word: 'BIRU',
        targetLabel: 'BIRU',
        promptSpeech: 'Sekarang terbang melewati gerbang warna... biru!',
        successSpeech: 'Pintar! Itu warna biru seperti langit!',
        retryPromptSpeech: 'Ayo terbang ke gerbang warna biru!',
        options: makeOptions(
          { label: 'BIRU', spoken: 'warna biru', color: '#3B82F6', badgeEmoji: '🔵' },
          'warna biru',
          [{ label: 'KUNING', spoken: 'warna kuning', color: '#FACC15', badgeEmoji: '🟡' }],
          2,
        ),
      },
      {
        id: 'p-kuning',
        emoji: '🟡',
        word: 'KUNING',
        targetLabel: 'KUNING',
        promptSpeech: 'Mana ya gerbang warna... kuning? Seperti matahari!',
        successSpeech: 'Keren! Itu warna kuning!',
        retryPromptSpeech: 'Ayo terbang ke gerbang warna kuning!',
        options: makeOptions(
          { label: 'KUNING', spoken: 'warna kuning', color: '#FACC15', badgeEmoji: '🟡' },
          'warna kuning',
          [
            { label: 'HIJAU', spoken: 'warna hijau', color: '#22C55E', badgeEmoji: '🟢' },
            { label: 'MERAH', spoken: 'warna merah', color: '#EF4444', badgeEmoji: '🔴' },
          ],
          3,
        ),
      },
      {
        id: 'p-hijau',
        emoji: '🟢',
        word: 'HIJAU',
        targetLabel: 'HIJAU',
        promptSpeech: 'Ayo belok ke gerbang warna... hijau! Seperti daun!',
        successSpeech: 'Yeay! Itu warna hijau!',
        retryPromptSpeech: 'Ayo terbang ke gerbang warna hijau!',
        options: makeOptions(
          { label: 'HIJAU', spoken: 'warna hijau', color: '#22C55E', badgeEmoji: '🟢' },
          'warna hijau',
          [
            { label: 'BIRU', spoken: 'warna biru', color: '#3B82F6', badgeEmoji: '🔵' },
            { label: 'KUNING', spoken: 'warna kuning', color: '#FACC15', badgeEmoji: '🟡' },
          ],
          4,
        ),
      },
      {
        id: 'p-bintang',
        emoji: '⭐',
        word: 'BINTANG',
        targetLabel: 'BINTANG',
        promptSpeech: 'Sekarang cari gerbang bentuk... bintang!',
        successSpeech: 'Mantap! Itu bentuk bintang!',
        retryPromptSpeech: 'Ayo terbang ke bentuk bintang!',
        options: makeOptions(
          { label: 'BINTANG', spoken: 'bentuk bintang', color: '#F59E0B', badgeEmoji: '⭐' },
          'bentuk bintang',
          [
            { label: 'BULAT', spoken: 'bentuk bulat', color: '#EC4899', badgeEmoji: '⚪' },
            { label: 'KOTAK', spoken: 'bentuk kotak', color: '#8B5CF6', badgeEmoji: '🟪' },
          ],
          5,
        ),
      },
      {
        id: 'p-segitiga',
        emoji: '🔺',
        word: 'SEGITIGA',
        targetLabel: 'SEGITIGA',
        promptSpeech: 'Terakhir, Pilot Cilik! Terbang ke gerbang bentuk... segitiga!',
        successSpeech: 'Luar biasa! Itu bentuk segitiga! Kamu pilot juara!',
        retryPromptSpeech: 'Ayo terbang ke bentuk segitiga!',
        options: makeOptions(
          { label: 'SEGITIGA', spoken: 'bentuk segitiga', color: '#EF4444', badgeEmoji: '🔺' },
          'bentuk segitiga',
          [
            { label: 'BULAT', spoken: 'bentuk bulat', color: '#06B6D4', badgeEmoji: '⚪' },
            { label: 'KOTAK', spoken: 'bentuk kotak', color: '#22C55E', badgeEmoji: '🟩' },
          ],
          6,
        ),
      },
    ],
  },
];

export function getWorldById(id: WorldId): ReadingWorld {
  return READING_WORLDS.find((w) => w.id === id) ?? READING_WORLDS[0];
}
