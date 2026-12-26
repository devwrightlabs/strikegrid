// Smart 4v4 AI Practice Bots for StrikeGrid.
// Backfills empty team slots so 1 human immediately plays full 4v4 (3 allies vs 4 enemies).

import * as THREE from "three";
import { ALPHA_SPAWNS, ENERGY_SECTORS, OMEGA_SPAWNS, getFloorHeightAt, resolveHorizontalCollision, type ArenaWorld } from "./ArenaMap";
import type { TeamId } from "./AssetLoaders";

export interface BotEntity {
  id: string;
  name: string;
  team: TeamId;
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocityY: number;
  yaw: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  alive: boolean;
  respawnAt: number;
  targetPoint: THREE.Vector3;
  nextDecisionAt: number;
  nextFireAt: number;
  strafeDir: number;
}

const ALLY_NAMES = ["Vanguard-01", "Cipher-02", "Vector-03"];
const ENEMY_NAMES = ["Ravager-01", "Helios-02", "Spectre-03", "Striker-04"];

export function getBotName(team: TeamId, idx: number): string {
  return team === "alpha"
    ? ALLY_NAMES[idx % ALLY_NAMES.length]
    : ENEMY_NAMES[idx % ENEMY_NAMES.length];
}

export function pickSpawn(team: TeamId, idx: number): THREE.Vector3 {
  const list = team === "alpha" ? ALPHA_SPAWNS : OMEGA_SPAWNS;
  const [x, y, z] = list[idx % list.length];
  return new THREE.Vector3(x + (Math.random() - 0.5) * 2.4, y, z + (Math.random() - 0.5) * 2.4);
}

export function updateBotAI(
  bot: BotEntity,
  dt: number,
  nowMs: number,
  activeSectorIndex: number,
  world: ArenaWorld,
  playerPos: THREE.Vector3,
  playerAlive: boolean,
  allBots: BotEntity[],
  onBotFire: (bot: BotEntity, targetPos: THREE.Vector3, targetIsPlayer: boolean, targetBot?: BotEntity) => void
): void {
  if (!bot.alive) {
    bot.mesh.visible = false;
    if (nowMs >= bot.respawnAt) {
      bot.alive = true;
      bot.hp = bot.maxHp;
      bot.shield = bot.maxShield;
      const sp = pickSpawn(bot.team, Math.floor(Math.random() * 4));
      bot.position.copy(sp);
      bot.velocityY = 0;
      bot.mesh.visible = true;
    }
    return;
  }

  bot.mesh.visible = true;

  // Find closest visible opponent
  let bestTargetPos: THREE.Vector3 | null = null;
  let bestTargetIsPlayer = false;
  let bestTargetBot: BotEntity | undefined;
  let bestDist = 34;

  if (bot.team === "omega" && playerAlive) {
    const d = bot.position.distanceTo(playerPos);
    if (d < bestDist) {
      bestDist = d;
      bestTargetPos = playerPos;
      bestTargetIsPlayer = true;
    }
  }

  for (const other of allBots) {
    if (!other.alive || other.team === bot.team) continue;
    const d = bot.position.distanceTo(other.position);
    if (d < bestDist) {
      bestDist = d;
      bestTargetPos = other.position;
      bestTargetIsPlayer = false;
      bestTargetBot = other;
    }
  }

  // Pick waypoint toward active Dynamic Energy Zone or flanking pad
  if (nowMs >= bot.nextDecisionAt || bot.position.distanceTo(bot.targetPoint) < 2.5) {
    bot.nextDecisionAt = nowMs + 2200 + Math.random() * 2000;
    bot.strafeDir = Math.random() > 0.5 ? 1 : -1;
    const sector = ENERGY_SECTORS[activeSectorIndex % ENERGY_SECTORS.length];
    if (Math.random() < 0.65) {
      bot.targetPoint.set(
        sector.x + (Math.random() - 0.5) * 9,
        sector.y,
        sector.z + (Math.random() - 0.5) * 9
      );
    } else {
      bot.targetPoint.set((Math.random() - 0.5) * 44, 0, (Math.random() - 0.5) * 44);
    }
  }

  // Movement vector
  const moveSpeed = 5.4;
  const dir = new THREE.Vector3();

  if (bestTargetPos && bestDist < 22) {
    // Face target & strafe
    const toTarget = new THREE.Vector3().subVectors(bestTargetPos, bot.position);
    toTarget.y = 0;
    bot.yaw = Math.atan2(-toTarget.x, -toTarget.z);
    toTarget.normalize();
    const right = new THREE.Vector3(-toTarget.z, 0, toTarget.x);
    dir.addScaledVector(right, bot.strafeDir * 0.75);
    if (bestDist > 12) dir.addScaledVector(toTarget, 0.55);
    else if (bestDist < 6) dir.addScaledVector(toTarget, -0.45);
  } else {
    const toWay = new THREE.Vector3().subVectors(bot.targetPoint, bot.position);
    toWay.y = 0;
    if (toWay.lengthSq() > 0.2) {
      toWay.normalize();
      bot.yaw = Math.atan2(-toWay.x, -toWay.z);
      dir.copy(toWay);
    }
  }

  if (dir.lengthSq() > 0.001) {
    dir.normalize();
    bot.position.x += dir.x * moveSpeed * dt;
    bot.position.z += dir.z * moveSpeed * dt;
  }

  // Gravity & floor
  bot.velocityY -= 26 * dt;
  bot.position.y += bot.velocityY * dt;
  const floorY = getFloorHeightAt(bot.position.x, bot.position.z, bot.position.y, world);
  if (bot.position.y <= floorY) {
    bot.position.y = floorY;
    bot.velocityY = 0;
  }

  // Jump pads
  for (const pad of world.jumpPads) {
    const dx = bot.position.x - pad.x;
    const dz = bot.position.z - pad.z;
    if (dx * dx + dz * dz < pad.radius * pad.radius && bot.position.y < 0.7) {
      bot.velocityY = pad.launchVy;
    }
  }

  resolveHorizontalCollision(bot.position, 0.55, world);

  bot.mesh.position.copy(bot.position);
  bot.mesh.rotation.y = bot.yaw;

  // Fire at target
  if (bestTargetPos && bestDist < 28 && nowMs >= bot.nextFireAt) {
    bot.nextFireAt = nowMs + 680 + Math.random() * 520;
    onBotFire(bot, bestTargetPos, bestTargetIsPlayer, bestTargetBot);
  }
}
