import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

const CONFETTI_COLORS = ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#9B5DE5', '#FF924C', '#FFFFFF'];

export class ParticleSystem {
  public readonly group = new THREE.Group();
  private readonly particles: Particle[] = [];
  private readonly cubeGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  private readonly puffGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

  public spawnConfetti(origin: THREE.Vector3, count = 28): void {
    for (let i = 0; i < count; i++) {
      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.3 });
      const mesh = new THREE.Mesh(this.cubeGeo, mat);
      mesh.position.copy(origin);

      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 5;
      const velocity = new THREE.Vector3(
        Math.cos(angle) * speed,
        4.5 + Math.random() * 5.5,
        Math.sin(angle) * speed,
      );
      const spin = new THREE.Vector3(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
      );

      this.group.add(mesh);
      this.particles.push({
        mesh,
        velocity,
        spin,
        life: 1.3 + Math.random() * 0.5,
        maxLife: 1.8,
        gravity: 13,
      });
    }
  }

  public spawnSparkles(origin: THREE.Vector3, color = '#FFD93D', count = 14): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.4,
      });
      const mesh = new THREE.Mesh(this.puffGeo, mat);
      mesh.position.copy(origin);

      const angle = (i / count) * Math.PI * 2;
      const speed = 1.8 + Math.random() * 2.5;
      const velocity = new THREE.Vector3(
        Math.cos(angle) * speed,
        2.5 + Math.random() * 2.5,
        Math.sin(angle) * speed,
      );

      this.group.add(mesh);
      this.particles.push({
        mesh,
        velocity,
        spin: new THREE.Vector3(4, 4, 4),
        life: 0.75,
        maxLife: 0.75,
        gravity: 5,
      });
    }
  }

  public spawnJumpDust(origin: THREE.Vector3): void {
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.85 });
      const mesh = new THREE.Mesh(this.puffGeo, mat);
      mesh.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.1, (Math.random() - 0.5) * 0.5));
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 2.4,
        0.8 + Math.random() * 1.2,
        (Math.random() - 0.5) * 2.4,
      );
      this.group.add(mesh);
      this.particles.push({
        mesh,
        velocity,
        spin: new THREE.Vector3(2, 2, 2),
        life: 0.4,
        maxLife: 0.4,
        gravity: 2,
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.velocity.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.y += p.spin.y * dt;
      p.mesh.rotation.z += p.spin.z * dt;
      const scale = Math.max(0.05, p.life / p.maxLife);
      p.mesh.scale.setScalar(scale);
    }
  }
}
