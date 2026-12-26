// Modular 3D Asset Loader for StrikeGrid.
// Builds detailed multi-part PBR Three.js weapon view-models, store showcase models,
// and stylized tactical operators with metallic reflections and rarity accents.

import * as THREE from "three";
import type { WeaponId } from "./Weapons";

export type TeamId = "alpha" | "omega";

export interface WeaponAppearance {
  accentHex?: string;
  bodyHex?: string;
  trimHex?: string;
  metalness?: number;
  roughness?: number;
}

export interface WeaponModelLoader {
  loadWeaponViewmodel(weaponId: WeaponId, appearance?: WeaponAppearance): Promise<THREE.Group>;
}

export interface CharacterModelLoader {
  loadOperatorModel(team: TeamId, glbUrl?: string): Promise<THREE.Group>;
}

function hexToColor(hex: string | undefined, fallback: number): number {
  if (!hex) return fallback;
  const cleaned = hex.replace("#", "").trim();
  const parsed = Number.parseInt(cleaned, 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}


// Wave 4.1: open hollow red-dot sight — thin bezel posts around a wide-open window,
// a faint glass lens, and a tiny glowing reticle dot. Replaces the solid optic box
// that used to fill the center of the screen while aiming down sights.
function buildHollowRedDotSight(
  frameMat: THREE.Material,
  mountMat: THREE.Material,
  centerY: number,
  centerZ: number,
  scale = 1
): THREE.Group {
  const sight = new THREE.Group();
  sight.name = "redDotSight";

  const halfW = 0.046 * scale;
  const halfH = 0.04 * scale;
  const post = 0.0052 * scale;
  const depth = 0.012 * scale;

  // Bottom rail mount (sits on the picatinny rail)
  const mount = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.5, 0.012 * scale, depth * 1.6), mountMat);
  mount.position.set(0, -halfH - 0.006 * scale, 0);
  const bottomBar = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, post, depth), frameMat);
  bottomBar.position.set(0, -halfH + post / 2, 0);

  // Thin left + right vertical posts
  const leftPost = new THREE.Mesh(new THREE.BoxGeometry(post, halfH * 2, depth), frameMat);
  leftPost.position.set(-halfW + post / 2, 0, 0);
  const rightPost = leftPost.clone();
  rightPost.position.x = halfW - post / 2;

  // Thin top bezel bar
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, post, depth), frameMat);
  topBar.position.set(0, halfH - post / 2, 0);

  // Very subtle translucent glass lens filling the open window
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0x9fe8ff,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry((halfW - post) * 2, (halfH - post) * 2),
    glassMat
  );
  glass.name = "redDotLens";
  glass.position.set(0, 0, depth * 0.35);
  glass.renderOrder = 2;

  // Tiny bright glowing red reticle dot at the exact window center
  const dotMat = new THREE.MeshBasicMaterial({
    color: 0xff2a2a,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
  });
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0026 * scale, 10, 10), dotMat);
  dot.name = "redDotReticle";
  dot.position.set(0, 0, depth * 0.2);
  dot.renderOrder = 3;
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xff3b3b,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.0052 * scale, 10, 10), haloMat);
  halo.position.copy(dot.position);
  halo.renderOrder = 3;

  sight.add(mount, bottomBar, leftPost, rightPost, topBar, glass, halo, dot);
  sight.position.set(0, centerY, centerZ);

  // Anchor marking the sight-window center so ADS can align it to the crosshair
  const anchor = new THREE.Object3D();
  anchor.name = "adsSightCenter";
  anchor.position.set(0, centerY, centerZ);
  sight.userData.anchor = anchor;
  return sight;
}

export function buildDetailedWeaponModel(
  weaponId: WeaponId,
  appearance?: WeaponAppearance
): THREE.Group {
  const group = new THREE.Group();
  group.name = `weapon_${weaponId}`;

  const defaultAccent =
    weaponId === "breacher"
      ? 0xf59e0b
      : weaponId === "longshot"
        ? 0xfbbf24
        : weaponId === "kestrel"
          ? 0x22d3ee
          : 0x38bdf8;

  const accentColor = hexToColor(appearance?.accentHex, defaultAccent);
  const bodyColor = hexToColor(appearance?.bodyHex, 0x1b222c);
  const trimColor = hexToColor(appearance?.trimHex, 0x384354);

  const gunmetal = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: appearance?.roughness ?? 0.3,
    metalness: appearance?.metalness ?? 0.82,
  });
  const brushedSteel = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.34,
    metalness: 0.78,
  });
  const polymer = new THREE.MeshStandardMaterial({
    color: 0x11161f,
    roughness: 0.72,
    metalness: 0.18,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.35,
    roughness: 0.18,
    metalness: 0.3,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.55,
    roughness: 0.08,
    metalness: 0.2,
  });

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.name = "muzzleAnchor";

  const addPicatinnyRail = (length: number, y: number, zCenter: number) => {
    const railBase = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.016, length), brushedSteel);
    railBase.position.set(0, y, zCenter);
    group.add(railBase);
    const notches = Math.max(3, Math.floor(length / 0.045));
    for (let i = 0; i < notches; i++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.008, 0.016), polymer);
      slot.position.set(0, y + 0.008, zCenter - length / 2 + 0.02 + i * (length / notches));
      group.add(slot);
    }
  };

  if (weaponId === "vx47") {
    // Upper & lower machined receiver
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.085, 0.52), gunmetal);
    upper.position.set(0, 0.03, -0.02);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.065, 0.38), brushedSteel);
    lower.position.set(0, -0.035, 0.02);

    // Handguard shroud + vents
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.092, 0.34), polymer);
    handguard.position.set(0, 0.02, -0.34);

    // Barrel + compensator
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.44, 12), brushedSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, -0.54);
    const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.023, 0.09, 10), gunmetal);
    muzzleBrake.rotation.x = Math.PI / 2;
    muzzleBrake.position.set(0, 0.028, -0.76);

    // Curved detachable magazine
    const mag = new THREE.Group();
    mag.name = "magazine";
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.22, 0.095), polymer);
    magBody.position.set(0, -0.15, -0.06);
    magBody.rotation.x = 0.16;
    const magAccent = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.024, 0.098), glowMat);
    magAccent.position.set(0, -0.24, -0.08);
    magAccent.rotation.x = 0.16;
    mag.add(magBody, magAccent);

    // Pistol grip + angled foregrip + stock
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.17, 0.075), polymer);
    grip.position.set(0, -0.12, 0.14);
    grip.rotation.x = -0.28;
    const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.11, 0.052), polymer);
    foregrip.position.set(0, -0.06, -0.35);
    foregrip.rotation.x = 0.2;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.11, 0.26), gunmetal);
    stock.position.set(0, 0.0, 0.34);

    // Open hollow red-dot sight (Wave 4.1) — clear window around the crosshair in ADS
    const redDotSight = buildHollowRedDotSight(gunmetal, brushedSteel, 0.118, 0.02);

    // Side telemetry strips
    const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.38), glowMat);
    stripL.position.set(-0.049, 0.032, -0.18);
    const stripR = stripL.clone();
    stripR.position.x = 0.049;

    addPicatinnyRail(0.56, 0.078, -0.12);
    muzzleAnchor.position.set(0, 0.028, -0.82);

    group.add(
      upper,
      lower,
      handguard,
      barrel,
      muzzleBrake,
      mag,
      grip,
      foregrip,
      stock,
      redDotSight,
      stripL,
      stripR,
      muzzleAnchor
    );
  } else if (weaponId === "kestrel") {
    // Compact CQB SMG with integrated suppressor
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.11, 0.38), gunmetal);
    body.position.set(0, 0.015, 0);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.082, 0.2), brushedSteel);
    shroud.position.set(0, 0.02, -0.24);
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.24, 12), polymer);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.022, -0.44);

    const mag = new THREE.Group();
    mag.name = "magazine";
    const stickMag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.25, 0.056), brushedSteel);
    stickMag.position.set(0, -0.15, -0.05);
    stickMag.rotation.x = 0.08;
    mag.add(stickMag);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 0.064), polymer);
    grip.position.set(0, -0.1, 0.12);
    grip.rotation.x = -0.24;
    const wireStock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.075, 0.18), brushedSteel);
    wireStock.position.set(0, 0.01, 0.27);

    // Open hollow reflex red-dot sight (Wave 4.1) instead of a solid reflex frame
    const redDotSight = buildHollowRedDotSight(gunmetal, brushedSteel, 0.118, -0.01, 0.92);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 18), glowMat);
    ring.position.set(0, 0.022, -0.35);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.016, 0.26), glowMat);
    strip.position.set(0, 0.04, -0.08);

    addPicatinnyRail(0.36, 0.074, -0.06);
    muzzleAnchor.position.set(0, 0.022, -0.58);

    group.add(
      body,
      shroud,
      suppressor,
      mag,
      grip,
      wireStock,
      redDotSight,
      ring,
      strip,
      muzzleAnchor
    );
  } else if (weaponId === "breacher") {
    // Heavy twin-tube tactical shotgun
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.48), gunmetal);
    receiver.position.set(0, 0.01, 0.02);
    const topBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.52, 12), brushedSteel);
    topBarrel.rotation.x = Math.PI / 2;
    topBarrel.position.set(0, 0.042, -0.42);
    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.46, 10), gunmetal);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, -0.008, -0.39);

    const pump = new THREE.Group();
    pump.name = "magazine";
    const pumpMesh = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.075, 0.22), polymer);
    pumpMesh.position.set(0, -0.02, -0.34);
    const pumpRib = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.018, 0.16), glowMat);
    pumpRib.position.set(0, -0.02, -0.34);
    pump.add(pumpMesh, pumpRib);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), polymer);
    grip.position.set(0, -0.1, 0.18);
    grip.rotation.x = -0.32;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.12, 0.24), gunmetal);
    stock.position.set(0, -0.01, 0.34);
    const ghostRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 16), glowMat);
    ghostRing.position.set(0, 0.095, -0.06);

    addPicatinnyRail(0.42, 0.076, -0.06);
    muzzleAnchor.position.set(0, 0.042, -0.7);

    group.add(receiver, topBarrel, magTube, pump, grip, stock, ghostRing, muzzleAnchor);
  } else {
    // Longshot Precision Rail-Sniper
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.108, 0.62), gunmetal);
    chassis.position.set(0, 0.015, 0.0);
    const railUpper = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.028, 0.62), brushedSteel);
    railUpper.position.set(0, 0.042, -0.58);
    const railLower = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.026, 0.62), brushedSteel);
    railLower.position.set(0, -0.004, -0.58);
    const plasmaCore = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.58), glowMat);
    plasmaCore.position.set(0, 0.019, -0.57);

    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.34, 14), gunmetal);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.12, -0.06);
    const scopeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 14), lensMat);
    scopeLens.rotation.x = Math.PI / 2;
    scopeLens.position.set(0, 0.12, -0.23);
    const scopeMountA = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.04, 0.03), brushedSteel);
    scopeMountA.position.set(0, 0.085, -0.14);
    const scopeMountB = scopeMountA.clone();
    scopeMountB.position.z = 0.02;

    const mag = new THREE.Group();
    mag.name = "magazine";
    const magBox = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.16, 0.11), polymer);
    magBox.position.set(0, -0.11, -0.08);
    mag.add(magBox);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.16, 0.072), polymer);
    grip.position.set(0, -0.11, 0.15);
    grip.rotation.x = -0.26;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.115, 0.3), gunmetal);
    stock.position.set(0, -0.005, 0.4);

    addPicatinnyRail(0.54, 0.072, -0.08);
    muzzleAnchor.position.set(0, 0.019, -0.92);

    group.add(
      chassis,
      railUpper,
      railLower,
      plasmaCore,
      scopeTube,
      scopeLens,
      scopeMountA,
      scopeMountB,
      mag,
      grip,
      stock,
      muzzleAnchor
    );
  }

  // Lift the ADS alignment anchor out of the sight group onto the weapon root
  const sightRoot = group.getObjectByName("redDotSight");
  if (sightRoot?.userData.anchor) group.add(sightRoot.userData.anchor as THREE.Object3D);

  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });

  return group;
}

export function buildStoreShowcaseModel(
  kind: "weapon" | "operator" | "bundle" | "pass",
  weaponId: WeaponId | null,
  appearance?: WeaponAppearance
): THREE.Group {
  if (kind === "weapon" && weaponId) {
    return buildDetailedWeaponModel(weaponId, appearance);
  }

  const group = new THREE.Group();
  const accent = hexToColor(appearance?.accentHex, 0x38bdf8);
  const armorMat = new THREE.MeshStandardMaterial({
    color: hexToColor(appearance?.bodyHex, 0x1b2330),
    roughness: 0.34,
    metalness: 0.78,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.65,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 1.3,
    roughness: 0.15,
  });

  if (kind === "operator") {
    // Tactical operator helmet + shoulder rig bust
    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.3), armorMat);
    shoulders.position.y = -0.22;
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.34), trimMat);
    chestPlate.position.y = -0.24;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 12), trimMat);
    neck.position.y = -0.04;
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), armorMat);
    helmet.scale.set(0.95, 1.05, 1.08);
    helmet.position.y = 0.18;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.18), glowMat);
    visor.position.set(0, 0.18, 0.13);
    const commsL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12), trimMat);
    commsL.rotation.z = Math.PI / 2;
    commsL.position.set(-0.22, 0.17, 0);
    const commsR = commsL.clone();
    commsR.position.x = 0.22;
    const coreBadge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.03), glowMat);
    coreBadge.position.set(0, -0.18, 0.18);
    group.add(shoulders, chestPlate, neck, helmet, visor, commsL, commsR, coreBadge);
    return group;
  }

  // Bundle / Pass: Tactical armored supply crate + holo-emblem + mounted rifle if weaponId present
  const baseCrate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.48), armorMat);
  baseCrate.position.y = -0.16;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.52), trimMat);
  lid.position.y = 0.04;
  const trimStrip = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.025, 0.54), glowMat);
  trimStrip.position.y = 0.01;
  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glowMat);
  emblem.position.set(0, 0.28, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.015, 10, 28), trimMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.28, 0);
  group.add(baseCrate, lid, trimStrip, emblem, ring);

  if (weaponId) {
    const miniGun = buildDetailedWeaponModel(weaponId, appearance);
    miniGun.scale.setScalar(0.68);
    miniGun.position.set(0, 0.22, 0.12);
    miniGun.rotation.y = Math.PI / 2;
    group.add(miniGun);
  }
  return group;
}

export class ProceduralWeaponLoader implements WeaponModelLoader {
  async loadWeaponViewmodel(weaponId: WeaponId, appearance?: WeaponAppearance): Promise<THREE.Group> {
    return buildDetailedWeaponModel(weaponId, appearance);
  }
}

export class ProceduralCharacterLoader implements CharacterModelLoader {
  async loadOperatorModel(team: TeamId, _glbUrl?: string): Promise<THREE.Group> {
    const group = new THREE.Group();
    const isAlpha = team === "alpha";
    const primary = isAlpha ? 0x0ea5e9 : 0xf97316;
    const armorColor = isAlpha ? 0x162436 : 0x2e1a16;

    const armorMat = new THREE.MeshStandardMaterial({
      color: armorColor,
      roughness: 0.38,
      metalness: 0.72,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: primary,
      emissive: primary,
      emissiveIntensity: 0.8,
      roughness: 0.22,
    });

    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.36), armorMat);
    legs.position.y = 0.36;
    legs.userData.hitbox = "body";
    legs.castShadow = true;

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.72, 0.4), armorMat);
    torso.position.y = 1.08;
    torso.userData.hitbox = "body";
    torso.castShadow = true;

    const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.42), accentMat);
    chestTrim.position.y = 1.18;
    chestTrim.userData.hitbox = "body";

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), armorMat);
    head.position.y = 1.66;
    head.userData.hitbox = "head";
    head.castShadow = true;

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.08), accentMat);
    visor.position.set(0, 1.67, 0.17);
    visor.userData.hitbox = "head";

    const gun = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.13, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.82, roughness: 0.3 })
    );
    gun.position.set(0.32, 1.12, 0.24);
    gun.userData.hitbox = "body";

    group.add(legs, torso, chestTrim, head, visor, gun);
    return group;
  }
}

export const defaultWeaponLoader: WeaponModelLoader = new ProceduralWeaponLoader();
export const defaultCharacterLoader: CharacterModelLoader = new ProceduralCharacterLoader();
