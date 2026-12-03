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
import type { AvatarConfig, LetterCase, ReadingStep, ReadingWorld, TileOption } from '../types';
import type { EngineCallbacks } from './gameEngine';
import { clearAndDisposeGroup, disposeObject3D } from './dispose';
import { ParticleSystem } from './particles';
import { createAvatarFaceTexture, createGateBadgeTexture, createStudTexture } from './textures';

interface SkyGate {
  option: TileOption;
  group: THREE.Group;
  signMesh: THREE.Mesh;
  laneX: number;
  gateZ: number;
  hit: boolean;
  state: 'idle' | 'correct' | 'wrong';
}

interface SkyStar {
  mesh: THREE.Group;
  collected: boolean;
  baseY: number;
}

export class PlaneMiniGame {
  public readonly group = new THREE.Group();

  private readonly world: ReadingWorld;
  private readonly sound: SoundEngine;
  private readonly particles: ParticleSystem;
  private readonly callbacks: EngineCallbacks;
  private letterCase: LetterCase;
  private avatarConfig: AvatarConfig;

  private readonly planeGroup = new THREE.Group();
  private readonly planeModel = new THREE.Group();
  private propeller!: THREE.Group;
  private pilotHeadMesh!: THREE.Mesh;

  private readonly gatesGroup = new THREE.Group();
  private readonly starsGroup = new THREE.Group();
  private readonly clouds: THREE.Group[] = [];
  private readonly balloons: THREE.Group[] = [];

  private gates: SkyGate[] = [];
  private stars: SkyStar[] = [];
  private trophyArch: THREE.Group | null = null;
  private trophyZ = -9999;

  private planeX = 0;
  private planeY = 3.2;
  private planeZ = 0;
  private velX = 0;
  private velY = 0;

  private boostTimer = 0;
  private barrelRollTimer = 0;
  private wobbleTimer = 0;
  private trailTimer = 0;

  private currentStepIndex = 0;
  private solvedCount = 0;
  private completed = false;
  private gateRowZ = -34;
  private pendingNextSpawn = false;
  private spawnDelay = 0;
  private needsRespeak = false;

  constructor(
    world: ReadingWorld,
    letterCase: LetterCase,
    avatarConfig: AvatarConfig,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: EngineCallbacks,
  ) {
    this.world = world;
    this.letterCase = letterCase;
    this.avatarConfig = { ...avatarConfig };
    this.sound = sound;
    this.particles = particles;
    this.callbacks = callbacks;

    this.group.add(this.gatesGroup, this.starsGroup);
    this.buildSkyEnvironment();
    this.buildAirplane();
    this.spawnSkyGateRow(0, -34);
  }

  private buildSkyEnvironment(): void {
    // Sunny sky clouds & cheerful hot air balloons around the flight corridor
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.85 });
    for (let i = 0; i < 28; i++) {
      const cloud = new THREE.Group();
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.5, 3.4), cloudMat);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.2, 2.5), cloudMat);
      c2.position.set(-2.2, 0.45, 0.2);
      const c3 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 2.4), cloudMat);
      c3.position.set(2.3, 0.35, -0.2);
      cloud.add(c1, c2, c3);

      const side = i % 2 === 0 ? -1 : 1;
      cloud.position.set(
        side * (12 + (i % 4) * 5.5),
        -2.5 + (i % 5) * 3.2,
        10 - i * 11,
      );
      this.group.add(cloud);
      this.clouds.push(cloud);
    }

    // Distant floating sunny sea/island floor far below so sky feels grounded & bright
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 1200),
      new THREE.MeshStandardMaterial({ color: '#7DD3FC', roughness: 0.7 }),
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -14, -400);
    this.group.add(sea);

    // Colorful blocky hot air balloons floating off to the sides
    const balloonColors = ['#FF595E', '#FFCA3A', '#8AC926', '#9B5DE5', '#FF924C'];
    for (let i = 0; i < 8; i++) {
      const balloon = new THREE.Group();
      const dome = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 3.0, 2.6),
        new THREE.MeshStandardMaterial({
          map: createStudTexture(balloonColors[i % balloonColors.length], 2, 2),
          roughness: 0.4,
        }),
      );
      const basket = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.85, 1.1),
        new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.6 }),
      );
      basket.position.y = -2.5;
      balloon.add(dome, basket);
      const side = i % 2 === 0 ? -1 : 1;
      balloon.position.set(side * (15 + (i % 3) * 4), 4 + (i % 3) * 3, -18 - i * 32);
      this.group.add(balloon);
      this.balloons.push(balloon);
    }
  }

  private buildAirplane(): void {
    // Classic bright blocky Roblox Propeller Airplane facing -Z!
    const bodyMat = new THREE.MeshStandardMaterial({
      map: createStudTexture('#0EA5E9', 1, 3),
      roughness: 0.35,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      map: createStudTexture('#FACC15', 4, 1),
      roughness: 0.35,
    });
    const redMat = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.35 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.3 });

    // Fuselage
    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.05, 3.3), bodyMat);
    fuselage.castShadow = true;

    // Yellow nose cowl (-Z front)
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 0.65), wingMat);
    nose.position.z = -1.9;

    // Wide chunky Roblox wings with bright red wingtips
    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.28, 1.25), wingMat);
    mainWing.position.set(0, -0.05, -0.35);
    mainWing.castShadow = true;

    const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 1.26), redMat);
    tipL.position.set(-2.65, -0.05, -0.35);
    const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 1.26), redMat);
    tipR.position.set(2.65, -0.05, -0.35);

    // Tail stabilizer & red vertical fin (+Z back)
    const tailWing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, 0.72), wingMat);
    tailWing.position.set(0, 0.12, 1.45);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 0.85), redMat);
    tailFin.position.set(0, 0.68, 1.4);

    // Spinning propeller in front (-Z)
    this.propeller = new THREE.Group();
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.35), redMat);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.1), whiteMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.9, 0.1), whiteMat);
    this.propeller.add(hub, blade1, blade2);
    this.propeller.position.set(0, 0, -2.35);

    // Cute pilot head inside cockpit using the player's own avatar skin color!
    const skinMat = new THREE.MeshStandardMaterial({ color: this.avatarConfig.skinColor, roughness: 0.45 });
    const faceTex = createAvatarFaceTexture(this.avatarConfig.skinColor);
    this.pilotHeadMesh = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.68, 0.68), [
      skinMat,
      skinMat,
      skinMat,
      skinMat,
      skinMat,
      new THREE.MeshStandardMaterial({ map: faceTex }), // facing forward (-Z)
    ]);
    this.pilotHeadMesh.position.set(0, 0.78, 0.15);

    // Pilot goggles band
    const goggleMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.3 });
    const goggleBand = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.72), goggleMat);
    goggleBand.position.set(0, 0.88, 0.15);

    this.planeModel.add(
      fuselage,
      nose,
      mainWing,
      tipL,
      tipR,
      tailWing,
      tailFin,
      this.propeller,
      this.pilotHeadMesh,
      goggleBand,
    );
    this.planeGroup.add(this.planeModel);
    this.planeGroup.position.set(0, this.planeY, 0);
    this.group.add(this.planeGroup);
  }

  public updateAvatarConfig(config: AvatarConfig): void {
    this.avatarConfig = { ...config };
    const prevMats = this.pilotHeadMesh.material;
    if (Array.isArray(prevMats)) {
      new Set(prevMats).forEach((m) => m.dispose());
    }
    const skinMat = new THREE.MeshStandardMaterial({ color: config.skinColor, roughness: 0.45 });
    const faceTex = createAvatarFaceTexture(config.skinColor);
    this.pilotHeadMesh.material = [
      skinMat,
      skinMat,
      skinMat,
      skinMat,
      skinMat,
      new THREE.MeshStandardMaterial({ map: faceTex }),
    ];
  }

  private clearCurrentGates(): void {
    clearAndDisposeGroup(this.gatesGroup);
    clearAndDisposeGroup(this.starsGroup);
    this.gates = [];
    this.stars = [];
  }

  public dispose(): void {
    this.clearCurrentGates();
    disposeObject3D(this.group);
  }

  private spawnSkyGateRow(stepIndex: number, zPos: number): void {
    this.clearCurrentGates();
    this.gateRowZ = zPos;

    const step = this.world.steps[stepIndex];
    if (!step) {
      this.spawnSkyTrophy(zPos);
      return;
    }

    const count = step.options.length;
    const laneXs = count === 2 ? [-4.8, 4.8] : [-6.6, 0, 6.6];

    step.options.forEach((opt, idx) => {
      const gateGroup = new THREE.Group();
      const lx = laneXs[idx % laneXs.length];

      // Giant glowing Roblox Sky Arch to fly straight through!
      const pillarMat = new THREE.MeshStandardMaterial({
        map: createStudTexture(opt.color, 1, 4),
        roughness: 0.35,
      });
      const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.2, 0.65), pillarMat);
      leftPost.position.set(-2.35, 2.8, 0);
      const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.2, 0.65), pillarMat);
      rightPost.position.set(2.35, 2.8, 0);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.65, 0.65), pillarMat);
      topBar.position.set(0, 5.5, 0);
      const bottomBar = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.45, 0.65), pillarMat);
      bottomBar.position.set(0, 0.25, 0);

      // Soft translucent colored flight hoop glow inside the gate
      const glowMat = new THREE.MeshBasicMaterial({
        color: opt.color,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
      });
      const portalGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 4.7), glowMat);
      portalGlow.position.set(0, 2.9, 0);

      // Big crystal-clear Color/Shape Sign mounted cleanly ABOVE the arch so it's readable from far away!
      const formatted = formatLabel(opt.label, this.letterCase);
      const tex = createGateBadgeTexture(formatted, opt.color, opt.badgeEmoji, 'idle');
      const frontMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 });
      const backMat = new THREE.MeshStandardMaterial({ color: opt.color, roughness: 0.4 });
      const signMesh = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 3.1, 0.3),
        [backMat, backMat, backMat, backMat, frontMat, backMat],
      );
      signMesh.position.set(0, 7.35, 0);

      gateGroup.add(leftPost, rightPost, topBar, bottomBar, portalGlow, signMesh);
      gateGroup.position.set(lx, 0.5, zPos);
      this.gatesGroup.add(gateGroup);

      this.gates.push({
        option: opt,
        group: gateGroup,
        signMesh,
        laneX: lx,
        gateZ: zPos,
        hit: false,
        state: 'idle',
      });
    });

    // Spawn 3 shiny collectible sky stars along the path leading to the gates
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#FFD700',
      emissive: '#F59E0B',
      emissiveIntensity: 0.4,
      metalness: 0.4,
      roughness: 0.2,
    });
    for (let s = 0; s < 3; s++) {
      const star = new THREE.Group();
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), goldMat);
      star.add(core);
      const sz = zPos + 18 - s * 4.5;
      const sx = (s - 1) * 2.2;
      star.position.set(sx, 3.2, sz);
      this.starsGroup.add(star);
      this.stars.push({ mesh: star, collected: false, baseY: 3.2 });
    }
  }

  private spawnSkyTrophy(zPos: number): void {
    this.clearCurrentGates();
    this.trophyZ = zPos;

    const arch = new THREE.Group();
    const colors = ['#FF595E', '#FF924C', '#FFCA3A', '#8AC926', '#1982C4', '#9B5DE5'];
    colors.forEach((color, idx) => {
      const radius = 6.2 - idx * 0.45;
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.3 });
      for (let p = 0; p <= 12; p++) {
        const angle = (p / 12) * Math.PI;
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.7), mat);
        b.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
        arch.add(b);
      }
    });

    const gold = new THREE.MeshStandardMaterial({
      color: '#FFD700',
      emissive: '#D97706',
      emissiveIntensity: 0.35,
      metalness: 0.45,
      roughness: 0.2,
    });
    const cup = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, 2.0), gold);
    cup.position.y = 3.2;
    arch.add(cup);

    arch.position.set(0, 0.4, zPos);
    this.gatesGroup.add(arch);
    this.trophyArch = arch;
  }

  public getCurrentStep(): ReadingStep | null {
    return this.world.steps[this.currentStepIndex] ?? null;
  }

  public triggerBoost(): void {
    this.boostTimer = 0.9;
    this.sound.playBoost();
    this.particles.spawnSparkles(new THREE.Vector3(this.planeX, this.planeY, this.planeZ + 2.0), '#FFFFFF', 14);
  }

  public triggerCelebrate(): void {
    this.barrelRollTimer = 1.05;
    this.particles.spawnConfetti(new THREE.Vector3(this.planeX, this.planeY, this.planeZ), 22);
  }

  public resetPosition(): void {
    this.planeX = 0;
    this.planeY = 3.2;
    this.velX = 0;
    this.velY = 0;
    this.particles.spawnSparkles(new THREE.Vector3(this.planeX, this.planeY, this.planeZ), '#60A5FA', 12);
  }

  public refreshLetterCase(nextCase: LetterCase): void {
    this.letterCase = nextCase;
    for (const g of this.gates) {
      const mats = g.signMesh.material as THREE.MeshStandardMaterial[];
      mats[4].map = createGateBadgeTexture(
        formatLabel(g.option.label, this.letterCase),
        g.option.color,
        g.option.badgeEmoji,
        g.state,
      );
      mats[4].needsUpdate = true;
    }
  }

  public update(dt: number, elapsedTime: number, inp: InputState, camera: THREE.PerspectiveCamera): void {
    if (inp.jumpPressed) {
      this.triggerBoost();
    }

    // Spin propeller rapidly!
    this.boostTimer = Math.max(0, this.boostTimer - dt);
    const isBoost = this.boostTimer > 0;
    this.propeller.rotation.z += dt * (isBoost ? 38 : 22);

    // Gentle forward cruise along -Z so a 4-year-old focuses on steering left/right through the sky gates!
    const forwardSpeed = isBoost ? 19.5 : 10.5;
    this.planeZ -= forwardSpeed * dt;

    // Steer left/right and gently up/down via joystick, keyboard, OR touch drag!
    const steerX = THREE.MathUtils.clamp(inp.moveX - inp.cameraYawDelta * 18, -1, 1);
    const steerY = THREE.MathUtils.clamp(-inp.moveZ - inp.cameraPitchDelta * 14, -1, 1);

    this.velX = THREE.MathUtils.lerp(this.velX, steerX * 10.5, Math.min(1, dt * 8));
    this.velY = THREE.MathUtils.lerp(this.velY, steerY * 5.2, Math.min(1, dt * 8));

    this.planeX = THREE.MathUtils.clamp(this.planeX + this.velX * dt, -9.2, 9.2);
    this.planeY = THREE.MathUtils.clamp(this.planeY + this.velY * dt, 1.6, 5.6);

    // Gentle auto-return toward comfortable cruise altitude (3.2) when no vertical input
    if (Math.abs(steerY) < 0.08) {
      this.planeY = THREE.MathUtils.lerp(this.planeY, 3.2, dt * 1.4);
    }

    this.planeGroup.position.set(this.planeX, this.planeY, this.planeZ);

    // Expressive banking roll, pitch, barrel roll celebration, and gentle wobble
    if (this.barrelRollTimer > 0) {
      this.barrelRollTimer = Math.max(0, this.barrelRollTimer - dt);
      this.planeModel.rotation.z += dt * 12.5;
      this.planeModel.rotation.x = THREE.MathUtils.lerp(this.planeModel.rotation.x, 0.12, dt * 8);
    } else if (this.wobbleTimer > 0) {
      this.wobbleTimer = Math.max(0, this.wobbleTimer - dt);
      this.planeModel.rotation.z = Math.sin(this.wobbleTimer * 24) * 0.45;
    } else {
      const targetBank = THREE.MathUtils.clamp(-this.velX * 0.055, -0.52, 0.52);
      const targetPitch = THREE.MathUtils.clamp(this.velY * 0.05, -0.28, 0.28);
      this.planeModel.rotation.z = THREE.MathUtils.lerp(this.planeModel.rotation.z, targetBank, dt * 9);
      this.planeModel.rotation.x = THREE.MathUtils.lerp(this.planeModel.rotation.x, targetPitch, dt * 9);
    }

    // Fluffy white wingtip cloud puffs
    this.trailTimer -= dt;
    if (this.trailTimer <= 0) {
      this.trailTimer = isBoost ? 0.06 : 0.15;
      this.particles.spawnSparkles(
        new THREE.Vector3(this.planeX - 2.4, this.planeY, this.planeZ + 0.5),
        isBoost ? '#FDE047' : '#FFFFFF',
        1,
      );
      this.particles.spawnSparkles(
        new THREE.Vector3(this.planeX + 2.4, this.planeY, this.planeZ + 0.5),
        isBoost ? '#FDE047' : '#FFFFFF',
        1,
      );
    }

    // Recycle clouds & balloons ahead of the airplane infinitely!
    for (const c of this.clouds) {
      if (c.position.z > this.planeZ + 22) {
        c.position.z = this.planeZ - 140 - Math.random() * 60;
      }
    }
    for (const b of this.balloons) {
      b.position.y += Math.sin(elapsedTime * 1.5 + b.position.z) * 0.01;
      if (b.position.z > this.planeZ + 22) {
        b.position.z = this.planeZ - 150 - Math.random() * 80;
      }
    }

    // Collect floating sky stars
    for (const star of this.stars) {
      if (star.collected) continue;
      star.mesh.rotation.y += dt * 2.5;
      star.mesh.position.y = star.baseY + Math.sin(elapsedTime * 3 + star.mesh.position.z) * 0.25;
      const dist = star.mesh.position.distanceTo(this.planeGroup.position);
      if (dist < 2.6) {
        star.collected = true;
        star.mesh.visible = false;
        this.sound.playStar();
        this.particles.spawnSparkles(star.mesh.position.clone(), '#FFD700', 12);
        this.callbacks.onStarsEarned(1);
      }
    }

    // Pending next gate row spawn
    if (this.pendingNextSpawn) {
      this.spawnDelay -= dt;
      if (this.spawnDelay <= 0) {
        this.pendingNextSpawn = false;
        this.spawnSkyGateRow(this.currentStepIndex, this.planeZ - 42);
        if (this.needsRespeak) {
          this.needsRespeak = false;
          const step = this.getCurrentStep();
          if (step) {
            this.sound.playVoiceClips([getStepPromptClipId(step.id)], step.promptSpeech);
          }
        }
      }
    }

    // Check passing through Sky Gates!
    const step = this.getCurrentStep();
    if (step && !this.completed && !this.pendingNextSpawn && this.gates.length > 0) {
      let triggeredAny = false;
      for (const g of this.gates) {
        if (g.hit) continue;
        const dz = Math.abs(this.planeZ - g.gateZ);
        const dx = Math.abs(this.planeX - g.laneX);
        if (dz < 1.9 && dx < 2.65) {
          g.hit = true;
          triggeredAny = true;

          if (g.option.isCorrect) {
            g.state = 'correct';
            this.refreshGateTexture(g);
            this.barrelRollTimer = 1.05;
            this.boostTimer = 0.7;
            this.sound.playCorrect();
            this.sound.playVoiceClips([getStepSuccessClipId(step.id)], step.successSpeech);
            this.particles.spawnConfetti(new THREE.Vector3(this.planeX, this.planeY + 1, this.planeZ - 2), 36);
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

            this.pendingNextSpawn = true;
            this.spawnDelay = 1.2;
            this.needsRespeak = nextStep !== null;
          } else {
            g.state = 'wrong';
            this.refreshGateTexture(g);
            this.wobbleTimer = 0.7;
            this.sound.playGentleWrong();
            const hint = `Ups, itu ${g.option.spoken}. ${step.retryPromptSpeech}`;
            this.sound.playVoiceClips(
              [getWrongTileClipId(g.option.label), getStepRetryClipId(step.id)],
              hint,
            );
            this.callbacks.onStepFeedback('wrong', g.option.label, hint);

            // Spawn the same step cleanly ahead so they can fly into the right color/shape!
            this.pendingNextSpawn = true;
            this.spawnDelay = 1.1;
            this.needsRespeak = false;
          }
          break;
        }
      }

      // If plane flew past the gate row without entering any gate, spawn it again gently ahead!
      if (!triggeredAny && this.planeZ < this.gateRowZ - 4.5) {
        this.pendingNextSpawn = true;
        this.spawnDelay = 0.3;
        this.needsRespeak = true;
      }
    }

    // Final Rainbow Sky Arch & Trophy!
    if (this.trophyArch && !this.completed) {
      if (this.planeZ <= this.trophyZ + 2.0) {
        this.completed = true;
        this.barrelRollTimer = 2.0;
        this.sound.playVictoryFanfare();
        this.sound.playVoiceClips([getWorldVictoryClipId(this.world.id)], this.world.victorySpeech);
        this.particles.spawnConfetti(new THREE.Vector3(this.planeX, this.planeY + 1, this.planeZ - 2), 65);
        this.callbacks.onStarsEarned(10);
        this.callbacks.onWorldCompleted(this.world);
      }
    }

    // Authentic 3rd-Person Chase Camera right behind the airplane!
    const desiredCamPos = new THREE.Vector3(
      this.planeX * 0.72,
      this.planeY + 2.9,
      this.planeZ + 10.2,
    );
    camera.position.lerp(desiredCamPos, Math.min(1, dt * 8));
    camera.lookAt(this.planeX * 0.85, this.planeY + 0.8, this.planeZ - 14);
  }

  private refreshGateTexture(g: SkyGate): void {
    const mats = g.signMesh.material as THREE.MeshStandardMaterial[];
    mats[4].map = createGateBadgeTexture(
      formatLabel(g.option.label, this.letterCase),
      g.option.color,
      g.option.badgeEmoji,
      g.state,
    );
    mats[4].needsUpdate = true;
  }
}
