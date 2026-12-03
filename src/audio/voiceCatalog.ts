import { READING_WORLDS } from '../curriculum/readingData.ts';

export interface VoiceClipSpec {
  id: string;
  text: string;
}

const LETTER_PRONUNCIATION: Record<string, string> = {
  A: 'a',
  I: 'i',
  U: 'u',
  E: 'e',
  O: 'o',
  B: 'be',
  M: 'em',
  S: 'es',
  K: 'ka',
  P: 'pe',
  L: 'el',
};

const DIGIT_PRONUNCIATION: Record<string, string> = {
  '1': 'satu',
  '2': 'dua',
  '3': 'tiga',
  '4': 'empat',
  '5': 'lima',
  '6': 'enam',
  '7': 'tujuh',
  '8': 'delapan',
  '9': 'sembilan',
  '10': 'sepuluh',
};

/**
 * Converts ALL-CAPS tokens (e.g. "BI", "BO", "BOLA", "B, A") into natural
 * Indonesian spoken text so neural TTS reads syllables smoothly instead of
 * spelling them out like acronyms.
 */
export function normalizeIndonesianTts(raw: string): string {
  return raw
    // Replace spelled-out letter pairs like "B, A..." -> "be, a..."
    .replace(/\b([A-Z]),\s*([A-Z])\b/g, (_, c1: string, c2: string) => {
      const p1 = LETTER_PRONUNCIATION[c1] ?? c1.toLowerCase();
      const p2 = LETTER_PRONUNCIATION[c2] ?? c2.toLowerCase();
      return `${p1}, ${p2}`;
    })
    // Replace single uppercase letter mentions like "huruf... B!" -> "huruf... be!"
    .replace(/\b(huruf(?:\s+bulat)?\.{0,3}\s+)([A-Z])\b/gi, (_, prefix: string, ch: string) => {
      const spoken = LETTER_PRONUNCIATION[ch.toUpperCase()] ?? ch.toLowerCase();
      return `${prefix}${spoken}`;
    })
    // Lowercase multi-letter ALL CAPS words/syllables (BA, BI, BOLA, SAPI, MERAH, etc.)
    .replace(/\b[A-Z]{2,}\b/g, (word) => word.toLowerCase())
    // Normalize single standalone A/I/U/E/O/B after ellipsis or exclamation
    .replace(/(^|\s)([AIUEOB])([!?.,]|$)/g, (_, pre: string, ch: string, post: string) => {
      const spoken = LETTER_PRONUNCIATION[ch] ?? ch.toLowerCase();
      return `${pre}${spoken}${post}`;
    });
}

export function getWorldIntroClipId(worldId: string): string {
  return `world_${worldId}_intro`;
}

export function getWorldVictoryClipId(worldId: string): string {
  return `world_${worldId}_victory`;
}

export function getStepPromptClipId(stepId: string): string {
  return `step_${stepId}_prompt`;
}

export function getStepSuccessClipId(stepId: string): string {
  return `step_${stepId}_success`;
}

export function getStepRetryClipId(stepId: string): string {
  return `step_${stepId}_retry`;
}

export function getWrongTileClipId(label: string): string {
  return `wrong_${label.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
}

export function buildVoiceCatalog(): VoiceClipSpec[] {
  const clips: VoiceClipSpec[] = [];
  const wrongLabels = new Map<string, string>();

  for (const world of READING_WORLDS) {
    clips.push({
      id: getWorldIntroClipId(world.id),
      text: normalizeIndonesianTts(world.introSpeech),
    });
    clips.push({
      id: getWorldVictoryClipId(world.id),
      text: normalizeIndonesianTts(world.victorySpeech),
    });

    for (const step of world.steps) {
      clips.push({
        id: getStepPromptClipId(step.id),
        text: normalizeIndonesianTts(step.promptSpeech),
      });
      clips.push({
        id: getStepSuccessClipId(step.id),
        text: normalizeIndonesianTts(step.successSpeech),
      });
      clips.push({
        id: getStepRetryClipId(step.id),
        text: normalizeIndonesianTts(step.retryPromptSpeech),
      });

      for (const opt of step.options) {
        if (!opt.isCorrect) {
          const clipId = getWrongTileClipId(opt.label);
          if (!wrongLabels.has(clipId)) {
            if (DIGIT_PRONUNCIATION[opt.label]) {
              wrongLabels.set(clipId, `Ups, itu angka ${DIGIT_PRONUNCIATION[opt.label]}.`);
            } else if (opt.label.length === 1) {
              const spoken = LETTER_PRONUNCIATION[opt.label.toUpperCase()] ?? opt.label.toLowerCase();
              wrongLabels.set(clipId, `Ups, itu huruf ${spoken}.`);
            } else if (world.mode === 'plane') {
              wrongLabels.set(clipId, `Ups, itu ${opt.spoken.toLowerCase()}.`);
            } else {
              wrongLabels.set(clipId, `Ups, itu balok ${opt.label.toLowerCase()}.`);
            }
          }
        }
      }
    }
  }

  for (const [clipId, spokenText] of wrongLabels.entries()) {
    clips.push({
      id: clipId,
      text: spokenText,
    });
  }

  return clips;
}
