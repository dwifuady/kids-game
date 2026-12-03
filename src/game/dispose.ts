import * as THREE from 'three';

const TEXTURE_CACHED_FLAG = '__macaSharedTexture';

export function markTextureShared(texture: THREE.Texture): void {
  (texture as unknown as Record<string, boolean>)[TEXTURE_CACHED_FLAG] = true;
}

function isTextureShared(texture: THREE.Texture): boolean {
  return Boolean((texture as unknown as Record<string, boolean>)[TEXTURE_CACHED_FLAG]);
}

function disposeMaterial(mat: THREE.Material): void {
  const std = mat as THREE.MeshStandardMaterial;
  if (std.map && !isTextureShared(std.map)) {
    std.map.dispose();
  }
  if (std.emissiveMap && !isTextureShared(std.emissiveMap)) {
    std.emissiveMap.dispose();
  }
  mat.dispose();
}

/**
 * Recursively disposes all geometries, materials, and non-shared textures under a Three.js Object3D
 * to prevent WebGL VRAM leaks on mobile/tablet GPUs (e.g., Mali / Huawei tablets).
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach(disposeMaterial);
      } else {
        disposeMaterial(mesh.material);
      }
    }
  });
}

/**
 * Safely removes and disposes all children inside a Three.js Group.
 */
export function clearAndDisposeGroup(group: THREE.Object3D): void {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    disposeObject3D(child);
  }
}
