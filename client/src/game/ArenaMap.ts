// Stylized Cyber-Tactical 3D Arena Map for StrikeGrid.
// Includes central elevated control platform, 4 flanking ramps, tactical cover,
// elevated sightlines, 4 Jump Pads, 3 Dynamic Energy Zone sectors, and Overcharge Crates.

import * as THREE from "three";

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface RampZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: "x" | "z";
  lowCoord: number;
  highCoord: number;
  lowY: number;
  highY: number;
}

export interface JumpPad {
  id: string;
  x: number;
  z: number;
  y: number;
  radius: number;
  launchVy: number;
  mesh: THREE.Group;
}

export interface EnergySector {
  id: string;
  name: string;
  x: number;
  z: number;
  y: number;
  radius: number;
}

export interface OverchargeCrate {
  id: string;
  x: number;
  y: number;
  z: number;
  active: boolean;
  respawnAt: number;
  mesh: THREE.Mesh;
}

export const ARENA_HALF = 32;

export const ENERGY_SECTORS: EnergySector[] = [
  { id: "center", name: "Center Core", x: 0, z: 0, y: 2.4, radius: 6.2 },
  { id: "north", name: "North Reactor", x: 0, z: -18, y: 0, radius: 6.5 },
  { id: "south", name: "South Relay", x: 0, z: 18, y: 0, radius: 6.5 },
];

export const ALPHA_SPAWNS: Array<[number, number, number]> = [
  [-25, 0, -8],
  [-25, 0, 8],
  [-22, 0, -16],
  [-22, 0, 16],
];

export const OMEGA_SPAWNS: Array<[number, number, number]> = [
  [25, 0, -8],
  [25, 0, 8],
  [22, 0, -16],
  [22, 0, 16],
];

export interface ArenaWorld {
  colliders: BoxCollider[];
  ramps: RampZone[];
  jumpPads: JumpPad[];
  crates: OverchargeCrate[];
  energyBeacon: THREE.Group;
  update: (timeSec: number, activeSectorIndex: number) => void;
}

export function buildArenaMap(scene: THREE.Scene): ArenaWorld {
  const colliders: BoxCollider[] = [];
  const ramps: RampZone[] = [];
  const jumpPads: JumpPad[] = [];
  const crates: OverchargeCrate[] = [];

  // Lighting — bright, stylized, high-contrast cyber arena
  const hemi = new THREE.HemisphereLight(0xbae6fd, 0x0f172a, 1.15);
  scene.add(hemi);

  const dir = new THREE.DirectionalLight(0xffffff, 1.05);
  dir.position.set(22, 38, 18);
  scene.add(dir);

  const rim = new THREE.DirectionalLight(0x38bdf8, 0.45);
  rim.position.set(-24, 18, -22);
  scene.add(rim);

  // Materials
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78, metalness: 0.2 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.35 });
  const coverMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.4 });
  const platformMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.4, metalness: 0.45 });
  const cyanTrimMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.7,
    roughness: 0.25,
  });
  const amberTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.7,
    roughness: 0.25,
  });

  // Floor + Cyber Grid
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const grid = new THREE.GridHelper(ARENA_HALF * 2, 32, 0x22d3ee, 0x1e293b);
  grid.position.y = 0.02;
  scene.add(grid);

  const addBox = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    trim?: THREE.Material
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y + h / 2, z);
    scene.add(mesh);
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y,
      maxY: y + h,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
    if (trim) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), trim);
      strip.position.set(x, y + h - 0.12, z);
      scene.add(strip);
    }
  };

  // Perimeter Neon Walls
  const wallH = 6.5;
  addBox(0, 0, -ARENA_HALF, ARENA_HALF * 2, wallH, 1.2, wallMat, cyanTrimMat);
  addBox(0, 0, ARENA_HALF, ARENA_HALF * 2, wallH, 1.2, wallMat, cyanTrimMat);
  addBox(-ARENA_HALF, 0, 0, 1.2, wallH, ARENA_HALF * 2, wallMat, cyanTrimMat);
  addBox(ARENA_HALF, 0, 0, 1.2, wallH, ARENA_HALF * 2, wallMat, amberTrimMat);

  // Central Elevated Control Platform (12x12, height 2.4)
  addBox(0, 0, 0, 12, 2.4, 12, platformMat, cyanTrimMat);

  // 4 Flanking Ramps leading up to Central Platform
  const addRamp = (
    x: number,
    z: number,
    w: number,
    d: number,
    axis: "x" | "z",
    lowCoord: number,
    highCoord: number,
    lowY: number,
    highY: number
  ) => {
    const length = Math.abs(highCoord - lowCoord);
    const height = highY - lowY;
    const hyp = Math.hypot(length, height);
    const angle = Math.atan2(height, length);

    const geo = axis === "x" ? new THREE.BoxGeometry(hyp, 0.28, d) : new THREE.BoxGeometry(w, 0.28, hyp);
    const mesh = new THREE.Mesh(geo, coverMat);
    mesh.position.set(x, lowY + height / 2 - 0.1, z);
    if (axis === "x") {
      mesh.rotation.z = highCoord > lowCoord ? angle : -angle;
    } else {
      mesh.rotation.x = highCoord > lowCoord ? -angle : angle;
    }
    scene.add(mesh);

    ramps.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      axis,
      lowCoord,
      highCoord,
      lowY,
      highY,
    });
  };

  // West, East, North, South ramps
  addRamp(-9.5, 0, 7, 4.4, "x", -13, -6, 0, 2.4);
  addRamp(9.5, 0, 7, 4.4, "x", 13, 6, 0, 2.4);
  addRamp(0, -9.5, 4.4, 7, "z", -13, -6, 0, 2.4);
  addRamp(0, 9.5, 4.4, 7, "z", 13, 6, 0, 2.4);

  // Mid-Arena Tactical Cover Blocks (symmetrical)
  addBox(-15, 0, -6, 2.2, 2.2, 5.2, coverMat, cyanTrimMat);
  addBox(-15, 0, 6, 2.2, 2.2, 5.2, coverMat, cyanTrimMat);
  addBox(15, 0, -6, 2.2, 2.2, 5.2, coverMat, amberTrimMat);
  addBox(15, 0, 6, 2.2, 2.2, 5.2, coverMat, amberTrimMat);

  // Low chest-high crouch/peek cover on center platform corners
  addBox(-4.2, 2.4, -4.2, 2.0, 1.25, 0.7, coverMat);
  addBox(4.2, 2.4, -4.2, 2.0, 1.25, 0.7, coverMat);
  addBox(-4.2, 2.4, 4.2, 2.0, 1.25, 0.7, coverMat);
  addBox(4.2, 2.4, 4.2, 2.0, 1.25, 0.7, coverMat);

  // High Sniper Sightline Ledges in Corners
  addBox(-22, 0, -22, 8, 3.2, 8, platformMat, cyanTrimMat);
  addBox(22, 0, -22, 8, 3.2, 8, platformMat, amberTrimMat);
  addBox(-22, 0, 22, 8, 3.2, 8, platformMat, cyanTrimMat);
  addBox(22, 0, 22, 8, 3.2, 8, platformMat, amberTrimMat);

  // Flanking Pillar Cover
  addBox(-8, 0, -20, 2.8, 3.8, 2.8, wallMat, cyanTrimMat);
  addBox(8, 0, -20, 2.8, 3.8, 2.8, wallMat, amberTrimMat);
  addBox(-8, 0, 20, 2.8, 3.8, 2.8, wallMat, cyanTrimMat);
  addBox(8, 0, 20, 2.8, 3.8, 2.8, wallMat, amberTrimMat);

  // 4 Glowing Jump Pads
  const padCoords: Array<[string, number, number]> = [
    ["pad-nw", -14, -14],
    ["pad-ne", 14, -14],
    ["pad-sw", -14, 14],
    ["pad-se", 14, 14],
  ];
  for (const [id, px, pz] of padCoords) {
    const padGroup = new THREE.Group();
    padGroup.position.set(px, 0.08, pz);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 0.16, 16), wallMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 20), cyanTrimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.14;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.2, 16), amberTrimMat);
    padGroup.add(base, ring, core);
    scene.add(padGroup);

    jumpPads.push({
      id,
      x: px,
      z: pz,
      y: 0,
      radius: 2.0,
      launchVy: 13.5,
      mesh: padGroup,
    });
  }

  // Dynamic Energy Zone Beacon
  const energyBeacon = new THREE.Group();
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beaconCyl = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 14, 24, 1, true), beaconMat);
  beaconCyl.position.y = 7;
  const beaconRing = new THREE.Mesh(
    new THREE.TorusGeometry(6.2, 0.16, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  beaconRing.rotation.x = Math.PI / 2;
  beaconRing.position.y = 0.15;
  energyBeacon.add(beaconCyl, beaconRing);
  scene.add(energyBeacon);

  // Overcharge Power-Up Crates
  const cratePositions: Array<[string, number, number, number]> = [
    ["crate-north", 0, 1.0, -24],
    ["crate-south", 0, 1.0, 24],
  ];
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  for (const [id, cx, cy, cz] of cratePositions) {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), crateMat);
    mesh.position.set(cx, cy, cz);
    scene.add(mesh);
    crates.push({ id, x: cx, y: cy, z: cz, active: true, respawnAt: 0, mesh });
  }

  // Atmospheric Overhead Sky Ring for spatial orientation
  const skyRing = new THREE.Mesh(
    new THREE.TorusGeometry(28, 0.25, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.35 })
  );
  skyRing.rotation.x = Math.PI / 2;
  skyRing.position.y = 18;
  scene.add(skyRing);

  return {
    colliders,
    ramps,
    jumpPads,
    crates,
    energyBeacon,
    update(timeSec: number, activeSectorIndex: number) {
      const sector = ENERGY_SECTORS[activeSectorIndex % ENERGY_SECTORS.length];
      energyBeacon.position.set(sector.x, sector.y, sector.z);
      beaconRing.position.y = 0.2 + Math.sin(timeSec * 3.2) * 0.15;
      beaconCyl.rotation.y = timeSec * 0.4;

      for (const pad of jumpPads) {
        pad.mesh.rotation.y = timeSec * 1.4;
      }
      for (const crate of crates) {
        crate.mesh.visible = crate.active;
        if (crate.active) {
          crate.mesh.rotation.y = timeSec * 2.2;
          crate.mesh.position.y = crate.y + Math.sin(timeSec * 3.5) * 0.22;
        }
      }
    },
  };
}

export function getFloorHeightAt(x: number, z: number, currentY: number, world: ArenaWorld): number {
  let floorY = 0;

  // Check ramps first
  for (const r of world.ramps) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      const coord = r.axis === "x" ? x : z;
      const t = Math.max(0, Math.min(1, (coord - r.lowCoord) / (r.highCoord - r.lowCoord)));
      const rampY = r.lowY + t * (r.highY - r.lowY);
      if (rampY <= currentY + 1.1 && rampY > floorY) {
        floorY = rampY;
      }
    }
  }

  // Check box tops
  for (const c of world.colliders) {
    if (x >= c.minX - 0.35 && x <= c.maxX + 0.35 && z >= c.minZ - 0.35 && z <= c.maxZ + 0.35) {
      if (c.maxY <= currentY + 0.9 && c.maxY > floorY) {
        floorY = c.maxY;
      }
    }
  }

  return floorY;
}

export function resolveHorizontalCollision(
  pos: THREE.Vector3,
  radius: number,
  world: ArenaWorld
): void {
  const limit = ARENA_HALF - 1.0;
  pos.x = Math.max(-limit, Math.min(limit, pos.x));
  pos.z = Math.max(-limit, Math.min(limit, pos.z));

  for (const c of world.colliders) {
    // Only collide horizontally if our body overlaps the box vertically
    if (pos.y + 1.65 <= c.minY || pos.y >= c.maxY - 0.45) continue;

    const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        // Push out along shallowest axis
        const penLeft = Math.abs(pos.x - c.minX);
        const penRight = Math.abs(c.maxX - pos.x);
        const penFront = Math.abs(pos.z - c.minZ);
        const penBack = Math.abs(c.maxZ - pos.z);
        const minPen = Math.min(penLeft, penRight, penFront, penBack);
        if (minPen === penLeft) pos.x = c.minX - radius;
        else if (minPen === penRight) pos.x = c.maxX + radius;
        else if (minPen === penFront) pos.z = c.minZ - radius;
        else pos.z = c.maxZ + radius;
      }
    }
  }
}
