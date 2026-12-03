import * as THREE from 'three';

const studTextureCache = new Map<string, THREE.CanvasTexture>();

function shadeColor(hex: string, percent: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + Math.round(2.55 * percent)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + Math.round(2.55 * percent)));
  const b = Math.min(255, Math.max(0, (num & 0xff) + Math.round(2.55 * percent)));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Generates classic Roblox plastic stud texture tileable across any block.
 */
export function createStudTexture(hexColor: string, repeatX = 1, repeatZ = 1): THREE.CanvasTexture {
  const key = `${hexColor}_${repeatX}_${repeatZ}`;
  const cached = studTextureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base plastic color
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle tile grid seam
  ctx.strokeStyle = shadeColor(hexColor, -10);
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  // Draw 2x2 Roblox circular studs
  const centers = [32, 96];
  for (const cx of centers) {
    for (const cy of centers) {
      // Drop shadow under stud
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 3, 18, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(hexColor, -18);
      ctx.fill();

      // Main raised stud body
      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(hexColor, 8);
      ctx.fill();

      // Top glossy rim highlight
      ctx.beginPath();
      ctx.arc(cx - 2, cy - 2, 13, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(hexColor, 14);
      ctx.fill();

      // Inner stud face
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(hexColor, 5);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatZ);
  texture.anisotropy = 4;

  studTextureCache.set(key, texture);
  return texture;
}

/**
 * Generates crisp, bold, kid-readable Roblox letter/syllable tile top surface.
 */
export function createLetterTileTexture(
  label: string,
  bgColor: string,
  state: 'idle' | 'correct' | 'wrong' = 'idle',
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const frameColor = state === 'correct' ? '#2ECC71' : state === 'wrong' ? '#95A5A6' : bgColor;

  // Outer colorful Roblox plastic border
  ctx.fillStyle = frameColor;
  ctx.fillRect(0, 0, size, size);

  // Corner decorative studs
  const studPos = [42, size - 42];
  for (const sx of studPos) {
    for (const sy of studPos) {
      ctx.beginPath();
      ctx.arc(sx + 2, sy + 3, 20, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(frameColor, -20);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx, sy, 18, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(frameColor, 16);
      ctx.fill();
    }
  }

  // White rounded inner plaque for super high readability
  const pad = 54;
  const r = 46;
  ctx.fillStyle = state === 'correct' ? '#EAFFF2' : '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, r);
  ctx.fill();

  // Inner outline
  ctx.strokeStyle = shadeColor(frameColor, -12);
  ctx.lineWidth = 10;
  ctx.stroke();

  // Big clear rounded letter/syllable
  const fontSize = label.length === 1 ? 260 : label.length === 2 ? 200 : 150;
  ctx.font = `900 ${fontSize}px "Fredoka", "Nunito", "Comic Sans MS", "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Soft drop shadow behind letter
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillText(label, size / 2 + 5, size / 2 + 12);

  // Main letter color
  ctx.fillStyle = state === 'correct' ? '#1E8449' : state === 'wrong' ? '#7F8C8D' : '#1E293B';
  ctx.fillText(label, size / 2, size / 2 + 4);

  if (state === 'correct') {
    ctx.font = '72px sans-serif';
    ctx.fillText('⭐', size - 108, 112);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Generates classic Roblox spawn/checkpoint pad decal.
 */
export function createCheckpointTexture(stepNumber: number, active: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = active ? '#2ECC71' : '#3B82F6';
  ctx.fillRect(0, 0, size, size);

  // Outer white Roblox spawn ring
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 92, 0, Math.PI * 2);
  ctx.stroke();

  // Dashed inner circle
  ctx.lineWidth = 8;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center number or checkmark
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 84px "Fredoka", "Nunito", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(active ? '★' : String(stepNumber), size / 2, size / 2 + 4);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates a cheerful 3D billboard sign for each reading checkpoint.
 */
export function createCheckpointSignTexture(
  emoji: string,
  topText: string,
  accentColor: string,
): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, w, h);

  // White card interior
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(22, 22, w - 44, h - 44, 34);
  ctx.fill();

  // Big picture emoji
  ctx.font = '160px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, w / 2, 148);

  // Word or syllable hint below emoji
  ctx.fillStyle = '#1E293B';
  ctx.font = '900 68px "Fredoka", "Nunito", sans-serif';
  ctx.fillText(topText, w / 2, 300);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates a friendly smiling Roblox avatar face texture.
 */
export function createAvatarFaceTexture(skinColor: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinColor;
  ctx.fillRect(0, 0, size, size);

  // Cute rosy cheeks
  ctx.fillStyle = 'rgba(255, 118, 140, 0.45)';
  ctx.beginPath();
  ctx.ellipse(62, 152, 24, 15, 0, 0, Math.PI * 2);
  ctx.ellipse(194, 152, 24, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright expressive eyes
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.ellipse(84, 108, 15, 22, 0, 0, Math.PI * 2);
  ctx.ellipse(172, 108, 15, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eye sparkles
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(89, 100, 6, 0, Math.PI * 2);
  ctx.arc(177, 100, 6, 0, Math.PI * 2);
  ctx.fill();

  // Big classic happy smile
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(128, 144, 38, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates a high-contrast glowing gate/planet badge for Rocket (numbers) and Airplane (colors/shapes).
 */
export function createGateBadgeTexture(
  label: string,
  bgColor: string,
  badgeEmoji?: string,
  state: 'idle' | 'correct' | 'wrong' = 'idle',
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const frameColor = state === 'correct' ? '#22C55E' : state === 'wrong' ? '#94A3B8' : bgColor;

  ctx.fillStyle = frameColor;
  ctx.fillRect(0, 0, size, size);

  // Corner studs
  const studPos = [40, size - 40];
  for (const sx of studPos) {
    for (const sy of studPos) {
      ctx.beginPath();
      ctx.arc(sx, sy, 18, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(frameColor, 18);
      ctx.fill();
    }
  }

  // White inner card
  const pad = 44;
  ctx.fillStyle = state === 'correct' ? '#ECFDF5' : '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, 48);
  ctx.fill();

  ctx.strokeStyle = shadeColor(frameColor, -14);
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (badgeEmoji) {
    // Emoji on top + bold readable word below (great for Airplane colors & shapes!)
    ctx.font = '155px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillText(badgeEmoji, size / 2, size * 0.38);

    const fontSize = label.length <= 5 ? 88 : label.length <= 7 ? 74 : 64;
    ctx.font = `900 ${fontSize}px "Fredoka", "Nunito", "Segoe UI", sans-serif`;
    ctx.fillStyle = state === 'correct' ? '#15803D' : '#1E293B';
    ctx.fillText(label, size / 2, size * 0.74);
  } else {
    // Huge bold number/symbol (great for Rocket numbers 1..6!)
    const fontSize = label.length === 1 ? 280 : label.length === 2 ? 210 : 120;
    ctx.font = `900 ${fontSize}px "Fredoka", "Nunito", "Segoe UI", sans-serif`;
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillText(label, size / 2 + 6, size / 2 + 12);
    ctx.fillStyle = state === 'correct' ? '#15803D' : state === 'wrong' ? '#64748B' : '#0F172A';
    ctx.fillText(label, size / 2, size / 2 + 4);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
