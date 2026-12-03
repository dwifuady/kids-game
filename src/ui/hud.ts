import { formatLabel, READING_WORLDS } from '../curriculum/readingData';
import type { AvatarConfig, GameMode, HatStyle, LetterCase, ReadingStep, ReadingWorld, WorldId } from '../types';

export interface HudCallbacks {
  onStartWorld: (worldId: WorldId) => void;
  onReplayVoice: () => void;
  onToggleSound: () => void;
  onToggleLetterCase: () => void;
  onAvatarChange: (config: AvatarConfig) => void;
  onDance: () => void;
  onRespawn: () => void;
}

const SKIN_COLORS = ['#FFDBAC', '#F1C27D', '#E0AC69', '#C68642', '#8D5524'];
const SHIRT_COLORS = ['#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6'];
const PANTS_COLORS = ['#1E3A8A', '#334155', '#065F46', '#7C2D12', '#6D28D9'];
const HATS: Array<{ id: HatStyle; icon: string; label: string }> = [
  { id: 'crown', icon: '👑', label: 'Mahkota' },
  { id: 'cap', icon: '🧢', label: 'Topi' },
  { id: 'bunny', icon: '🐰', label: 'Kelinci' },
  { id: 'bow', icon: '🎀', label: 'Pita' },
  { id: 'antenna', icon: '🛸', label: 'Antena' },
  { id: 'none', icon: '😊', label: 'Polos' },
];

export class GameHud {
  private readonly root: HTMLElement;
  private readonly callbacks: HudCallbacks;

  private starCountEl!: HTMLElement;
  private progressPillEl!: HTMLElement;
  private missionCardEl!: HTMLElement;
  private missionEmojiEl!: HTMLElement;
  private missionTargetEl!: HTMLElement;
  private feedbackToastEl!: HTMLElement;
  private soundBtnEl!: HTMLButtonElement;
  private caseBtnEl!: HTMLButtonElement;
  private fullscreenBtnEl!: HTMLButtonElement;

  private startOverlayEl!: HTMLElement;
  private worldPickerOverlayEl!: HTMLElement;
  private wardrobeOverlayEl!: HTMLElement;
  private victoryOverlayEl!: HTMLElement;
  private victoryTitleEl!: HTMLElement;
  private victoryNextBtnEl!: HTMLButtonElement;

  public joystickZoneEl!: HTMLElement;
  public joystickKnobEl!: HTMLElement;
  public jumpBtnEl!: HTMLElement;
  private danceBtnEl!: HTMLButtonElement;
  private jumpIconEl!: HTMLElement;
  private jumpLabelEl!: HTMLElement;
  private controlsHintEl!: HTMLElement;

  private selectedWorldId: WorldId = 'huruf';
  private completedWorlds = new Set<WorldId>();
  private avatarConfig: AvatarConfig;
  private letterCase: LetterCase;
  private currentStep: ReadingStep | null = null;
  private toastTimeout: number | null = null;

  constructor(
    root: HTMLElement,
    initialAvatar: AvatarConfig,
    initialCase: LetterCase,
    initialSound: boolean,
    initialStars: number,
    completedWorlds: WorldId[],
    callbacks: HudCallbacks,
  ) {
    this.root = root;
    this.avatarConfig = { ...initialAvatar };
    this.letterCase = initialCase;
    this.completedWorlds = new Set(completedWorlds);
    this.callbacks = callbacks;

    this.renderBase(initialSound, initialStars);
  }

  private renderBase(soundEnabled: boolean, stars: number): void {
    this.root.innerHTML = `
      <div>
        <div class="top-bar">
          <div class="top-group">
            <button id="btn-worlds" class="rblx-btn rblx-btn-blue" type="button">🗺️ Pulau</button>
            <button id="btn-wardrobe" class="rblx-btn rblx-btn-purple" type="button">🧢 Avatar</button>
            <button id="btn-respawn" class="rblx-btn" type="button" title="Kembali ke Checkpoint">🔄</button>
          </div>
          <div id="progress-pill" class="progress-pill"></div>
          <div class="top-group">
            <div class="star-pill">⭐ <span id="star-count">${stars}</span></div>
            <button id="btn-case" class="rblx-btn" type="button">${this.letterCase === 'upper' ? 'ABC' : 'abc'}</button>
            <button id="btn-sound" class="rblx-btn" type="button">${soundEnabled ? '🔊' : '🔇'}</button>
            <button id="btn-fullscreen" class="rblx-btn btn-icon" type="button" title="Layar Penuh" aria-label="Layar Penuh"></button>
          </div>
        </div>

        <div class="mission-wrap">
          <div id="mission-card" class="mission-card" title="Ketuk untuk dengar lagi!">
            <span id="mission-emoji" class="mission-emoji">🍎</span>
            <div id="mission-target" class="mission-target-box"></div>
            <span class="mission-speaker">🔊</span>
          </div>
          <div id="feedback-toast" class="feedback-toast"></div>
        </div>
      </div>

      <div class="bottom-controls">
        <div id="joystick-zone" class="joystick-zone">
          <div class="joystick-arrows">
            <span class="a-up">▲</span>
            <span class="a-down">▼</span>
            <span class="a-left">◀</span>
            <span class="a-right">▶</span>
          </div>
          <div id="joystick-knob" class="joystick-knob"></div>
        </div>

        <div id="controls-hint" class="controls-hint">WASD / Panah: Jalan • Spasi: Lompat • E: Joget</div>

        <div class="action-pad">
          <button id="btn-dance" class="rblx-btn rblx-btn-yellow btn-dance" type="button" title="Joget!">🕺</button>
          <button id="btn-jump" class="rblx-btn rblx-btn-green btn-jump" type="button">
            <span id="jump-icon" class="jump-icon">⬆️</span>
            <span id="jump-label">LOMPAT</span>
          </button>
        </div>
      </div>

      <!-- Start Welcome Overlay -->
      <div id="start-overlay" class="overlay-backdrop">
        <div class="modal-card">
          <div class="maca-logo-lockup">
            <img src="./favicon.svg" alt="Maca" class="maca-logo-icon" />
            <h1 class="game-logo">
              <span class="logo-syllable logo-ma">MA</span><span class="logo-syllable logo-ca">CA</span>
            </h1>
          </div>
          <p class="game-subtitle">Ayo lompat & belajar membaca seperti di Roblox!</p>
          <div id="start-world-grid" class="world-grid"></div>
          <button id="btn-play-start" class="rblx-btn rblx-btn-green play-big-btn" type="button">
            ▶ AYO MAIN!
          </button>
        </div>
      </div>

      <!-- World Picker Modal -->
      <div id="world-picker-overlay" class="overlay-backdrop hidden">
        <div class="modal-card">
          <h2 style="margin:0 0 14px;font-size:28px;">🗺️ Pilih Pulau Obby</h2>
          <div id="picker-world-grid" class="world-grid"></div>
          <div class="modal-actions">
            <button id="btn-close-worlds" class="rblx-btn" type="button">✖ Tutup</button>
          </div>
        </div>
      </div>

      <!-- Avatar Wardrobe Modal -->
      <div id="wardrobe-overlay" class="overlay-backdrop hidden">
        <div class="modal-card">
          <h2 style="margin:0 0 8px;font-size:28px;">🧢 Ganti Baju Avatar</h2>
          <div class="wardrobe-section">
            <div class="wardrobe-label">Topi Lucu</div>
            <div id="hat-row" class="hat-row"></div>
          </div>
          <div class="wardrobe-section">
            <div class="wardrobe-label">Warna Baju</div>
            <div id="shirt-row" class="swatch-row"></div>
          </div>
          <div class="wardrobe-section">
            <div class="wardrobe-label">Warna Celana</div>
            <div id="pants-row" class="swatch-row"></div>
          </div>
          <div class="wardrobe-section">
            <div class="wardrobe-label">Warna Kulit</div>
            <div id="skin-row" class="swatch-row"></div>
          </div>
          <div class="modal-actions">
            <button id="btn-close-wardrobe" class="rblx-btn rblx-btn-green" type="button">✔ Selesai!</button>
          </div>
        </div>
      </div>

      <!-- Victory Celebration Modal -->
      <div id="victory-overlay" class="overlay-backdrop hidden">
        <div class="modal-card">
          <div class="victory-trophy">🏆</div>
          <h2 id="victory-title" style="margin:12px 0 6px;font-size:32px;color:#15803d;">HEBAT SEKALI!</h2>
          <p style="margin:0 0 16px;font-size:18px;color:#475569;font-weight:600;">
            Kamu dapat +10 ⭐ Bintang Emas!
          </p>
          <div class="modal-actions">
            <button id="btn-victory-next" class="rblx-btn rblx-btn-green" type="button">🚀 Pulau Berikutnya</button>
            <button id="btn-victory-replay" class="rblx-btn rblx-btn-blue" type="button">🔁 Main Lagi</button>
            <button id="btn-victory-wardrobe" class="rblx-btn rblx-btn-purple" type="button">🧢 Ganti Topi</button>
          </div>
        </div>
      </div>
    `;

    this.starCountEl = this.root.querySelector('#star-count')!;
    this.progressPillEl = this.root.querySelector('#progress-pill')!;
    this.missionCardEl = this.root.querySelector('#mission-card')!;
    this.missionEmojiEl = this.root.querySelector('#mission-emoji')!;
    this.missionTargetEl = this.root.querySelector('#mission-target')!;
    this.feedbackToastEl = this.root.querySelector('#feedback-toast')!;
    this.soundBtnEl = this.root.querySelector('#btn-sound')!;
    this.caseBtnEl = this.root.querySelector('#btn-case')!;
    this.fullscreenBtnEl = this.root.querySelector('#btn-fullscreen')!;

    this.startOverlayEl = this.root.querySelector('#start-overlay')!;
    this.worldPickerOverlayEl = this.root.querySelector('#world-picker-overlay')!;
    this.wardrobeOverlayEl = this.root.querySelector('#wardrobe-overlay')!;
    this.victoryOverlayEl = this.root.querySelector('#victory-overlay')!;
    this.victoryTitleEl = this.root.querySelector('#victory-title')!;
    this.victoryNextBtnEl = this.root.querySelector('#btn-victory-next')!;

    this.joystickZoneEl = this.root.querySelector('#joystick-zone')!;
    this.joystickKnobEl = this.root.querySelector('#joystick-knob')!;
    this.jumpBtnEl = this.root.querySelector('#btn-jump')!;
    this.danceBtnEl = this.root.querySelector('#btn-dance')!;
    this.jumpIconEl = this.root.querySelector('#jump-icon')!;
    this.jumpLabelEl = this.root.querySelector('#jump-label')!;
    this.controlsHintEl = this.root.querySelector('#controls-hint')!;

    this.wireEvents();
    this.updateFullscreenIcon();
    this.renderWorldCards();
    this.renderWardrobe();
  }

  private isFullscreen(): boolean {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    return Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
  }

  private updateFullscreenIcon(): void {
    const active = this.isFullscreen();
    this.fullscreenBtnEl.title = active ? 'Keluar Layar Penuh' : 'Layar Penuh';
    this.fullscreenBtnEl.setAttribute('aria-label', this.fullscreenBtnEl.title);
    this.fullscreenBtnEl.innerHTML = active
      ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>`
      : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>`;
  }

  private async toggleFullscreen(): Promise<void> {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    try {
      if (this.isFullscreen()) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } else {
        if (rootEl.requestFullscreen) {
          await rootEl.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        } else if (rootEl.webkitRequestFullscreen) {
          await rootEl.webkitRequestFullscreen();
        } else {
          this.showFeedback('wrong', 'Untuk layar penuh di iPhone, pilih Share → Tambahkan ke Layar Utama!');
          return;
        }
        // Gracefully suggest landscape on mobile phones once fullscreen is active
        const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        if (orientation?.lock && window.matchMedia('(pointer: coarse)').matches) {
          orientation.lock('landscape').catch(() => {});
        }
      }
    } catch {
      this.showFeedback('wrong', 'Browser ini tidak mengizinkan layar penuh otomatis.');
    }
    this.updateFullscreenIcon();
  }

  private wireEvents(): void {
    this.missionCardEl.addEventListener('click', () => this.callbacks.onReplayVoice());
    this.soundBtnEl.addEventListener('click', () => this.callbacks.onToggleSound());
    this.caseBtnEl.addEventListener('click', () => this.callbacks.onToggleLetterCase());
    this.fullscreenBtnEl.addEventListener('click', () => {
      void this.toggleFullscreen();
    });
    document.addEventListener('fullscreenchange', () => this.updateFullscreenIcon());
    document.addEventListener('webkitfullscreenchange', () => this.updateFullscreenIcon());
    this.root.querySelector('#btn-dance')!.addEventListener('click', () => this.callbacks.onDance());
    this.root.querySelector('#btn-respawn')!.addEventListener('click', () => this.callbacks.onRespawn());

    this.root.querySelector('#btn-play-start')!.addEventListener('click', () => {
      this.startOverlayEl.classList.add('hidden');
      this.callbacks.onStartWorld(this.selectedWorldId);
    });

    this.root.querySelector('#btn-worlds')!.addEventListener('click', () => {
      this.renderWorldCards();
      this.worldPickerOverlayEl.classList.remove('hidden');
    });
    this.root.querySelector('#btn-close-worlds')!.addEventListener('click', () => {
      this.worldPickerOverlayEl.classList.add('hidden');
    });

    this.root.querySelector('#btn-wardrobe')!.addEventListener('click', () => {
      this.renderWardrobe();
      this.wardrobeOverlayEl.classList.remove('hidden');
    });
    this.root.querySelector('#btn-close-wardrobe')!.addEventListener('click', () => {
      this.wardrobeOverlayEl.classList.add('hidden');
    });

    this.root.querySelector('#btn-victory-replay')!.addEventListener('click', () => {
      this.victoryOverlayEl.classList.add('hidden');
      this.callbacks.onStartWorld(this.selectedWorldId);
    });
    this.root.querySelector('#btn-victory-wardrobe')!.addEventListener('click', () => {
      this.victoryOverlayEl.classList.add('hidden');
      this.renderWardrobe();
      this.wardrobeOverlayEl.classList.remove('hidden');
    });
    this.victoryNextBtnEl.addEventListener('click', () => {
      this.victoryOverlayEl.classList.add('hidden');
      const idx = READING_WORLDS.findIndex((w) => w.id === this.selectedWorldId);
      const next = READING_WORLDS[(idx + 1) % READING_WORLDS.length];
      this.selectedWorldId = next.id;
      this.renderWorldCards();
      this.callbacks.onStartWorld(next.id);
    });
  }

  private renderWorldCards(): void {
    const startGrid = this.root.querySelector('#start-world-grid')!;
    const pickerGrid = this.root.querySelector('#picker-world-grid')!;

    const buildCards = (container: Element, immediateLaunch: boolean) => {
      container.innerHTML = '';
      READING_WORLDS.forEach((w) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `world-card ${w.id === this.selectedWorldId ? 'selected' : ''}`;
        const modeTag =
          w.mode === 'rocket' ? '🚀 Side-Scroll' : w.mode === 'plane' ? '✈️ Terbang 3D' : '🧱 Obby';
        const doneMark = this.completedWorlds.has(w.id) ? '🏆 Selesai!' : modeTag;
        btn.innerHTML = `
          <span class="wc-emoji">${w.emoji}</span>
          <span class="wc-title">${w.title}</span>
          <span class="wc-badge">${doneMark}</span>
        `;
        btn.addEventListener('click', () => {
          this.selectedWorldId = w.id;
          this.renderWorldCards();
          if (immediateLaunch) {
            this.worldPickerOverlayEl.classList.add('hidden');
            this.callbacks.onStartWorld(w.id);
          }
        });
        container.appendChild(btn);
      });
    };

    buildCards(startGrid, false);
    buildCards(pickerGrid, true);
  }

  private renderWardrobe(): void {
    const hatRow = this.root.querySelector('#hat-row')!;
    hatRow.innerHTML = '';
    HATS.forEach((h) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hat-btn ${this.avatarConfig.hat === h.id ? 'selected' : ''}`;
      btn.innerHTML = `<span class="hat-ico">${h.icon}</span><span>${h.label}</span>`;
      btn.addEventListener('click', () => {
        this.avatarConfig = { ...this.avatarConfig, hat: h.id };
        this.renderWardrobe();
        this.callbacks.onAvatarChange(this.avatarConfig);
      });
      hatRow.appendChild(btn);
    });

    const renderSwatches = (selector: string, colors: string[], field: 'skinColor' | 'shirtColor' | 'pantsColor') => {
      const row = this.root.querySelector(selector)!;
      row.innerHTML = '';
      colors.forEach((color) => {
        const swatch = document.createElement('button');
        swatch.type = 'button';
        swatch.className = `color-swatch ${this.avatarConfig[field] === color ? 'selected' : ''}`;
        swatch.style.background = color;
        swatch.addEventListener('click', () => {
          this.avatarConfig = { ...this.avatarConfig, [field]: color };
          this.renderWardrobe();
          this.callbacks.onAvatarChange(this.avatarConfig);
        });
        row.appendChild(swatch);
      });
    };

    renderSwatches('#shirt-row', SHIRT_COLORS, 'shirtColor');
    renderSwatches('#pants-row', PANTS_COLORS, 'pantsColor');
    renderSwatches('#skin-row', SKIN_COLORS, 'skinColor');
  }

  public setStars(stars: number): void {
    this.starCountEl.textContent = String(stars);
  }

  public setGameMode(mode: GameMode): void {
    if (mode === 'rocket') {
      this.jumpIconEl.textContent = '🔥';
      this.jumpLabelEl.textContent = 'TURBO';
      this.danceBtnEl.textContent = '🌀';
      this.danceBtnEl.title = 'Putar Roket!';
      this.controlsHintEl.textContent = 'W/S atau Panah Atas-Bawah: Naik-Turun • Spasi: Turbo';
    } else if (mode === 'plane') {
      this.jumpIconEl.textContent = '💨';
      this.jumpLabelEl.textContent = 'NGEBUT';
      this.danceBtnEl.textContent = '🌀';
      this.danceBtnEl.title = 'Akrobat Pesawat!';
      this.controlsHintEl.textContent = 'WASD / Panah: Belok & Naik-Turun • Spasi: Ngebut';
    } else {
      this.jumpIconEl.textContent = '⬆️';
      this.jumpLabelEl.textContent = 'LOMPAT';
      this.danceBtnEl.textContent = '🕺';
      this.danceBtnEl.title = 'Joget!';
      this.controlsHintEl.textContent = 'WASD / Panah: Jalan • Spasi: Lompat • E: Joget';
    }
  }

  public setSoundEnabled(enabled: boolean): void {
    this.soundBtnEl.textContent = enabled ? '🔊' : '🔇';
  }

  public setLetterCase(letterCase: LetterCase): void {
    this.letterCase = letterCase;
    this.caseBtnEl.textContent = letterCase === 'upper' ? 'ABC' : 'abc';
    if (this.currentStep) {
      this.renderMissionStep(this.currentStep);
    }
  }

  public updateStepProgress(stepIndex: number, step: ReadingStep | null, solvedCount: number, totalSteps: number): void {
    this.currentStep = step;

    // Progress dots + finish trophy icon
    this.progressPillEl.innerHTML = '';
    for (let i = 0; i < totalSteps; i++) {
      const dot = document.createElement('span');
      dot.className = 'progress-dot';
      if (i < solvedCount) dot.classList.add('done');
      else if (i === stepIndex) dot.classList.add('current');
      this.progressPillEl.appendChild(dot);
    }
    const cup = document.createElement('span');
    cup.textContent = '🏆';
    cup.style.fontSize = '16px';
    this.progressPillEl.appendChild(cup);

    if (step) {
      this.renderMissionStep(step);
    }
  }

  private renderMissionStep(step: ReadingStep): void {
    this.missionEmojiEl.textContent = step.emoji;
    const emojiLen = Array.from(step.emoji).length;
    this.missionEmojiEl.className = emojiLen >= 3 ? 'mission-emoji mission-emoji-multi' : 'mission-emoji';
    this.missionTargetEl.innerHTML = '';

    if (step.wordParts && step.activePartIndex !== undefined) {
      step.wordParts.forEach((part, idx) => {
        const chip = document.createElement('span');
        if (idx < step.activePartIndex!) {
          chip.className = 'target-chip done';
          chip.textContent = formatLabel(part, this.letterCase);
        } else if (idx === step.activePartIndex) {
          chip.className = 'target-chip';
          chip.textContent = formatLabel(part, this.letterCase);
        } else {
          chip.className = 'target-chip pending';
          chip.textContent = '?';
        }
        this.missionTargetEl.appendChild(chip);
      });
    } else {
      const chip = document.createElement('span');
      chip.className = 'target-chip';
      chip.textContent = formatLabel(step.targetLabel, this.letterCase);
      this.missionTargetEl.appendChild(chip);
    }
  }

  public showFeedback(kind: 'correct' | 'wrong', text: string): void {
    if (this.toastTimeout !== null) {
      window.clearTimeout(this.toastTimeout);
    }
    this.feedbackToastEl.textContent = kind === 'correct' ? `⭐ ${text}` : `💡 ${text}`;
    this.feedbackToastEl.className = `feedback-toast show ${kind}`;
    this.toastTimeout = window.setTimeout(() => {
      this.feedbackToastEl.classList.remove('show');
    }, 2400);
  }

  public showVictory(world: ReadingWorld): void {
    this.completedWorlds.add(world.id);
    this.renderWorldCards();
    this.victoryTitleEl.textContent = `YEAY! ${world.title.toUpperCase()} SELESAI!`;
    this.victoryOverlayEl.classList.remove('hidden');
  }
}
