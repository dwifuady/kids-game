import * as THREE from 'three';
import { SoundEngine } from '../audio/soundEngine';
import {
  getStepPromptClipId,
  getStepRetryClipId,
  getStepSuccessClipId,
  getWorldIntroClipId,
  getWorldVictoryClipId,
  getWrongTileClipId,
} from '../audio/voiceCatalog';
import { InputManager } from '../controls/inputManager';
import type { AvatarConfig, GameMode, LetterCase, ReadingStep, ReadingWorld } from '../types';
import { BlockyAvatar } from './avatar';
import { ObbyWorld, type PlatformBox } from './obbyWorld';
import { ParticleSystem } from './particles';
import { PlaneMiniGame } from './planeMode';
import { RocketMiniGame } from './rocketMode';

export interface EngineCallbacks {
  onStepChanged: (stepIndex: number, step: ReadingStep | null, solvedCount: number, totalSteps: number) => void;
  onStarsEarned: (delta: number) => void;
  onStepFeedback: (kind: 'correct' | 'wrong', label: string, message: string) => void;
  onWorldCompleted: (world: ReadingWorld) => void;
}

export class RobloxReadingEngine {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly avatar: BlockyAvatar;
  private readonly particles = new ParticleSystem();
  private readonly sound: SoundEngine;
  private readonly input: InputManager;
  private readonly callbacks: EngineCallbacks;

  private obby: ObbyWorld | null = null;
  private rocketGame: RocketMiniGame | null = null;
  private planeGame: PlaneMiniGame | null = null;
  private activeMode: GameMode = 'obby';
  private currentWorld: ReadingWorld | null = null;
  private avatarConfig: AvatarConfig;

  // Physics state
  private readonly velocity = new THREE.Vector3();
  private grounded = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private cameraYaw = 0;
  private cameraPitch = 0.46;
  private cameraDistance = 10.6;
  private lastSpokenStep = -1;
  private activeCheckpointIndex = 0;
  private readonly solvedSteps = new Set<number>();
  private worldCompleted = false;
  private wrongCooldown = 0;
  private bounceCooldown = 0;

  private animFrameId = 0;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private paused = false;
  private contextLost = false;
  private readonly isTouchDevice: boolean;
  private readonly sunLight: THREE.DirectionalLight;

  constructor(
    container: HTMLElement,
    sound: SoundEngine,
    input: InputManager,
    initialAvatar: AvatarConfig,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.sound = sound;
    this.input = input;
    this.callbacks = callbacks;
    this.avatarConfig = { ...initialAvatar };
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);

    // Tablet & mobile friendly WebGL renderer (prevents Mali/Huawei GPU VRAM OOM crashes!)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isTouchDevice || window.devicePixelRatio < 2,
      powerPreference: this.isTouchDevice ? 'default' : 'high-performance',
    });
    const maxDpr = this.isTouchDevice ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.isTouchDevice ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Scene & cheerful sky
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7AD7F0');
    this.scene.fog = new THREE.Fog('#B8ECFF', 34, 98);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      54,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      180,
    );

    // Bright sunny Roblox lighting
    const hemiLight = new THREE.HemisphereLight('#FFFFFF', '#9AE6B4', 1.15);
    this.scene.add(hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFFBE6', 1.35);
    this.sunLight.position.set(18, 32, 16);
    this.sunLight.castShadow = true;
    const shadowSize = this.isTouchDevice ? 512 : 1024;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

    // Avatar + Pet + Particles
    this.avatar = new BlockyAvatar(initialAvatar);
    this.scene.add(this.avatar.group);
    this.scene.add(this.avatar.petGroup);
    this.scene.add(this.particles.group);

    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  public getCanvasElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public loadWorld(world: ReadingWorld, letterCase: LetterCase, speakIntro = true): void {
    this.currentWorld = world;
    this.activeMode = world.mode;
    this.solvedSteps.clear();
    this.worldCompleted = false;
    this.activeCheckpointIndex = 0;
    this.lastSpokenStep = -1;
    this.wrongCooldown = 0;
    this.cameraYaw = 0;
    this.cameraPitch = 0.46;
    this.cameraDistance = 10.6;

    if (this.obby) {
      this.scene.remove(this.obby.group);
      this.obby.dispose();
      this.obby = null;
    }
    if (this.rocketGame) {
      this.scene.remove(this.rocketGame.group);
      this.rocketGame.dispose();
      this.rocketGame = null;
    }
    if (this.planeGame) {
      this.scene.remove(this.planeGame.group);
      this.planeGame.dispose();
      this.planeGame = null;
    }
    this.particles.clear();

    this.scene.background = new THREE.Color(world.skyTop);
    this.scene.fog =
      world.mode === 'rocket'
        ? new THREE.Fog(world.skyBottom, 45, 130)
        : world.mode === 'plane'
          ? new THREE.Fog(world.skyBottom, 48, 165)
          : new THREE.Fog(world.skyBottom, 36, 102);

    const isObby = world.mode === 'obby';
    this.avatar.group.visible = isObby;
    this.avatar.petGroup.visible = isObby;
    // Skip shadow-map pass in Rocket & Plane sky modes (saves GPU VRAM & frame time on tablets)
    this.sunLight.castShadow = isObby;
    this.renderer.shadowMap.enabled = isObby;

    if (world.mode === 'rocket') {
      this.rocketGame = new RocketMiniGame(world, letterCase, this.sound, this.particles, this.callbacks);
      this.scene.add(this.rocketGame.group);
      this.camera.position.set(0.6, 0, 16.2);
      this.camera.lookAt(0.6, 0, 0);
    } else if (world.mode === 'plane') {
      this.planeGame = new PlaneMiniGame(
        world,
        letterCase,
        this.avatarConfig,
        this.sound,
        this.particles,
        this.callbacks,
      );
      this.scene.add(this.planeGame.group);
      this.camera.position.set(0, 6.1, 10.2);
      this.camera.lookAt(0, 4.0, -14);
    } else {
      this.obby = new ObbyWorld(world, letterCase);
      this.scene.add(this.obby.group);

      // Place player on Start Spawn Pad facing forward (-Z)
      this.avatar.group.position.set(0, 0.35, 2.5);
      this.avatar.group.rotation.y = Math.PI;
      this.avatar.petGroup.position.set(1.2, 2.4, 2.5);
      this.velocity.set(0, 0, 0);
      this.grounded = true;
    }

    const firstStep = world.steps[0] ?? null;
    this.callbacks.onStepChanged(0, firstStep, 0, world.steps.length);

    // Gently preload only intro + first 2 steps so tablets don't hit simultaneous decode memory spikes
    const initialClipIds: string[] = [getWorldIntroClipId(world.id)];
    for (const s of world.steps.slice(0, 2)) {
      initialClipIds.push(getStepPromptClipId(s.id), getStepSuccessClipId(s.id));
    }
    this.sound.preloadClips(initialClipIds);

    if (speakIntro && firstStep) {
      this.lastSpokenStep = 0;
      this.sound.playVoiceClips(
        [getWorldIntroClipId(world.id), getStepPromptClipId(firstStep.id)],
        `${world.introSpeech} ${firstStep.promptSpeech}`,
      );
    }
  }

  public updateAvatarConfig(config: AvatarConfig): void {
    this.avatarConfig = { ...config };
    this.avatar.updateConfig(config);
    this.avatar.triggerCelebrate();
    this.planeGame?.updateAvatarConfig(config);
    if (this.activeMode === 'obby') {
      this.particles.spawnSparkles(this.avatar.group.position.clone().add(new THREE.Vector3(0, 1.5, 0)));
    }
  }

  public setLetterCase(letterCase: LetterCase): void {
    this.obby?.refreshLetterCase(letterCase);
    this.rocketGame?.refreshLetterCase(letterCase);
    this.planeGame?.refreshLetterCase(letterCase);
  }

  public speakCurrentPrompt(): void {
    if (!this.currentWorld) return;
    if (this.worldCompleted) {
      this.sound.playVoiceClips(
        [getWorldVictoryClipId(this.currentWorld.id)],
        this.currentWorld.victorySpeech,
      );
      return;
    }
    const step = this.getActiveStep();
    if (step) {
      this.sound.playVoiceClips([getStepPromptClipId(step.id)], step.promptSpeech);
    }
  }

  public getActiveStep(): ReadingStep | null {
    if (!this.currentWorld) return null;
    if (this.activeMode === 'rocket' && this.rocketGame) {
      return this.rocketGame.getCurrentStep();
    }
    if (this.activeMode === 'plane' && this.planeGame) {
      return this.planeGame.getCurrentStep();
    }
    const idx = Math.min(this.activeCheckpointIndex, this.currentWorld.steps.length - 1);
    return this.currentWorld.steps[idx] ?? null;
  }

  public triggerDance(): void {
    if (this.activeMode === 'rocket' && this.rocketGame) {
      this.rocketGame.triggerCelebrate();
      this.sound.playDanceJingle();
      return;
    }
    if (this.activeMode === 'plane' && this.planeGame) {
      this.planeGame.triggerCelebrate();
      this.sound.playDanceJingle();
      return;
    }
    this.avatar.triggerDance();
    this.sound.playDanceJingle();
    this.particles.spawnConfetti(this.avatar.group.position.clone().add(new THREE.Vector3(0, 1.8, 0)), 14);
  }

  public respawnAtCheckpoint(): void {
    if (this.activeMode === 'rocket' && this.rocketGame) {
      this.rocketGame.resetPosition();
      this.sound.playBounce();
      return;
    }
    if (this.activeMode === 'plane' && this.planeGame) {
      this.planeGame.resetPosition();
      this.sound.playBounce();
      return;
    }
    if (!this.obby) return;
    const spawn = this.obby.getCheckpointSpawn(this.activeCheckpointIndex);
    this.avatar.group.position.copy(spawn);
    this.avatar.group.rotation.y = Math.PI;
    this.cameraYaw = 0;
    this.cameraPitch = 0.46;
    this.velocity.set(0, 2.2, 0);
    this.particles.spawnSparkles(spawn.clone().add(new THREE.Vector3(0, 1.1, 0)), '#60A5FA', 16);
    this.sound.playBounce();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public start(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      this.animFrameId = requestAnimationFrame(tick);
      if (this.contextLost || document.hidden) return;

      const dt = Math.min(0.05, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      this.elapsedTime += dt;

      if (!this.paused) {
        if (this.activeMode === 'rocket' && this.rocketGame) {
          this.rocketGame.update(dt, this.elapsedTime, this.input.sample(), this.camera);
        } else if (this.activeMode === 'plane' && this.planeGame) {
          this.planeGame.update(dt, this.elapsedTime, this.input.sample(), this.camera);
        } else {
          this.stepSimulation(dt);
          this.obby?.update(dt, this.elapsedTime);
          this.updateCamera(dt);
        }
      }
      this.particles.update(dt);
      this.renderer.render(this.scene, this.camera);
    };
    this.animFrameId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.obby?.dispose();
    this.rocketGame?.dispose();
    this.planeGame?.dispose();
    this.particles.dispose();
    this.renderer.dispose();
  }

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.sound.stopVoice();
    } else {
      this.lastTimestamp = performance.now();
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.lastTimestamp = performance.now();
  };

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const maxDpr = this.isTouchDevice ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private stepSimulation(dt: number): void {
    if (!this.obby || !this.currentWorld) return;

    const inp = this.input.sample();
    this.wrongCooldown = Math.max(0, this.wrongCooldown - dt);
    this.bounceCooldown = Math.max(0, this.bounceCooldown - dt);

    // Full 360° Roblox-style free orbit camera (drag anywhere on canvas, no auto-snap fight)
    this.cameraYaw += inp.cameraYawDelta;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + inp.cameraPitchDelta, 0.16, 1.18);
    this.cameraDistance = THREE.MathUtils.clamp(this.cameraDistance + inp.cameraZoomDelta, 6.5, 16.5);

    // Move relative to camera yaw (default yaw = 0 faces -Z)
    const moveSpeed = 7.4;
    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    const worldDirX = inp.moveX * cosY + inp.moveZ * sinY;
    const worldDirZ = -inp.moveX * sinY + inp.moveZ * cosY;

    const targetVx = worldDirX * moveSpeed;
    const targetVz = worldDirZ * moveSpeed;
    const accel = this.grounded ? 14 : 8;
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVx, Math.min(1, dt * accel));
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVz, Math.min(1, dt * accel));

    // Smoothly turn avatar toward movement direction
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (Math.hypot(worldDirX, worldDirZ) > 0.12) {
      const targetAngle = Math.atan2(worldDirX, worldDirZ);
      let diff = targetAngle - this.avatar.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.avatar.group.rotation.y += diff * Math.min(1, dt * 12);
    }

    // Forgiving coyote time & jump buffering
    if (this.grounded) {
      this.coyoteTimer = 0.18;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (inp.jumpPressed) {
      this.jumpBufferTimer = 0.18;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.velocity.y = 10.6;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.sound.playJump();
      this.particles.spawnJumpDust(this.avatar.group.position);
    }

    // Gravity
    this.velocity.y -= 24.5 * dt;
    this.velocity.y = Math.max(-22, this.velocity.y);

    // Apply movement & platform collision
    const pos = this.avatar.group.position;
    const prevY = pos.y;
    pos.x += this.velocity.x * dt;
    pos.z += this.velocity.z * dt;
    pos.y += this.velocity.y * dt;

    // Resolve floor landings
    const playerRadius = 0.45;
    let landedPlatform: PlatformBox | null = null;
    let bestFloorY = -Infinity;

    for (const p of this.obby.platforms) {
      if (!p.active) continue;
      if (p.kind === 'trophy') {
        // Trigger check for Victory Trophy
        if (
          !this.worldCompleted &&
          pos.x + playerRadius >= p.minX &&
          pos.x - playerRadius <= p.maxX &&
          pos.z + playerRadius >= p.minZ &&
          pos.z - playerRadius <= p.maxZ &&
          pos.y <= p.maxY &&
          pos.y + 2.0 >= p.minY
        ) {
          this.handleVictory();
        }
        continue;
      }

      const overlapsXZ =
        pos.x + playerRadius >= p.minX &&
        pos.x - playerRadius <= p.maxX &&
        pos.z + playerRadius >= p.minZ &&
        pos.z - playerRadius <= p.maxZ;

      if (!overlapsXZ) continue;

      // Forgiving auto step-up (0.42 units) so a 4yo never trips on block edges
      const isDescendingOntoTop = prevY >= p.maxY - 0.42 && pos.y <= p.maxY + 0.08 && this.velocity.y <= 0.5;
      if (isDescendingOntoTop && p.maxY > bestFloorY) {
        bestFloorY = p.maxY;
        landedPlatform = p;
      }
    }

    if (landedPlatform) {
      pos.y = bestFloorY;
      this.velocity.y = 0;
      this.grounded = true;
      this.handlePlatformStep(landedPlatform);
    } else {
      this.grounded = false;
    }

    // Collect floating Roblox gold stars
    for (const star of this.obby.stars) {
      if (star.collected) continue;
      // Only collect stars once their parent bridge is visible
      if (!star.mesh.parent?.visible) continue;
      const worldStarPos = new THREE.Vector3();
      star.mesh.getWorldPosition(worldStarPos);
      const dist = pos.clone().add(new THREE.Vector3(0, 1.1, 0)).distanceTo(worldStarPos);
      if (dist < 1.35) {
        star.collected = true;
        star.mesh.visible = false;
        this.sound.playStar();
        this.particles.spawnSparkles(worldStarPos, '#FFD700', 14);
        this.callbacks.onStarsEarned(1);
      }
    }

    // Safe zero-frustration auto respawn if child wanders off an island
    if (pos.y < -4.5) {
      this.respawnAtCheckpoint();
    }

    this.avatar.update(dt, horizSpeed, this.grounded, this.elapsedTime);
  }

  private handlePlatformStep(platform: PlatformBox): void {
    if (!this.currentWorld || !this.obby) return;

    if (platform.kind === 'bounce' && this.bounceCooldown <= 0) {
      this.bounceCooldown = 0.35;
      this.velocity.y = 14.5;
      this.grounded = false;
      this.sound.playBounce();
      this.particles.spawnSparkles(this.avatar.group.position.clone(), '#FFBE0B', 14);
      return;
    }

    if (platform.kind === 'checkpoint' && platform.stepIndex !== undefined) {
      const idx = platform.stepIndex;
      if (idx > this.activeCheckpointIndex) {
        this.activeCheckpointIndex = idx;
        this.sound.playCheckpoint();
        this.particles.spawnSparkles(this.avatar.group.position.clone().add(new THREE.Vector3(0, 1, 0)), '#2ECC71', 12);
      }
      const step = this.currentWorld.steps[idx] ?? null;
      this.callbacks.onStepChanged(idx, step, this.solvedSteps.size, this.currentWorld.steps.length);

      if (step && idx !== this.lastSpokenStep && !this.solvedSteps.has(idx)) {
        this.lastSpokenStep = idx;
        this.sound.playVoiceClips([getStepPromptClipId(step.id)], step.promptSpeech);
      }
      return;
    }

    if (platform.kind === 'choice' && platform.stepIndex !== undefined && platform.tileOption) {
      const idx = platform.stepIndex;
      const step = this.currentWorld.steps[idx];
      if (!step) return;

      if (platform.tileOption.isCorrect) {
        if (!this.solvedSteps.has(idx)) {
          this.solvedSteps.add(idx);
          this.obby.markStepCorrect(idx);
          this.avatar.triggerCelebrate();
          this.sound.playCorrect();
          this.sound.playVoiceClips([getStepSuccessClipId(step.id)], step.successSpeech);
          this.particles.spawnConfetti(this.avatar.group.position.clone().add(new THREE.Vector3(0, 1.8, 0)), 34);
          this.callbacks.onStarsEarned(3);
          this.callbacks.onStepFeedback('correct', platform.tileOption.label, step.successSpeech);

          // Update active checkpoint indicator for UI progress
          this.callbacks.onStepChanged(
            idx,
            step,
            this.solvedSteps.size,
            this.currentWorld.steps.length,
          );
          this.activeCheckpointIndex = Math.max(this.activeCheckpointIndex, idx);
        }
      } else if (this.wrongCooldown <= 0 && !this.solvedSteps.has(idx)) {
        // Gentle educational bounce back to the checkpoint pad
        this.wrongCooldown = 1.25;
        this.obby.markTileWrong(idx, platform.tileOption.id);
        this.sound.playGentleWrong();
        const hint = `Ups, itu ${platform.tileOption.spoken}. ${step.retryPromptSpeech}`;
        this.sound.playVoiceClips(
          [getWrongTileClipId(platform.tileOption.label), getStepRetryClipId(step.id)],
          hint,
        );
        this.callbacks.onStepFeedback('wrong', platform.tileOption.label, hint);

        // Gentle playful hop back toward the safe checkpoint island
        this.velocity.y = 7.4;
        this.velocity.z = 7.2;
        this.velocity.x = -this.avatar.group.position.x * 1.1;
        this.grounded = false;
      }
    }
  }

  private handleVictory(): void {
    if (!this.currentWorld || this.worldCompleted) return;
    this.worldCompleted = true;
    this.avatar.triggerDance();
    this.sound.playVictoryFanfare();
    this.sound.playVoiceClips(
      [getWorldVictoryClipId(this.currentWorld.id)],
      this.currentWorld.victorySpeech,
    );
    this.particles.spawnConfetti(this.avatar.group.position.clone().add(new THREE.Vector3(0, 2.2, 0)), 65);
    this.callbacks.onStarsEarned(10);
    this.callbacks.onWorldCompleted(this.currentWorld);
  }

  private updateCamera(dt: number): void {
    const target = this.avatar.group.position;
    const horizDist = Math.cos(this.cameraPitch) * this.cameraDistance;
    const vertDist = Math.sin(this.cameraPitch) * this.cameraDistance;

    const desiredPos = new THREE.Vector3(
      target.x + Math.sin(this.cameraYaw) * horizDist,
      Math.max(1.2, target.y + 1.6 + vertDist),
      target.z + Math.cos(this.cameraYaw) * horizDist,
    );

    this.camera.position.lerp(desiredPos, Math.min(1, dt * 11));
    const lookTarget = new THREE.Vector3(target.x, target.y + 1.55, target.z);
    this.camera.lookAt(lookTarget);
  }
}
