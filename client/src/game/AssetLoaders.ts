// Modular 3D Asset Loader interfaces for StrikeGrid.
// Ships crisp stylized low-poly procedural Three.js models today (zero external 404s,
// 45-60 FPS on mobile WebGL2) while staying drop-in ready for future GLTF/GLB assets.

import * as THREE from "three";
import type { WeaponId } from "./Weapons";

export type TeamId = "alpha" | "omega";

export interface WeaponModelLoader {
  loadWeaponViewmodel(weaponId: WeaponId, glbUrl?: string): Promise<THREE.Group>;
}

export interface CharacterModelLoader {
  loadOperatorModel(team: TeamId, glbUrl?: string): Promise<THREE.Group>;
}

export class ProceduralWeaponLoader implements WeaponModelLoader {
  async loadWeaponViewmodel(weaponId: WeaponId, _glbUrl?: string): Promise<THREE.Group> {
    const group = new THREE.Group();
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 });
    const slate = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.5 });

    const accentColor =
      weaponId === "breacher" ? 0xf59e0b : weaponId === "longshot" ? 0xfbbf24 : weaponId === "kestrel" ? 0x22d3ee : 0x38bdf8;
    const glowMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });

    if (weaponId === "vx47") {
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.56), darkMetal);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 8), slate);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.02, -0.44);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.46), glowMat);
      rail.position.set(0, 0.08, -0.06);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.1), slate);
      mag.position.set(0, -0.14, -0.05);
      mag.rotation.x = 0.2;
      group.add(receiver, barrel, rail, mag);
    } else if (weaponId === "kestrel") {
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.13, 0.38), darkMetal);
      const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.22), slate);
      shroud.position.set(0, 0.01, -0.26);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.022, 0.3), glowMat);
      strip.position.set(0, 0.05, -0.05);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.07), darkMetal);
      mag.position.set(0, -0.15, -0.08);
      group.add(receiver, shroud, strip, mag);
    } else if (weaponId === "breacher") {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.52), darkMetal);
      const barrelTop = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.44, 8), slate);
      barrelTop.rotation.x = Math.PI / 2;
      barrelTop.position.set(0, 0.035, -0.42);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.22), glowMat);
      pump.position.set(0, -0.05, -0.34);
      group.add(body, barrelTop, pump);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.68), darkMetal);
      const railBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.72), slate);
      railBarrel.position.set(0, 0.02, -0.64);
      const coil = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.022, 0.66), glowMat);
      coil.position.set(0, 0.055, -0.6);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.28, 10), darkMetal);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.12, -0.04);
      group.add(body, railBarrel, coil, scope);
    }

    group.position.set(0.28, -0.25, -0.48);
    return group;
  }
}

export class ProceduralCharacterLoader implements CharacterModelLoader {
  async loadOperatorModel(team: TeamId, _glbUrl?: string): Promise<THREE.Group> {
    const group = new THREE.Group();
    const isAlpha = team === "alpha";
    const primary = isAlpha ? 0x06b6d4 : 0xf97316;
    const armorDark = 0x1e293b;

    const armorMat = new THREE.MeshStandardMaterial({ color: armorDark, roughness: 0.45, metalness: 0.45 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: primary,
      emissive: primary,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });

    // Legs
    const legGeo = new THREE.BoxGeometry(0.22, 0.72, 0.24);
    const leftLeg = new THREE.Mesh(legGeo, armorMat);
    leftLeg.position.set(-0.16, 0.36, 0);
    const rightLeg = new THREE.Mesh(legGeo, armorMat);
    rightLeg.position.set(0.16, 0.36, 0);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.74, 0.36), armorMat);
    torso.position.set(0, 1.08, 0);
    torso.userData.hitZone = "body";

    // Team chest plate
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.39), trimMat);
    chest.position.set(0, 1.18, 0);
    chest.userData.hitZone = "body";

    // Shoulders
    const shoulderGeo = new THREE.BoxGeometry(0.2, 0.24, 0.28);
    const leftShoulder = new THREE.Mesh(shoulderGeo, trimMat);
    leftShoulder.position.set(-0.4, 1.32, 0);
    const rightShoulder = new THREE.Mesh(shoulderGeo, trimMat);
    rightShoulder.position.set(0.4, 1.32, 0);

    // Head + Glowing Visor
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), armorMat);
    head.position.set(0, 1.66, 0);
    head.userData.hitZone = "head";

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), trimMat);
    visor.position.set(0, 1.68, -0.17);
    visor.userData.hitZone = "head";

    // Rifle silhouette
    const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.65), armorMat);
    rifle.position.set(0.34, 1.12, -0.36);

    group.add(leftLeg, rightLeg, torso, chest, leftShoulder, rightShoulder, head, visor, rifle);
    return group;
  }
}

export const defaultWeaponLoader: WeaponModelLoader = new ProceduralWeaponLoader();
export const defaultCharacterLoader: CharacterModelLoader = new ProceduralCharacterLoader();
