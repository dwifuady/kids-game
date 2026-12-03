import * as THREE from 'three';
import type { AvatarConfig, HatStyle } from '../types';
import { clearAndDisposeGroup } from './dispose';
import { createAvatarFaceTexture } from './textures';

export class BlockyAvatar {
  public readonly group = new THREE.Group();
  public readonly petGroup = new THREE.Group();

  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly hatHolder = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();

  private headMesh!: THREE.Mesh;
  private torsoMesh!: THREE.Mesh;
  private leftArmMesh!: THREE.Mesh;
  private rightArmMesh!: THREE.Mesh;
  private leftLegMesh!: THREE.Mesh;
  private rightLegMesh!: THREE.Mesh;

  private petLeftWing!: THREE.Mesh;
  private petRightWing!: THREE.Mesh;

  private walkPhase = 0;
  private danceTimer = 0;
  private celebrateTimer = 0;
  private config: AvatarConfig;

  constructor(initialConfig: AvatarConfig) {
    this.config = { ...initialConfig };
    this.group.add(this.bodyPivot);
    this.buildCharacter();
    this.buildPetBuddy();
  }

  private buildCharacter(): void {
    const skinMat = new THREE.MeshStandardMaterial({ color: this.config.skinColor, roughness: 0.45 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: this.config.shirtColor, roughness: 0.4 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: this.config.pantsColor, roughness: 0.5 });

    // Classic Roblox R6 blocky proportions (total height ~2.2 units)
    // Legs
    const legGeo = new THREE.BoxGeometry(0.42, 0.82, 0.44);
    this.leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
    this.leftLegMesh.position.y = -0.41;
    this.leftLegMesh.castShadow = true;
    this.leftLegPivot.position.set(-0.24, 0.82, 0);
    this.leftLegPivot.add(this.leftLegMesh);

    this.rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
    this.rightLegMesh.position.y = -0.41;
    this.rightLegMesh.castShadow = true;
    this.rightLegPivot.position.set(0.24, 0.82, 0);
    this.rightLegPivot.add(this.rightLegMesh);

    // Torso
    const torsoGeo = new THREE.BoxGeometry(0.94, 0.88, 0.5);
    this.torsoMesh = new THREE.Mesh(torsoGeo, shirtMat);
    this.torsoMesh.position.y = 1.26;
    this.torsoMesh.castShadow = true;

    // Fun cute star badge on the shirt front
    const badgeGeo = new THREE.BoxGeometry(0.32, 0.32, 0.04);
    const badgeMat = new THREE.MeshStandardMaterial({ color: '#FFE066', roughness: 0.3 });
    const badge = new THREE.Mesh(badgeGeo, badgeMat);
    badge.position.set(0, 0.04, 0.25);
    badge.rotation.z = Math.PI / 4;
    this.torsoMesh.add(badge);

    // Arms (shirt sleeve upper + skin hands)
    const armGeo = new THREE.BoxGeometry(0.36, 0.78, 0.38);
    this.leftArmMesh = new THREE.Mesh(armGeo, skinMat);
    this.leftArmMesh.position.y = -0.34;
    this.leftArmMesh.castShadow = true;
    this.leftArmPivot.position.set(-0.68, 1.62, 0);
    this.leftArmPivot.add(this.leftArmMesh);

    this.rightArmMesh = new THREE.Mesh(armGeo, skinMat);
    this.rightArmMesh.position.y = -0.34;
    this.rightArmMesh.castShadow = true;
    this.rightArmPivot.position.set(0.68, 1.62, 0);
    this.rightArmPivot.add(this.rightArmMesh);

    // Head with cute face texture on +Z (front)
    const headGeo = new THREE.BoxGeometry(0.76, 0.72, 0.72);
    const faceTex = createAvatarFaceTexture(this.config.skinColor);
    const headMats = [
      skinMat, // +x
      skinMat, // -x
      skinMat, // +y
      skinMat, // -y
      new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.42 }), // +z front face
      skinMat, // -z back
    ];
    this.headMesh = new THREE.Mesh(headGeo, headMats);
    this.headMesh.castShadow = true;

    this.headGroup.position.set(0, 2.08, 0);
    this.headGroup.add(this.headMesh);
    this.hatHolder.position.set(0, 0.36, 0);
    this.headGroup.add(this.hatHolder);

    this.bodyPivot.add(
      this.leftLegPivot,
      this.rightLegPivot,
      this.torsoMesh,
      this.leftArmPivot,
      this.rightArmPivot,
      this.headGroup,
    );

    this.applyHat(this.config.hat);
  }

  private buildPetBuddy(): void {
    // Cute floating Roblox blocky bee/star buddy that follows the player
    const bodyGeo = new THREE.BoxGeometry(0.46, 0.42, 0.48);
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#FFD93D', roughness: 0.3 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;

    const eyeGeo = new THREE.BoxGeometry(0.08, 0.1, 0.04);
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#1E293B' });
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.1, 0.04, 0.24);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.1, 0.04, 0.24);

    const cheekGeo = new THREE.BoxGeometry(0.08, 0.05, 0.04);
    const cheekMat = new THREE.MeshStandardMaterial({ color: '#FF758F' });
    const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
    leftCheek.position.set(-0.16, -0.05, 0.24);
    const rightCheek = new THREE.Mesh(cheekGeo, cheekMat);
    rightCheek.position.set(0.16, -0.05, 0.24);

    const wingGeo = new THREE.BoxGeometry(0.32, 0.06, 0.22);
    const wingMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.88,
      roughness: 0.2,
    });
    this.petLeftWing = new THREE.Mesh(wingGeo, wingMat);
    this.petLeftWing.position.set(-0.34, 0.12, -0.04);
    this.petRightWing = new THREE.Mesh(wingGeo, wingMat);
    this.petRightWing.position.set(0.34, 0.12, -0.04);

    this.petGroup.add(body, leftEye, rightEye, leftCheek, rightCheek, this.petLeftWing, this.petRightWing);
  }

  public updateConfig(next: AvatarConfig): void {
    this.config = { ...next };

    // Dispose previous materials cleanly to avoid leaks when customizing repeatedly
    const oldMats = new Set<THREE.Material>();
    for (const mesh of [
      this.torsoMesh,
      this.leftLegMesh,
      this.rightLegMesh,
      this.leftArmMesh,
      this.rightArmMesh,
      this.headMesh,
    ]) {
      const m = mesh.material;
      if (Array.isArray(m)) m.forEach((x) => oldMats.add(x));
      else oldMats.add(m);
    }

    const skinMat = new THREE.MeshStandardMaterial({ color: next.skinColor, roughness: 0.45 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: next.shirtColor, roughness: 0.4 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: next.pantsColor, roughness: 0.5 });

    this.torsoMesh.material = shirtMat;
    this.leftLegMesh.material = pantsMat;
    this.rightLegMesh.material = pantsMat;
    this.leftArmMesh.material = skinMat;
    this.rightArmMesh.material = skinMat;

    const faceTex = createAvatarFaceTexture(next.skinColor);
    this.headMesh.material = [
      skinMat,
      skinMat,
      skinMat,
      skinMat,
      new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.42 }),
      skinMat,
    ];

    oldMats.forEach((m) => m.dispose());
    this.applyHat(next.hat);
  }

  private applyHat(hat: HatStyle): void {
    clearAndDisposeGroup(this.hatHolder);

    if (hat === 'none') return;

    if (hat === 'crown') {
      const gold = new THREE.MeshStandardMaterial({ color: '#FFD700', metalness: 0.35, roughness: 0.25 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.72), gold);
      base.position.y = 0.09;
      this.hatHolder.add(base);

      const spikes = [-0.26, 0, 0.26];
      spikes.forEach((x) => {
        const spike = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.18), gold);
        spike.position.set(x, 0.26, 0.26);
        this.hatHolder.add(spike);
      });
      const gem = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, 0.08),
        new THREE.MeshStandardMaterial({ color: '#FF3B6B', emissive: '#550011' }),
      );
      gem.position.set(0, 0.12, 0.38);
      this.hatHolder.add(gem);
    } else if (hat === 'cap') {
      const red = new THREE.MeshStandardMaterial({ color: '#FF4D4D', roughness: 0.4 });
      const white = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 });
      const dome = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.24, 0.76), red);
      dome.position.y = 0.12;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.44), white);
      brim.position.set(0, 0.04, 0.48);
      const button = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.14), white);
      button.position.y = 0.26;
      this.hatHolder.add(dome, brim, button);
    } else if (hat === 'bunny') {
      const white = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 });
      const pink = new THREE.MeshStandardMaterial({ color: '#FF8FAB', roughness: 0.4 });
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.1, 0.2), pink);
      band.position.y = 0.05;
      this.hatHolder.add(band);

      [-0.22, 0.22].forEach((x) => {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.14), white);
        ear.position.set(x, 0.34, 0);
        ear.rotation.z = x < 0 ? 0.14 : -0.14;
        const inner = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.04), pink);
        inner.position.set(0, 0, 0.07);
        ear.add(inner);
        this.hatHolder.add(ear);
      });
    } else if (hat === 'bow') {
      const pink = new THREE.MeshStandardMaterial({ color: '#FF477E', roughness: 0.35 });
      const center = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), pink);
      center.position.set(0, 0.12, 0.1);
      const leftLoop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.14), pink);
      leftLoop.position.set(-0.24, 0.14, 0.08);
      leftLoop.rotation.z = 0.25;
      const rightLoop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.14), pink);
      rightLoop.position.set(0.24, 0.14, 0.08);
      rightLoop.rotation.z = -0.25;
      this.hatHolder.add(center, leftLoop, rightLoop);
    } else if (hat === 'antenna') {
      const silver = new THREE.MeshStandardMaterial({ color: '#CBD5E1', metalness: 0.4, roughness: 0.3 });
      const glow = new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#0284C7',
        emissiveIntensity: 0.7,
      });
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.08), silver);
      stem.position.y = 0.22;
      const orb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), glow);
      orb.position.y = 0.5;
      orb.rotation.set(0.4, 0.4, 0.4);
      this.hatHolder.add(stem, orb);
    }
  }

  public triggerDance(): void {
    this.danceTimer = 2.6;
  }

  public triggerCelebrate(): void {
    this.celebrateTimer = 1.4;
  }

  public update(dt: number, horizontalSpeed: number, grounded: boolean, elapsedTime: number): void {
    const isMoving = horizontalSpeed > 0.35;

    if (this.danceTimer > 0) {
      this.danceTimer = Math.max(0, this.danceTimer - dt);
      const t = elapsedTime * 10;
      this.bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.22;
      this.bodyPivot.rotation.y = Math.sin(t * 0.5) * 0.55;
      this.leftArmPivot.rotation.x = -2.2 + Math.sin(t) * 0.6;
      this.rightArmPivot.rotation.x = -2.2 - Math.sin(t) * 0.6;
      this.leftArmPivot.rotation.z = 0.5;
      this.rightArmPivot.rotation.z = -0.5;
      this.leftLegPivot.rotation.x = Math.sin(t) * 0.4;
      this.rightLegPivot.rotation.x = -Math.sin(t) * 0.4;
    } else if (this.celebrateTimer > 0) {
      this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
      this.bodyPivot.rotation.y += dt * 9;
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsedTime * 12)) * 0.26;
      this.leftArmPivot.rotation.x = -2.6;
      this.rightArmPivot.rotation.x = -2.6;
      this.leftArmPivot.rotation.z = 0.35;
      this.rightArmPivot.rotation.z = -0.35;
    } else if (!grounded) {
      // Classic joyful Roblox jump pose (arms raised!)
      this.bodyPivot.rotation.y *= 0.85;
      this.bodyPivot.position.y = 0;
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, -2.4, dt * 12);
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, -2.4, dt * 12);
      this.leftArmPivot.rotation.z = 0.25;
      this.rightArmPivot.rotation.z = -0.25;
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0.35, dt * 10);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, -0.25, dt * 10);
    } else if (isMoving) {
      this.walkPhase += dt * Math.min(13, 5 + horizontalSpeed * 1.1);
      const swing = Math.sin(this.walkPhase) * 0.78;
      this.bodyPivot.rotation.y *= 0.85;
      this.bodyPivot.position.y = Math.abs(Math.cos(this.walkPhase)) * 0.08;
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = -swing * 0.85;
      this.rightArmPivot.rotation.x = swing * 0.85;
      this.leftArmPivot.rotation.z = 0.08;
      this.rightArmPivot.rotation.z = -0.08;
    } else {
      // Relaxed idle bounce
      this.bodyPivot.rotation.y *= 0.85;
      this.bodyPivot.position.y = Math.sin(elapsedTime * 3) * 0.03;
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0, dt * 10);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, 0, dt * 10);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, 0, dt * 10);
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, 0, dt * 10);
      this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, 0.08, dt * 10);
      this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, -0.08, dt * 10);
    }

    // Update floating pet buddy right beside the avatar
    const offset = new THREE.Vector3(1.15, 2.25 + Math.sin(elapsedTime * 4.5) * 0.22, -0.4);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.group.rotation.y);
    const targetPetPos = this.group.position.clone().add(offset);
    this.petGroup.position.lerp(targetPetPos, Math.min(1, dt * 6));
    this.petGroup.rotation.y = this.group.rotation.y + (this.celebrateTimer > 0 ? elapsedTime * 10 : 0);

    // Flutter pet wings
    const flap = Math.sin(elapsedTime * 22) * 0.45;
    this.petLeftWing.rotation.z = flap;
    this.petRightWing.rotation.z = -flap;
  }
}
