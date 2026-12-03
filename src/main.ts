import './style.css';
import { SoundEngine } from './audio/soundEngine';
import { InputManager } from './controls/inputManager';
import { getWorldById } from './curriculum/readingData';
import { RobloxReadingEngine } from './game/gameEngine';
import type { GameProgress, WorldId } from './types';
import { GameHud } from './ui/hud';

const STORAGE_KEY = 'maca_progress_v1';
const LEGACY_STORAGE_KEY = 'bloxbaca_progress_v1';

const DEFAULT_PROGRESS: GameProgress = {
  stars: 0,
  completedWorlds: [],
  letterCase: 'upper',
  soundEnabled: true,
  avatar: {
    skinColor: '#FFDBAC',
    shirtColor: '#3B82F6',
    pantsColor: '#1E3A8A',
    hat: 'crown',
  },
};

function loadProgress(): GameProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PROGRESS);
    const parsed = JSON.parse(raw) as Partial<GameProgress>;
    return {
      stars: typeof parsed.stars === 'number' ? parsed.stars : 0,
      completedWorlds: Array.isArray(parsed.completedWorlds) ? parsed.completedWorlds : [],
      letterCase: parsed.letterCase === 'lower' ? 'lower' : 'upper',
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      avatar: {
        ...DEFAULT_PROGRESS.avatar,
        ...(parsed.avatar ?? {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_PROGRESS);
  }
}

function saveProgress(progress: GameProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

function bootstrap(): void {
  const canvasContainer = document.getElementById('canvas-container');
  const hudRoot = document.getElementById('hud-root');
  if (!canvasContainer || !hudRoot) return;

  const progress = loadProgress();
  const sound = new SoundEngine();
  sound.setEnabled(progress.soundEnabled);

  let engine: RobloxReadingEngine;

  const input = new InputManager({
    onAnyInteraction: () => sound.unlock(),
    onDanceRequested: () => engine?.triggerDance(),
  });

  const hud = new GameHud(
    hudRoot,
    progress.avatar,
    progress.letterCase,
    progress.soundEnabled,
    progress.stars,
    progress.completedWorlds,
    {
      onStartWorld: (worldId: WorldId) => {
        sound.unlock();
        const world = getWorldById(worldId);
        hud.setGameMode(world.mode);
        engine.loadWorld(world, progress.letterCase, true);
      },
      onReplayVoice: () => {
        sound.unlock();
        engine.speakCurrentPrompt();
      },
      onToggleSound: () => {
        progress.soundEnabled = !progress.soundEnabled;
        sound.setEnabled(progress.soundEnabled);
        hud.setSoundEnabled(progress.soundEnabled);
        saveProgress(progress);
        if (progress.soundEnabled) {
          sound.unlock();
          engine.speakCurrentPrompt();
        }
      },
      onToggleLetterCase: () => {
        progress.letterCase = progress.letterCase === 'upper' ? 'lower' : 'upper';
        hud.setLetterCase(progress.letterCase);
        engine.setLetterCase(progress.letterCase);
        saveProgress(progress);
      },
      onAvatarChange: (avatar) => {
        progress.avatar = { ...avatar };
        engine.updateAvatarConfig(progress.avatar);
        saveProgress(progress);
      },
      onDance: () => {
        sound.unlock();
        engine.triggerDance();
      },
      onRespawn: () => {
        sound.unlock();
        engine.respawnAtCheckpoint();
      },
    },
  );

  engine = new RobloxReadingEngine(canvasContainer, sound, input, progress.avatar, {
    onStepChanged: (stepIndex, step, solvedCount, totalSteps) => {
      hud.updateStepProgress(stepIndex, step, solvedCount, totalSteps);
    },
    onStarsEarned: (delta) => {
      progress.stars += delta;
      hud.setStars(progress.stars);
      saveProgress(progress);
    },
    onStepFeedback: (kind, _label, message) => {
      hud.showFeedback(kind, message);
    },
    onWorldCompleted: (world) => {
      if (!progress.completedWorlds.includes(world.id)) {
        progress.completedWorlds.push(world.id);
        saveProgress(progress);
      }
      hud.showVictory(world);
    },
  });

  input.bindTouchControls(
    hud.joystickZoneEl,
    hud.joystickKnobEl,
    hud.jumpBtnEl,
    engine.getCanvasElement(),
  );

  // Load initial world silently behind the welcome overlay so kids immediately see the sunny 3D Obby!
  engine.loadWorld(getWorldById('huruf'), progress.letterCase, false);
  engine.start();
}

bootstrap();
