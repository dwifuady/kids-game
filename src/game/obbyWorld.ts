import * as THREE from 'three';
import { formatLabel } from '../curriculum/readingData';
import type { LetterCase, ReadingStep, ReadingWorld, TileOption } from '../types';
import {
  createCheckpointSignTexture,
  createCheckpointTexture,
  createLetterTileTexture,
  createStudTexture,
} from './textures';

export interface PlatformBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  active: boolean;
  kind: 'solid' | 'checkpoint' | 'choice' | 'bridge' | 'bounce' | 'trophy';
  stepIndex?: number;
  tileOption?: TileOption;
  mesh: THREE.Object3D;
}

export interface CollectibleStar {
  id: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  collected: boolean;
  baseY: number;
}

interface ChoiceTileEntry {
  stepIndex: number;
  option: TileOption;
  mesh: THREE.Mesh;
  baseY: number;
  platform: PlatformBox;
  state: 'idle' | 'correct' | 'wrong';
  wobbleTimer: number;
}

interface BridgeEntry {
  stepIndex: number;
  group: THREE.Group;
  platforms: PlatformBox[];
  revealed: boolean;
  revealProgress: number;
  targetY: number;
}

interface SignEntry {
  step: ReadingStep;
  boardMesh: THREE.Mesh;
  accentColor: string;
}

interface CloudEntry {
  group: THREE.Group;
  speed: number;
  baseX: number;
}

export class ObbyWorld {
  public readonly group = new THREE.Group();
  public readonly platforms: PlatformBox[] = [];
  public readonly stars: CollectibleStar[] = [];
  public readonly checkpointPositions: THREE.Vector3[] = [];

  private readonly choiceTiles: ChoiceTileEntry[] = [];
  private readonly bridges: BridgeEntry[] = [];
  private readonly checkpointPads: Array<{ mesh: THREE.Mesh; stepNumber: number; activated: boolean }> = [];
  private readonly signs: SignEntry[] = [];
  private readonly rewardToys: Array<{ stepIndex: number; mesh: THREE.Group; baseY: number; visible: boolean }> = [];
  private readonly clouds: CloudEntry[] = [];
  private trophyMesh: THREE.Group | null = null;
  private world: ReadingWorld;
  private letterCase: LetterCase;

  constructor(world: ReadingWorld, letterCase: LetterCase) {
    this.world = world;
    this.letterCase = letterCase;
    this.buildWorld();
  }

  private addBoxPlatform(
    id: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    kind: PlatformBox['kind'],
    options?: {
      topTexture?: THREE.Texture;
      active?: boolean;
      stepIndex?: number;
      tileOption?: TileOption;
      studScale?: number;
    },
  ): { mesh: THREE.Mesh; platform: PlatformBox } {
    const studScale = options?.studScale ?? 0.5;
    const repeatX = Math.max(1, Math.round(w * studScale));
    const repeatZ = Math.max(1, Math.round(d * studScale));
    const sideMat = new THREE.MeshStandardMaterial({ color, roughness: 0.42 });
    const topMat = options?.topTexture
      ? new THREE.MeshStandardMaterial({ map: options.topTexture, roughness: 0.35 })
      : new THREE.MeshStandardMaterial({
          map: createStudTexture(color, repeatX, repeatZ),
          roughness: 0.38,
        });

    const materials = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    this.group.add(mesh);

    const platform: PlatformBox = {
      id,
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      active: options?.active ?? true,
      kind,
      stepIndex: options?.stepIndex,
      tileOption: options?.tileOption,
      mesh,
    };
    this.platforms.push(platform);
    return { mesh, platform };
  }

  private buildWorld(): void {
    const stageSpacing = 17.5;

    // 1. Start Spawn Plaza (seamlessly reaches approach walkway at z = -4.25)
    this.addBoxPlatform('start-plaza', 0, -0.6, 0.15, 11.5, 1.2, 9.3, '#58CC02', 'solid');
    this.addBlockyTree(4.9, 0, 3.6);
    this.addFlowerCluster(-4.2, 0, 2.8);
    this.addFlowerCluster(4.1, 0, 0.5);

    // Classic glowing spawn pad at z = 2.5
    const spawnPadTex = createCheckpointTexture(0, true);
    this.addBoxPlatform('spawn-pad', 0, 0.08, 2.5, 2.4, 0.16, 2.4, '#2ECC71', 'solid', {
      topTexture: spawnPadTex,
    });

    // Build each reading step stage along -Z
    this.world.steps.forEach((step, idx) => {
      const stageBaseZ = -idx * stageSpacing;
      const checkpointZ = idx === 0 ? -1.5 : stageBaseZ;

      if (idx > 0) {
        // Checkpoint Island
        const islandColors = ['#58CC02', '#4ECDC4', '#74C69D', '#52B788', '#68D391', '#48CAE4'];
        const color = islandColors[idx % islandColors.length];
        this.addBoxPlatform(`island-${idx}`, 0, -0.6, checkpointZ, 11.5, 1.2, 6.2, color, 'solid');
        // Place tree on the OPPOSITE side from the checkpoint sign so it never blocks the sign!
        this.addBlockyTree(idx % 2 === 0 ? 4.9 : -4.9, 0, checkpointZ + 1.7);
        this.addFlowerCluster(idx % 2 === 0 ? -4.3 : 4.3, 0, checkpointZ + 1.8);
      }

      // Checkpoint Pad
      const padTex = createCheckpointTexture(idx + 1, idx === 0);
      const { mesh: padMesh } = this.addBoxPlatform(
        `cp-pad-${idx}`,
        0,
        0.08,
        checkpointZ,
        2.3,
        0.16,
        2.3,
        idx === 0 ? '#2ECC71' : '#3B82F6',
        'checkpoint',
        { topTexture: padTex, stepIndex: idx },
      );
      this.checkpointPads.push({ mesh: padMesh, stepNumber: idx + 1, activated: idx === 0 });
      this.checkpointPositions.push(new THREE.Vector3(0, 0.35, checkpointZ));

      // Giant 3D Picture Signpost at checkpoint
      this.addCheckpointSign(step, idx % 2 === 0 ? -4.6 : 4.6, checkpointZ - 1.2);

      // Choice Tiles Row ahead of checkpoint (super generous size & tiny easy gap!)
      const tilesZ = checkpointZ - 5.4;
      const count = step.options.length;
      const tileW = 3.5;
      const tileD = 3.5;
      const spacing = count === 2 ? 4.6 : 4.2;
      const startX = -((count - 1) * spacing) / 2;

      // Easy connector walkway from checkpoint edge so 4yo can walk OR jump cleanly
      this.addBoxPlatform(
        `approach-${idx}`,
        0,
        -0.38,
        checkpointZ - 3.3,
        count * spacing + 0.6,
        0.5,
        1.1,
        '#FDE68A',
        'solid',
      );

      step.options.forEach((opt, optIdx) => {
        const tx = startX + optIdx * spacing;
        const formatted = formatLabel(opt.label, this.letterCase);
        const topTex = createLetterTileTexture(formatted, opt.color, 'idle');
        const { mesh, platform } = this.addBoxPlatform(
          `choice-${idx}-${optIdx}`,
          tx,
          -0.42,
          tilesZ,
          tileW,
          0.84,
          tileD,
          opt.color,
          'choice',
          {
            topTexture: topTex,
            stepIndex: idx,
            tileOption: opt,
          },
        );

        this.choiceTiles.push({
          stepIndex: idx,
          option: opt,
          mesh,
          baseY: -0.42,
          platform,
          state: 'idle',
          wobbleTimer: 0,
        });
      });

      // Rainbow Bridge that rises up when the child steps on the correct letter/syllable!
      const bridgeStartZ = tilesZ - tileD / 2 - 0.1;
      const nextIslandFrontZ =
        idx < this.world.steps.length - 1
          ? -(idx + 1) * stageSpacing + 3.1
          : -(this.world.steps.length) * stageSpacing + 4.5;
      const bridgeLength = Math.max(4, bridgeStartZ - nextIslandFrontZ);
      const bridgeCenterZ = bridgeStartZ - bridgeLength / 2;

      this.buildRainbowBridge(idx, bridgeCenterZ, bridgeLength, count * spacing + 1.4);

      // Optional cute 3D reward toy waiting on the next checkpoint side
      if (step.rewardModel) {
        const rewardZ =
          idx < this.world.steps.length - 1 ? -(idx + 1) * stageSpacing : -(this.world.steps.length) * stageSpacing + 1.5;
        const toy = this.createRewardToy(step.rewardModel);
        const sideX = idx % 2 === 0 ? 3.8 : -3.8;
        toy.position.set(sideX, 1.2, rewardZ + 1.4);
        toy.visible = false;
        this.group.add(toy);
        this.rewardToys.push({ stepIndex: idx, mesh: toy, baseY: 1.2, visible: false });
      }
    });

    // 2. Grand Victory Island at the end!
    const victoryZ = -this.world.steps.length * stageSpacing - 1.0;
    this.addBoxPlatform('victory-plaza', 0, -0.6, victoryZ, 13, 1.2, 11, '#FFD166', 'solid');
    this.checkpointPositions.push(new THREE.Vector3(0, 0.35, victoryZ + 3.2));

    // Rainbow Finish Arch
    this.buildRainbowArch(0, 0, victoryZ + 2.8);

    // Rotating Golden Trophy in center of Victory Island
    this.buildVictoryTrophy(0, 0, victoryZ - 1.4);

    // Fun neon bounce pads on left & right of Victory Island!
    this.addBouncePad(-4.2, victoryZ - 1.0, 'victory-bounce-l');
    this.addBouncePad(4.2, victoryZ - 1.0, 'victory-bounce-r');

    // Decorative blocky clouds & floating background islands
    this.buildSkyDecor(victoryZ);
  }

  private buildRainbowBridge(stepIndex: number, centerZ: number, length: number, entryWidth: number): void {
    const bridgeGroup = new THREE.Group();
    const rainbow = ['#FF595E', '#FF924C', '#FFCA3A', '#8AC926', '#1982C4', '#9B5DE5'];
    const segments = 5;
    const segLen = length / segments;
    const startZ = centerZ + length / 2 - segLen / 2;
    const bridgePlatforms: PlatformBox[] = [];

    for (let s = 0; s < segments; s++) {
      const sz = startZ - s * segLen;
      const color = rainbow[s % rainbow.length];
      // First segment spans all choice tiles so walking forward from ANY correct tile stays safe!
      const segWidth = s === 0 ? Math.max(5.6, entryWidth) : 4.8;
      const topMat = new THREE.MeshStandardMaterial({
        map: createStudTexture(color, Math.max(3, Math.round(segWidth * 0.5)), 1),
        roughness: 0.35,
      });
      const sideMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4 });
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(segWidth, 0.5, segLen + 0.16),
        [sideMat, sideMat, topMat, sideMat, sideMat, sideMat],
      );
      mesh.position.set(0, -0.25, sz);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      bridgeGroup.add(mesh);

      const platform: PlatformBox = {
        id: `bridge-${stepIndex}-${s}`,
        minX: -segWidth / 2,
        maxX: segWidth / 2,
        minY: -0.5,
        maxY: 0,
        minZ: sz - (segLen + 0.16) / 2,
        maxZ: sz + (segLen + 0.16) / 2,
        active: false,
        kind: 'bridge',
        stepIndex,
        mesh,
      };
      this.platforms.push(platform);
      bridgePlatforms.push(platform);

      // Put shiny collectible Roblox stars along the rainbow bridge
      if (s === 1 || s === 3) {
        this.addCollectibleStar(`star-${stepIndex}-${s}`, 0, 1.05, sz, bridgeGroup);
      }
    }

    // Start hidden below until answered right
    bridgeGroup.position.y = -4.5;
    bridgeGroup.visible = false;
    this.group.add(bridgeGroup);

    this.bridges.push({
      stepIndex,
      group: bridgeGroup,
      platforms: bridgePlatforms,
      revealed: false,
      revealProgress: 0,
      targetY: 0,
    });
  }

  private addCollectibleStar(id: string, x: number, y: number, z: number, parent: THREE.Object3D): void {
    const starGroup = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#FFD700',
      emissive: '#F59E0B',
      emissiveIntensity: 0.35,
      metalness: 0.4,
      roughness: 0.2,
    });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), goldMat);
    const ring = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.16), goldMat);
    ring.rotation.z = Math.PI / 4;
    starGroup.add(core, ring);
    starGroup.position.set(x, y, z);
    parent.add(starGroup);

    this.stars.push({
      id,
      mesh: starGroup,
      position: new THREE.Vector3(x, y, z),
      collected: false,
      baseY: y,
    });
  }

  private addBouncePad(x: number, z: number, id: string): void {
    const { mesh } = this.addBoxPlatform(id, x, 0.12, z, 2.2, 0.24, 2.2, '#FF006E', 'bounce');
    const ring = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.08, 1.5),
      new THREE.MeshStandardMaterial({ color: '#FFBE0B', emissive: '#FFBE0B', emissiveIntensity: 0.35 }),
    );
    ring.position.y = 0.15;
    mesh.add(ring);
  }

  private addCheckpointSign(step: ReadingStep, x: number, z: number): void {
    const postGroup = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: '#8D5524', roughness: 0.6 });
    // Place wooden post behind the board and stop cleanly below its front face so it never clips the text
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 0.24), postMat);
    post.position.set(0, 1.1, -0.18);
    post.castShadow = true;

    const topLabel = this.getSignSubtitle(step);
    const tex = createCheckpointSignTexture(step.emoji, topLabel, this.world.accentColor);
    const boardMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 });
    const backMat = new THREE.MeshStandardMaterial({ color: this.world.accentColor, roughness: 0.45 });
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 2.0, 0.16),
      [backMat, backMat, backMat, backMat, boardMat, backMat],
    );
    board.position.set(0, 2.75, 0.02);
    board.castShadow = true;

    postGroup.add(post, board);
    postGroup.position.set(x, 0, z);
    postGroup.rotation.y = x < 0 ? 0.36 : -0.36;
    this.group.add(postGroup);

    this.signs.push({ step, boardMesh: board, accentColor: this.world.accentColor });
  }

  private getSignSubtitle(step: ReadingStep): string {
    if (step.wordParts && step.activePartIndex !== undefined) {
      return step.wordParts
        .map((part, i) => (i < step.activePartIndex! ? formatLabel(part, this.letterCase) : i === step.activePartIndex ? '❓' : '__'))
        .join(' + ');
    }
    return formatLabel(step.word, this.letterCase);
  }

  private buildRainbowArch(x: number, y: number, z: number): void {
    const archGroup = new THREE.Group();
    const colors = ['#FF595E', '#FF924C', '#FFCA3A', '#8AC926', '#1982C4', '#9B5DE5'];
    colors.forEach((color, idx) => {
      const radius = 5.4 - idx * 0.42;
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.3 });
      const pieces = 11;
      for (let p = 0; p <= pieces; p++) {
        const angle = (p / pieces) * Math.PI;
        const block = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.65), mat);
        block.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
        block.rotation.z = angle;
        archGroup.add(block);
      }
    });
    archGroup.position.set(x, y, z);
    this.group.add(archGroup);
  }

  private buildVictoryTrophy(x: number, y: number, z: number): void {
    const trophy = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({
      color: '#FFD700',
      emissive: '#D97706',
      emissiveIntensity: 0.3,
      metalness: 0.45,
      roughness: 0.2,
    });
    const baseMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.4 });

    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 1.6), baseMat);
    pedestal.position.y = 0.25;
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 0.45), gold);
    stem.position.y = 0.9;
    const cup = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 1.3), gold);
    cup.position.y = 1.85;
    const leftHandle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.28), gold);
    leftHandle.position.set(-0.82, 1.9, 0);
    const rightHandle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.28), gold);
    rightHandle.position.set(0.82, 1.9, 0);

    trophy.add(pedestal, stem, cup, leftHandle, rightHandle);
    trophy.position.set(x, y + 0.1, z);
    this.group.add(trophy);
    this.trophyMesh = trophy;

    // Collision trigger box for touching the trophy
    this.platforms.push({
      id: 'victory-trophy',
      minX: x - 1.6,
      maxX: x + 1.6,
      minY: y,
      maxY: y + 3.0,
      minZ: z - 1.6,
      maxZ: z + 1.6,
      active: true,
      kind: 'trophy',
      mesh: trophy,
    });
  }

  private createRewardToy(kind: NonNullable<ReadingStep['rewardModel']>): THREE.Group {
    const toy = new THREE.Group();
    if (kind === 'ball') {
      const mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.7, 1),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.3 }),
      );
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 0.28, 0.28),
        new THREE.MeshStandardMaterial({ color: '#1E293B' }),
      );
      toy.add(mesh, band);
    } else if (kind === 'apple') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.9, 0.95),
        new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.3 }),
      );
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.16, 0.22),
        new THREE.MeshStandardMaterial({ color: '#22C55E' }),
      );
      leaf.position.set(0.18, 0.56, 0);
      leaf.rotation.z = 0.35;
      toy.add(body, leaf);
    } else if (kind === 'book') {
      const cover = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 1.2, 0.3),
        new THREE.MeshStandardMaterial({ color: '#3B82F6', roughness: 0.35 }),
      );
      const pages = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 1.12, 0.24),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF' }),
      );
      pages.position.x = 0.06;
      toy.add(cover, pages);
    } else if (kind === 'fish') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.65, 0.45),
        new THREE.MeshStandardMaterial({ color: '#06B6D4', roughness: 0.3 }),
      );
      const tail = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.55, 0.2),
        new THREE.MeshStandardMaterial({ color: '#F97316' }),
      );
      tail.position.x = -0.7;
      toy.add(body, tail);
    } else if (kind === 'cow') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 0.72, 0.72),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 }),
      );
      const spot = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.45, 0.75),
        new THREE.MeshStandardMaterial({ color: '#1E293B' }),
      );
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.55, 0.55),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF' }),
      );
      head.position.set(0.75, 0.2, 0);
      toy.add(body, spot, head);
    } else if (kind === 'duck') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.65, 0.7),
        new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.35 }),
      );
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.52, 0.52),
        new THREE.MeshStandardMaterial({ color: '#FACC15' }),
      );
      head.position.set(0.45, 0.48, 0);
      const beak = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.16, 0.3),
        new THREE.MeshStandardMaterial({ color: '#F97316' }),
      );
      beak.position.set(0.78, 0.44, 0);
      toy.add(body, head, beak);
    } else {
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshStandardMaterial({ color: '#FFD700', emissive: '#F59E0B', emissiveIntensity: 0.3 }),
      );
      toy.add(star);
    }
    return toy;
  }

  private addBlockyTree(x: number, y: number, z: number): void {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 2.0, 0.65),
      new THREE.MeshStandardMaterial({ color: '#8B5A2B', roughness: 0.7 }),
    );
    trunk.position.y = 1.0;
    trunk.castShadow = true;

    const leafMat = new THREE.MeshStandardMaterial({
      map: createStudTexture('#2ECC71', 2, 2),
      roughness: 0.45,
    });
    const canopy1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.3, 2.1), leafMat);
    canopy1.position.y = 2.4;
    canopy1.castShadow = true;
    const canopy2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.4), leafMat);
    canopy2.position.y = 3.35;
    canopy2.castShadow = true;

    tree.add(trunk, canopy1, canopy2);
    tree.position.set(x, y, z);
    this.group.add(tree);
  }

  private addFlowerCluster(x: number, y: number, z: number): void {
    const colors = ['#FF595E', '#FFCA3A', '#FF758F', '#A78BFA'];
    for (let i = 0; i < 3; i++) {
      const stem = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.35, 0.1),
        new THREE.MeshStandardMaterial({ color: '#16A34A' }),
      );
      const petal = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.18, 0.28),
        new THREE.MeshStandardMaterial({ color: colors[(Math.abs(Math.round(x + z)) + i) % colors.length] }),
      );
      const ox = (i - 1) * 0.42;
      const oz = (i % 2) * 0.32;
      stem.position.set(x + ox, y + 0.18, z + oz);
      petal.position.set(x + ox, y + 0.4, z + oz);
      this.group.add(stem, petal);
    }
  }

  private buildSkyDecor(endZ: number): void {
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.85 });
    for (let i = 0; i < 16; i++) {
      const cloud = new THREE.Group();
      const main = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.4, 3.2), cloudMat);
      const puffL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 2.4), cloudMat);
      puffL.position.set(-2.4, 0.35, 0.3);
      const puffR = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.0, 2.2), cloudMat);
      puffR.position.set(2.5, 0.25, -0.2);
      cloud.add(main, puffL, puffR);

      const cx = (i % 2 === 0 ? -1 : 1) * (10 + (i % 4) * 5);
      const cy = 11 + (i % 3) * 3.5;
      const cz = 8 - (i / 15) * (Math.abs(endZ) + 25);
      cloud.position.set(cx, cy, cz);
      this.group.add(cloud);
      this.clouds.push({ group: cloud, speed: 0.4 + (i % 3) * 0.25, baseX: cx });
    }

    // Distant floating pastel islands to give rich Roblox world depth
    const pastelColors = ['#A0E7E5', '#B4F8C8', '#FBE7C6', '#FFAEBC'];
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const island = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 1.8, 5.5),
        new THREE.MeshStandardMaterial({ color: pastelColors[i % pastelColors.length], roughness: 0.5 }),
      );
      island.position.set(side * (16 + (i % 3) * 4), -4 - (i % 3) * 2.5, -i * 16);
      this.group.add(island);
    }
  }

  public markStepCorrect(stepIndex: number): void {
    // Highlight the right tile & reveal the rainbow bridge
    for (const tile of this.choiceTiles) {
      if (tile.stepIndex !== stepIndex) continue;
      if (tile.option.isCorrect) {
        tile.state = 'correct';
        this.refreshTileTexture(tile);
      }
    }

    const bridge = this.bridges.find((b) => b.stepIndex === stepIndex);
    if (bridge && !bridge.revealed) {
      bridge.revealed = true;
      bridge.group.visible = true;
      bridge.platforms.forEach((p) => {
        p.active = true;
      });
    }

    const toy = this.rewardToys.find((t) => t.stepIndex === stepIndex);
    if (toy) {
      toy.visible = true;
      toy.mesh.visible = true;
    }

    // Activate next checkpoint pad visually
    const nextPad = this.checkpointPads[stepIndex + 1];
    if (nextPad && !nextPad.activated) {
      nextPad.activated = true;
      const mats = nextPad.mesh.material as THREE.MeshStandardMaterial[];
      mats[2].map = createCheckpointTexture(nextPad.stepNumber, true);
      mats[2].needsUpdate = true;
    }
  }

  public markTileWrong(stepIndex: number, optionId: string): void {
    const tile = this.choiceTiles.find((t) => t.stepIndex === stepIndex && t.option.id === optionId);
    if (!tile) return;
    tile.state = 'wrong';
    tile.wobbleTimer = 0.7;
    this.refreshTileTexture(tile);
  }

  public refreshLetterCase(nextCase: LetterCase): void {
    this.letterCase = nextCase;
    for (const tile of this.choiceTiles) {
      this.refreshTileTexture(tile);
    }
    for (const sign of this.signs) {
      const mats = sign.boardMesh.material as THREE.MeshStandardMaterial[];
      const oldMap = mats[4].map;
      mats[4].map = createCheckpointSignTexture(sign.step.emoji, this.getSignSubtitle(sign.step), sign.accentColor);
      mats[4].needsUpdate = true;
      oldMap?.dispose();
    }
  }

  private refreshTileTexture(tile: ChoiceTileEntry): void {
    const mats = tile.mesh.material as THREE.MeshStandardMaterial[];
    const oldMap = mats[2].map;
    mats[2].map = createLetterTileTexture(
      formatLabel(tile.option.label, this.letterCase),
      tile.option.color,
      tile.state,
    );
    mats[2].needsUpdate = true;
    oldMap?.dispose();
  }

  public getCheckpointSpawn(stepIndex: number): THREE.Vector3 {
    const clamped = Math.max(0, Math.min(stepIndex, this.checkpointPositions.length - 1));
    return this.checkpointPositions[clamped].clone();
  }

  public update(dt: number, elapsedTime: number): void {
    // Animate revealed rainbow bridges popping up smoothly
    for (const bridge of this.bridges) {
      if (bridge.revealed && bridge.revealProgress < 1) {
        bridge.revealProgress = Math.min(1, bridge.revealProgress + dt * 2.6);
        // Overshoot elastic ease-out feel
        const t = bridge.revealProgress;
        const eased = 1 - Math.pow(1 - t, 3);
        bridge.group.position.y = THREE.MathUtils.lerp(-4.5, bridge.targetY, eased);
      }
    }

    // Animate choice tiles (gentle wobble when wrong, subtle lift when correct)
    for (const tile of this.choiceTiles) {
      if (tile.wobbleTimer > 0) {
        tile.wobbleTimer = Math.max(0, tile.wobbleTimer - dt);
        tile.mesh.rotation.z = Math.sin(tile.wobbleTimer * 28) * 0.14;
        tile.mesh.position.y = tile.baseY - 0.18;
      } else {
        tile.mesh.rotation.z = THREE.MathUtils.lerp(tile.mesh.rotation.z, 0, dt * 8);
        const targetY = tile.state === 'correct' ? tile.baseY + 0.08 : tile.baseY;
        tile.mesh.position.y = THREE.MathUtils.lerp(tile.mesh.position.y, targetY, dt * 8);
      }
    }

    // Spin collectible stars
    for (const star of this.stars) {
      if (star.collected) continue;
      star.mesh.rotation.y += dt * 2.4;
      star.mesh.position.y = star.baseY + Math.sin(elapsedTime * 3.5 + star.position.z) * 0.18;
    }

    // Spin reward toys
    for (const toy of this.rewardToys) {
      if (!toy.visible) continue;
      toy.mesh.rotation.y += dt * 1.6;
      toy.mesh.position.y = toy.baseY + Math.sin(elapsedTime * 3.2) * 0.2;
    }

    // Spin Victory Trophy
    if (this.trophyMesh) {
      this.trophyMesh.rotation.y += dt * 1.4;
    }

    // Drift fluffy blocky clouds
    for (const cloud of this.clouds) {
      cloud.group.position.x = cloud.baseX + Math.sin(elapsedTime * 0.18 * cloud.speed) * 4.5;
    }
  }
}
