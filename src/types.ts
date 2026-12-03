export type WorldId = 'huruf' | 'sukukata' | 'kata';

export type LetterCase = 'upper' | 'lower';

export type HatStyle = 'none' | 'crown' | 'cap' | 'bunny' | 'bow' | 'antenna';

export interface AvatarConfig {
  skinColor: string;
  shirtColor: string;
  pantsColor: string;
  hat: HatStyle;
}

export interface TileOption {
  id: string;
  label: string;
  spoken: string;
  isCorrect: boolean;
  color: string;
}

export interface ReadingStep {
  id: string;
  /** Displayed picture emoji for 4yo visual cue */
  emoji: string;
  /** Example word or full target word */
  word: string;
  /** Target string the child is looking for on the 3D tiles */
  targetLabel: string;
  /** Spoken Indonesian prompt when arriving at this checkpoint */
  promptSpeech: string;
  /** Spoken Indonesian praise when stepping on the right tile */
  successSpeech: string;
  /** Hint template: wrong tile spoken name is prepended */
  retryPromptSpeech: string;
  /** 2 or 3 choice tiles ahead of the checkpoint */
  options: TileOption[];
  /** For 'kata' world: syllable slots display e.g. ['BO', 'LA'] */
  wordParts?: string[];
  /** Index of the currently active part in wordParts */
  activePartIndex?: number;
  /** Optional 3D reward toy spawned on completion of this step */
  rewardModel?: 'ball' | 'book' | 'apple' | 'fish' | 'cow' | 'star' | 'duck';
}

export interface ReadingWorld {
  id: WorldId;
  title: string;
  shortTitle: string;
  emoji: string;
  accentColor: string;
  skyTop: string;
  skyBottom: string;
  introSpeech: string;
  victorySpeech: string;
  steps: ReadingStep[];
}

export interface GameProgress {
  stars: number;
  completedWorlds: WorldId[];
  letterCase: LetterCase;
  soundEnabled: boolean;
  avatar: AvatarConfig;
}
