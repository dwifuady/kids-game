import * as THREE from 'three';

interface PooledParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  active: boolean;
}

const CONFETTI_COLORS = ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#9B5DE5', '#FF924C', '#FFFFFF'];
const MAX_PARTICLES = 96;

/**
 * Zero-allocation pooled 3D particle system.
 * Reuses a fixed pool of meshes and shared MeshBasicMaterials so mobile/tablet GPUs
 * never suffer WebGL shader/material churn or VRAM fragmentation.
 */
export class ParticleSystem {
  public readonly group = new THREE.Group();
  private readonly pool: PooledParticle[] = [];
  private readonly cubeGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  private readonly materialCache = new Map<string, THREE.MeshBasicMaterial>();
  private nextSlot = 0;

  constructor() {
    const defaultMat = this.getMaterial('#FFFFFF');
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const mesh = new THREE.Mesh(this.cubeGeo, defaultMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.pool.push({
        mesh,
        velocity: new THREE.Vector3(),
        spin: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        gravity: 10,
        active: false,
      });
    }
  }

  private getMaterial(color: string): THREE.MeshBasicMaterial {
    let mat = this.materialCache.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this.materialCache.set(color, mat);
    }
    return mat;
  }

  private acquireSlot(): PooledParticle {
    // Prefer an inactive particle; otherwise recycle oldest slot round-robin
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const idx = (this.nextSlot + i) % MAX_PARTICLES;
      if (!this.pool[idx].active) {
        this.nextSlot = (idx + 1) % MAX_PARTICLES;
        return this.pool[idx];
      }
    }
    const slot = this.pool[this.nextSlot];
    this.nextSlot = (this.nextSlot + 1) % MAX_PARTICLES;
    return slot;
  }

  public spawnConfetti(origin: THREE.Vector3, count = 24): void {
    const n = Math.min(count, 36);
    for (let i = 0; i < n; i++) {
      const p = this.acquireSlot();
      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      p.mesh.material = this.getMaterial(color);
      p.mesh.position.copy(origin);
      p.mesh.scale.setScalar(1);
      p.mesh.visible = true;

      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 5;
      p.velocity.set(Math.cos(angle) * speed, 4.5 + Math.random() * 5.2, Math.sin(angle) * speed);
      p.spin.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      p.life = 1.15 + Math.random() * 0.4;
      p.maxLife = p.life;
      p.gravity = 13;
      p.active = true;
    }
  }

  public spawnSparkles(origin: THREE.Vector3, color = '#FFD93D', count = 10): void {
    const n = Math.min(count, 16);
    const mat = this.getMaterial(color);
    for (let i = 0; i < n; i++) {
      const p = this.acquireSlot();
      p.mesh.material = mat;
      p.mesh.position.copy(origin);
      p.mesh.scale.setScalar(0.85);
      p.mesh.visible = true;

      const angle = (i / Math.max(1, n)) * Math.PI * 2;
      const speed = 1.5 + Math.random() * 2.2;
      p.velocity.set(Math.cos(angle) * speed, 1.8 + Math.random() * 2.2, Math.sin(angle) * speed);
      p.spin.set(4, 4, 4);
      p.life = 0.6;
      p.maxLife = 0.6;
      p.gravity = 4.5;
      p.active = true;
    }
  }

  public spawnJumpDust(origin: THREE.Vector3): void {
    const mat = this.getMaterial('#FFFFFF');
    for (let i = 0; i < 6; i++) {
      const p = this.acquireSlot();
      p.mesh.material = mat;
      p.mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.5,
        origin.y + 0.1,
        origin.z + (Math.random() - 0.5) * 0.5,
      );
      p.mesh.scale.setScalar(0.75);
      p.mesh.visible = true;

      p.velocity.set((Math.random() - 0.5) * 2.4, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 2.4);
      p.spin.set(2, 2, 2);
      p.life = 0.36;
      p.maxLife = 0.36;
      p.gravity = 2;
      p.active = true;
    }
  }

  public clear(): void {
    for (const p of this.pool) {
      p.active = false;
      p.life = 0;
      p.mesh.visible = false;
    }
  }

  public update(dt: number): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.velocity.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.y += p.spin.y * dt;
      p.mesh.rotation.z += p.spin.z * dt;
      p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
    }
  }

  public dispose(): void {
    this.cubeGeo.dispose();
    for (const mat of this.materialCache.values()) {
      mat.dispose();
    }
    this.materialCache.clear();
  }
}
