import * as THREE from 'three';
import { SoundEngine } from '../audio/soundEngine';
import {
  getStepPromptClipId,
  getStepRetryClipId,
  getStepSuccessClipId,
  getWorldVictoryClipId,
  getWrongTileClipId,
} from '../audio/voiceCatalog';
import type { InputState } from '../controls/inputManager';
import { formatLabel } from '../curriculum/readingData';
import type { LetterCase, ReadingStep, ReadingWorld, TileOption } from '../types';
import type { EngineCallbacks } from './gameEngine';
import { ParticleSystem } from './particles';
import { createAvatarFaceTexture, createGateBadgeTexture, createStudTexture } from './textures';

interface SpaceGate {
  option: TileOption;
  group: THREE.Group;
  cardMesh: THREE.Mesh;
  baseY: number;
  hit: boolean;
  state: 'idle' | 'correct' | 'wrong';
}

interface SpaceStar {
  mesh: THREE.Group;
  collected: boolean;
  baseY: number;
}

interface BgStar {
  mesh: THREE.Mesh;
  speed: number;
}

export class RocketMiniGame {
  public readonly group = new THREE.Group();

  private readonly world: ReadingWorld;
  private readonly sound: SoundEngine;
  private readonly particles: ParticleSystem;
  private readonly callbacks: EngineCallbacks;
  private letterCase: LetterCase;

  private readonly rocketGroup = new THREE.Group();
  private flameOuter!: THREE.Mesh;
  private flameInner!: THREE.Mesh;

  private readonly gatesGroup = new THREE.Group();
  private readonly starsGroup = new THREE.Group();
  private readonly bgStars: BgStar[] = [];
  private readonly decorPlanets: Array<{ mesh: THREE.Object3D; speed: number }> = [];

  private gates: SpaceGate[] = [];
  private stars: SpaceStar[] = [];
  private trophyGroup: THREE.Group | null = null;

  private rocketY = 0;
  private rocketVelY = 0;
  private readonly rocketX = -4.2;
  private boostTimer = 0;
  private spinTimer = 0;
  private wobbleTimer = 0;
  private exhaustTimer = 0;

  private currentStepIndex = 0;
  private solvedCount = 0;
  private completed = false;
  private waveCooldown = 0;
  private wavePendingSpawn = false;
  private needsRespeakPrompt = false;

  constructor(
    world: ReadingWorld,
    letterCase: LetterCase,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: EngineCallbacks,
  ) {
    this.world = world;
    this.letterCase = letterCase;
    this.sound = sound;
    this.particles = particles;
    this.callbacks = callbacks;

    this.group.add(this.gatesGroup, this.starsGroup);
    this.buildSpaceEnvironment();
    this.buildRocket();
    this.spawnWaveForStep(0);
  }

  private buildSpaceEnvironment(): void {
    // Twinkling blocky space stars scrolling right -> left
    const starGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const starColors = ['#FFFFFF', '#FEF08A', '#BAE6FD', '#FBCFE8'];
    for (let i = 0; i < 85; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: starColors[i % starColors.length] });
      const star = new THREE.Mesh(starGeo, mat);
      star.position.set(
        (Math.random() - 0.5) * 44,
        (Math.random() - 0.5) * 20,
        -4 - Math.random() * 18,
      );
      const scale = 0.5 + Math.random() * 1.3;
      star.scale.setScalar(scale);
      this.group.add(star);
      this.bgStars.push({ mesh: star, speed: 2.2 + Math.random() * 4.5 });
    }

    // Giant cute ringed Saturn planet in background
    const saturn = new THREE.Group();
    const planetBody = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 4.4, 4.4),
      new THREE.MeshStandardMaterial({ map: createStudTexture('#F59E0B', 3, 3), roughness: 0.45 }),
    );
    const ring = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.35, 6.4),
      new THREE.MeshStandardMaterial({ color: '#FDE68A', roughness: 0.4 }),
    );
    ring.rotation.z = 0.25;
    saturn.add(planetBody, ring);
    saturn.position.set(12, 5.2, -13);
    this.group.add(saturn);
    this.decorPlanets.push({ mesh: saturn, speed: 0.9 });

    // Purple blocky moon
    const moon = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.2, 3.2),
      new THREE.MeshStandardMaterial({ map: createStudTexture('#A78BFA', 2, 2), roughness: 0.5 }),
    );
    moon.position.set(-8, -5.8, -11);
    this.group.add(moon);
    this.decorPlanets.push({ mesh: moon, speed: 1.25 });

    // Mint planet
    const mintPlanet = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.6, 2.6),
      new THREE.MeshStandardMaterial({ map: createStudTexture('#34D399', 2, 2), roughness: 0.45 }),
    );
    mintPlanet.position.set(22, -4.6, -15);
    this.group.add(mintPlanet);
    this.decorPlanets.push({ mesh: mintPlanet, speed: 0.7 });
  }

  private buildRocket(): void {
    // Classic bright blocky Roblox Space Rocket facing +X!
    const whiteMat = new THREE.MeshStandardMaterial({
      map: createStudTexture('#F8FAFC', 2, 1),
      roughness: 0.35,
    });
    const redMat = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.35 });
    const blueGlass = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0284C7',
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 });

    // Main rocket fuselage
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.35, 1.35), whiteMat);
    body.castShadow = true;

    // Red stripe band
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.4, 1.4), redMat);
    stripe.position.x = -0.7;

    // Chunky stepped Roblox nose cone (+X)
    const nose1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.05, 1.05), redMat);
    nose1.position.x = 1.55;
    const nose2 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.65), redMat);
    nose2.position.x = 2.1;

    // Porthole window on +Z side facing the side-scroll camera, with cute astronaut face inside!
    const windowFrame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.12), darkMat);
    windowFrame.position.set(0.35, 0.04, 0.68);
    const faceTex = createAvatarFaceTexture('#FFDBAC');
    const astroFace = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.68, 0.08),
      [blueGlass, blueGlass, blueGlass, blueGlass, new THREE.MeshStandardMaterial({ map: faceTex }), blueGlass],
    );
    astroFace.position.set(0.35, 0.04, 0.72);

    // Top, bottom, and rear fins
    const topFin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.22), redMat);
    topFin.position.set(-0.95, 0.88, 0);
    topFin.rotation.z = -0.3;

    const botFin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.22), redMat);
    botFin.position.set(-0.95, -0.88, 0);
    botFin.rotation.z = 0.3;

    const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 0.85), darkMat);
    nozzle.position.x = -1.42;

    // Animated booster flame!
    this.flameOuter = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.72, 0.72),
      new THREE.MeshBasicMaterial({ color: '#F97316' }),
    );
    this.flameOuter.position.x = -2.05;

    this.flameInner = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.44, 0.44),
      new THREE.MeshBasicMaterial({ color: '#FDE047' }),
    );
    this.flameInner.position.x = -1.92;

    this.rocketGroup.add(
      body,
      stripe,
      nose1,
      nose2,
      windowFrame,
      astroFace,
      topFin,
      botFin,
      nozzle,
      this.flameOuter,
      this.flameInner,
    );
    this.rocketGroup.position.set(this.rocketX, 0, 0);
    this.group.add(this.rocketGroup);
  }

  private clearCurrentWave(): void {
    while (this.gatesGroup.children.length > 0) {
      this.gatesGroup.remove(this.gatesGroup.children[0]);
    }
    while (this.starsGroup.children.length > 0) {
      this.starsGroup.remove(this.starsGroup.children[0]);
    }
    this.gates = [];
    this.stars = [];
  }

  private spawnWaveForStep(stepIndex: number): void {
    this.clearCurrentWave();
    const step = this.world.steps[stepIndex];
    if (!step) {
      this.spawnSpaceTrophy();
      return;
    }

    const count = step.options.length;
    const laneYs = count === 2 ? [2.35, -2.35] : [3.15, 0, -3.15];
    const startX = 16.5;

    step.options.forEach((opt, idx) => {
      const gateGroup = new THREE.Group();
      const laneY = laneYs[idx % laneYs.length];

      // Glowing space planet ring around the number card
      const ringMat = new THREE.MeshStandardMaterial({
        color: opt.color,
        emissive: opt.color,
        emissiveIntensity: 0.3,
        roughness: 0.3,
      });
      const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 0.45), ringMat);

      const formatted = formatLabel(opt.label, this.letterCase);
      const tex = createGateBadgeTexture(formatted, opt.color, opt.badgeEmoji, 'idle');
      const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 });
      const sideMat = new THREE.MeshStandardMaterial({ color: opt.color, roughness: 0.35 });
      const cardMesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 2.35, 0.56),
        [sideMat, sideMat, sideMat, sideMat, faceMat, sideMat],
      );

      gateGroup.add(outerFrame, cardMesh);
      gateGroup.position.set(startX, laneY, 0);
      this.gatesGroup.add(gateGroup);

      this.gates.push({
        option: opt,
        group: gateGroup,
        cardMesh,
        baseY: laneY,
        hit: false,
        state: 'idle',
      });
    });

    // Spawn 3 friendly collectible gold stars leading up to the planets
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#FFD700',
      emissive: '#F59E0B',
      emissiveIntensity: 0.45,
      metalness: 0.4,
      roughness: 0.2,
    });
    for (let s = 0; s < 3; s++) {
      const star = new THREE.Group();
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), goldMat);
      star.add(core);
      const sy = (s - 1) * 1.4;
      star.position.set(startX - 7.5 + s * 1.8, sy, 0);
      this.starsGroup.add(star);
      this.stars.push({ mesh: star, collected: false, baseY: sy });
    }
  }

  private spawnSpaceTrophy(): void {
    this.clearCurrentWave();
    const trophy = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({
      color: '#FFD700',
      emissive: '#D97706',
      emissiveIntensity: 0.35,
      metalness: 0.45,
      roughness: 0.2,
    });
    const cup = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.8), gold);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.6), gold);
    stem.position.y = -1.25;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.5, 2.0),
      new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.3 }),
    );
    base.position.y = -1.95;
    trophy.add(cup, stem, base);
    trophy.position.set(16, 0, 0);
    this.gatesGroup.add(trophy);
    this.trophyGroup = trophy;
  }

  public getCurrentStep(): ReadingStep | null {
    return this.world.steps[this.currentStepIndex] ?? null;
  }

  public triggerBoost(): void {
    this.boostTimer = 0.85;
    this.sound.playBoost();
    this.particles.spawnSparkles(new THREE.Vector3(this.rocketX - 2.1, this.rocketY, 0), '#FDE047', 12);
  }

  public triggerCelebrate(): void {
    this.spinTimer = 1.1;
    this.particles.spawnConfetti(new THREE.Vector3(this.rocketX, this.rocketY, 0), 22);
  }

  public resetPosition(): void {
    this.rocketY = 0;
    this.rocketVelY = 0;
    this.rocketGroup.position.set(this.rocketX, 0, 0);
    this.particles.spawnSparkles(new THREE.Vector3(this.rocketX, 0, 0), '#60A5FA', 12);
  }

  public refreshLetterCase(nextCase: LetterCase): void {
    this.letterCase = nextCase;
    for (const g of this.gates) {
      const mats = g.cardMesh.material as THREE.MeshStandardMaterial[];
      const oldMap = mats[4].map;
      mats[4].map = createGateBadgeTexture(
        formatLabel(g.option.label, this.letterCase),
        g.option.color,
        g.option.badgeEmoji,
        g.state,
      );
      mats[4].needsUpdate = true;
      oldMap?.dispose();
    }
  }

  public update(dt: number, elapsedTime: number, inp: InputState, camera: THREE.PerspectiveCamera): void {
    if (inp.jumpPressed) {
      this.triggerBoost();
    }

    // Steer rocket smoothly up & down via joystick, keyboard (W/S, Up/Down), OR touch vertical drag!
    const steerY = -inp.moveZ - inp.cameraPitchDelta * 26;
    const clampedSteer = THREE.MathUtils.clamp(steerY, -1, 1);
    const targetVelY = clampedSteer * 7.8;
    this.rocketVelY = THREE.MathUtils.lerp(this.rocketVelY, targetVelY, Math.min(1, dt * 10));
    this.rocketY = THREE.MathUtils.clamp(this.rocketY + this.rocketVelY * dt, -4.0, 4.0);
    this.rocketGroup.position.set(this.rocketX, this.rocketY, 0);

    // Rocket pitch tilt + joyful spin or gentle wobble
    if (this.spinTimer > 0) {
      this.spinTimer = Math.max(0, this.spinTimer - dt);
      this.rocketGroup.rotation.x += dt * 12;
      this.rocketGroup.rotation.z = THREE.MathUtils.lerp(this.rocketGroup.rotation.z, 0.15, dt * 8);
    } else if (this.wobbleTimer > 0) {
      this.wobbleTimer = Math.max(0, this.wobbleTimer - dt);
      this.rocketGroup.rotation.z = Math.sin(this.wobbleTimer * 26) * 0.35;
      this.rocketGroup.rotation.x = THREE.MathUtils.lerp(this.rocketGroup.rotation.x, 0, dt * 10);
    } else {
      this.rocketGroup.rotation.x = THREE.MathUtils.lerp(this.rocketGroup.rotation.x, 0, dt * 10);
      this.rocketGroup.rotation.z = THREE.MathUtils.lerp(
        this.rocketGroup.rotation.z,
        THREE.MathUtils.clamp(this.rocketVelY * 0.055, -0.35, 0.35),
        dt * 10,
      );
    }

    // Booster flame pulse & exhaust puffs
    this.boostTimer = Math.max(0, this.boostTimer - dt);
    const isBoost = this.boostTimer > 0;
    const flicker = 0.88 + Math.sin(elapsedTime * 38) * 0.18;
    const flameStretch = (isBoost ? 1.85 : 1.0) * flicker;
    this.flameOuter.scale.set(flameStretch, isBoost ? 1.25 : 1, isBoost ? 1.25 : 1);
    this.flameInner.scale.set(flameStretch * 0.9, 1, 1);

    this.exhaustTimer -= dt;
    if (this.exhaustTimer <= 0) {
      this.exhaustTimer = isBoost ? 0.05 : 0.14;
      this.particles.spawnSparkles(
        new THREE.Vector3(this.rocketX - 2.2, this.rocketY + (Math.random() - 0.5) * 0.3, 0),
        isBoost ? '#FDE047' : '#FB923C',
        isBoost ? 4 : 2,
      );
    }

    // Scroll space background
    const scrollMult = isBoost ? 2.1 : 1.0;
    for (const s of this.bgStars) {
      s.mesh.position.x -= s.speed * scrollMult * dt;
      if (s.mesh.position.x < -22) {
        s.mesh.position.x = 22;
        s.mesh.position.y = (Math.random() - 0.5) * 18;
      }
    }
    for (const p of this.decorPlanets) {
      p.mesh.position.x -= p.speed * scrollMult * dt;
      p.mesh.rotation.y += dt * 0.25;
      if (p.mesh.position.x < -24) {
        p.mesh.position.x = 26;
      }
    }

    // Pending wave respawn timer
    if (this.wavePendingSpawn) {
      this.waveCooldown -= dt;
      if (this.waveCooldown <= 0) {
        this.wavePendingSpawn = false;
        this.spawnWaveForStep(this.currentStepIndex);
        if (this.needsRespeakPrompt) {
          this.needsRespeakPrompt = false;
          const step = this.getCurrentStep();
          if (step) {
            this.sound.playVoiceClips([getStepPromptClipId(step.id)], step.promptSpeech);
          }
        }
      }
    }

    // Scroll collectible stars
    const waveSpeed = (isBoost ? 8.8 : 4.5) * dt;
    for (const star of this.stars) {
      if (star.collected) continue;
      star.mesh.position.x -= waveSpeed;
      star.mesh.rotation.y += dt * 2.8;
      star.mesh.position.y = star.baseY + Math.sin(elapsedTime * 3.5 + star.mesh.position.x) * 0.22;

      const dist = Math.hypot(star.mesh.position.x - this.rocketX, star.mesh.position.y - this.rocketY);
      if (dist < 1.7) {
        star.collected = true;
        star.mesh.visible = false;
        this.sound.playStar();
        this.particles.spawnSparkles(star.mesh.position.clone(), '#FFD700', 12);
        this.callbacks.onStarsEarned(1);
      }
    }

    // Scroll number planet gates & check collision
    const step = this.getCurrentStep();
    let allPassedLeft = this.gates.length > 0;
    for (const g of this.gates) {
      g.group.position.x -= waveSpeed;
      g.group.position.y = g.baseY + Math.sin(elapsedTime * 2.4 + g.baseY) * 0.2;

      if (g.group.position.x > -12) {
        allPassedLeft = false;
      }

      if (!g.hit && step && !this.completed) {
        const dx = Math.abs(g.group.position.x - this.rocketX);
        const dy = Math.abs(g.group.position.y - this.rocketY);
        if (dx < 2.25 && dy < 1.85) {
          g.hit = true;
          if (g.option.isCorrect) {
            g.state = 'correct';
            this.refreshGateTexture(g);
            this.spinTimer = 1.1;
            this.boostTimer = 0.7;
            this.sound.playCorrect();
            this.sound.playVoiceClips([getStepSuccessClipId(step.id)], step.successSpeech);
            this.particles.spawnConfetti(g.group.position.clone(), 34);
            this.callbacks.onStarsEarned(3);
            this.callbacks.onStepFeedback('correct', g.option.label, step.successSpeech);

            this.solvedCount++;
            this.currentStepIndex++;
            const nextStep = this.getCurrentStep();
            this.callbacks.onStepChanged(
              Math.min(this.currentStepIndex, this.world.steps.length - 1),
              nextStep ?? step,
              this.solvedCount,
              this.world.steps.length,
            );

            // Clear remaining gates and spawn next number (or space trophy) after celebration beat
            this.gates.forEach((other) => {
              if (other !== g) other.group.visible = false;
              other.hit = true;
            });
            this.wavePendingSpawn = true;
            this.waveCooldown = 1.45;
            this.needsRespeakPrompt = nextStep !== null;
          } else {
            g.state = 'wrong';
            this.refreshGateTexture(g);
            g.group.visible = false;
            this.wobbleTimer = 0.65;
            this.sound.playGentleWrong();
            const hint = `Ups, itu ${g.option.spoken}. ${step.retryPromptSpeech}`;
            this.sound.playVoiceClips(
              [getWrongTileClipId(g.option.label), getStepRetryClipId(step.id)],
              hint,
            );
            this.callbacks.onStepFeedback('wrong', g.option.label, hint);
          }
        }
      }
    }

    // If the child flew past all gates without touching the right one, gently send the wave again!
    if (allPassedLeft && !this.wavePendingSpawn && !this.completed && step) {
      this.wavePendingSpawn = true;
      this.waveCooldown = 0.4;
      this.needsRespeakPrompt = true;
    }

    // Final golden Space Trophy!
    if (this.trophyGroup && !this.completed) {
      this.trophyGroup.position.x -= waveSpeed * 0.9;
      this.trophyGroup.rotation.y += dt * 1.8;
      this.trophyGroup.position.y = Math.sin(elapsedTime * 3) * 0.45;

      const dist = Math.hypot(
        this.trophyGroup.position.x - this.rocketX,
        this.trophyGroup.position.y - this.rocketY,
      );
      if (dist < 2.6 || this.trophyGroup.position.x < this.rocketX - 1.5) {
        this.completed = true;
        this.spinTimer = 2.0;
        this.sound.playVictoryFanfare();
        this.sound.playVoiceClips([getWorldVictoryClipId(this.world.id)], this.world.victorySpeech);
        this.particles.spawnConfetti(this.trophyGroup.position.clone(), 60);
        this.callbacks.onStarsEarned(10);
        this.callbacks.onWorldCompleted(this.world);
      }
    }

    // Crisp Side-Scroll 3D Camera!
    const desiredCamPos = new THREE.Vector3(0.6, this.rocketY * 0.22, 16.2);
    camera.position.lerp(desiredCamPos, Math.min(1, dt * 6));
    camera.lookAt(0.6, this.rocketY * 0.12, 0);
  }

  private refreshGateTexture(g: SpaceGate): void {
    const mats = g.cardMesh.material as THREE.MeshStandardMaterial[];
    const oldMap = mats[4].map;
    mats[4].map = createGateBadgeTexture(
      formatLabel(g.option.label, this.letterCase),
      g.option.color,
      g.option.badgeEmoji,
      g.state,
    );
    mats[4].needsUpdate = true;
    oldMap?.dispose();
  }
}
