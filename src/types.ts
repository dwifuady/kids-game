export type WorldId = 'huruf' | 'sukukata' | 'kata' | 'roket' | 'pesawat';

export type GameMode = 'obby' | 'rocket' | 'plane';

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
  /** Optional big icon shown on 3D sky/space gate cards */
  badgeEmoji?: string;
}

export interface ReadingStep {
  id: string;
  /** Displayed picture emoji for 4yo visual cue */
  emoji: string;
  /** Example word or full target word */
  word: string;
  /** Target string the child is looking for on the 3D tiles/gates */
  targetLabel: string;
  /** Spoken Indonesian prompt when arriving at this checkpoint/gate */
  promptSpeech: string;
  /** Spoken Indonesian praise when selecting the right tile/gate */
  successSpeech: string;
  /** Hint template: wrong tile spoken name is prepended */
  retryPromptSpeech: string;
  /** 2 or 3 choice tiles/gates */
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
  mode: GameMode;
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
