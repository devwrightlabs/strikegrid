// StrikeGrid 3D WebGL2 First-Person Arena Shooter Engine (Three.js).
// Features ACES Filmic tone mapping, Poly Haven PBR + IBL reflections, soft shadows,
// detailed multi-part FPS weapon view-models (bob/sway/recoil/ADS/reload/muzzle-flash),
// bullet tracers, spark impact particles, and simultaneous multi-touch strafe+fire support.

import * as THREE from "three";
import {
  ALPHA_SPAWNS,
  ENERGY_SECTORS,
  buildArenaMap,
  getFloorHeightAt,
  resolveHorizontalCollision,
  type ArenaWorld,
} from "./ArenaMap";
import { defaultCharacterLoader, defaultWeaponLoader } from "./AssetLoaders";
import { loadEnvironmentIBL } from "./pbrMaterials";
import { getBotName, pickSpawn, updateBotAI, type BotEntity } from "./BotAI";
import { MultiplayerClient } from "./MultiplayerClient";
import { WEAPONS, type WeaponId } from "./Weapons";
import { sfx } from "../lib/sfx";
import {
  createStreakState,
  registerElimination,
  resetStreakOnDeath,
  type StreakCallout,
  type StreakState,
} from "../lib/killstreak";
import { loadHudSettings } from "../lib/hudSettings";

export type MatchMode = "standard" | "blitz";
export type DamageSide = "front" | "back" | "left" | "right" | null;

export interface KillFeedItem {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  killerTeam: "alpha" | "omega";
  at: number;
}

export interface MinimapBlip {
  x: number;
  z: number;
  team: "alpha" | "omega";
  isPlayer?: boolean;
}

export interface MatchResultSummary {
  won: boolean;
  alphaScore: number;
  omegaScore: number;
  kills: number;
  deaths: number;
  shotsFired: number;
  shotsHit: number;
  accuracy: number;
  topStreak: number;
  mode: MatchMode;
  roomCode: string;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  alive: boolean;
  respawnSec: number;
  weaponId: WeaponId;
  ammo: number;
  magSize: number;
  reloading: boolean;
  reloadProgress: number;
  scoped: boolean;
  ads: boolean;
  sprinting: boolean;
  kills: number;
  deaths: number;
  streak: number;
  topStreak: number;
  alphaScore: number;
  omegaScore: number;
  remainingSec: number;
  activeSectorName: string;
  inEnergyZone: boolean;
  uavActive: boolean;
  uavReady: boolean;
  overdriveActive: boolean;
  overdriveReady: boolean;
  orbitalReady: boolean;
  overchargeBuffSec: number;
  autoFire: boolean;
  hitMarker: "none" | "body" | "head" | "kill";
  damageFlash: number;
  damageSide: DamageSide;
  killFeed: KillFeedItem[];
  minimapBlips: MinimapBlip[];
  playerYaw: number;
  playerPos: { x: number; z: number };
  sectorPos: { x: number; z: number };
  paused: boolean;
  pointerLocked: boolean;
  matchEnded: boolean;
  bannerText: string | null;
  announcer: StreakCallout | null;
  humanCount: number;
  botSlots: number;
}

interface Tracer {
  line: THREE.Line;
  expiresAt: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  expiresAt: number;
}

interface OrbitalBeam {
  mesh: THREE.Mesh;
  expiresAt: number;
}

export class ArenaEngine {
  private container: HTMLElement;
  private mode: MatchMode;
  private roomCode: string;
  private username: string;
  private onHud: (hud: HudSnapshot) => void;
  private onMatchEnd: (summary: MatchResultSummary) => void;
  private onChallengeEvent?: (event: "elimination" | "streak") => void;
  private onToggleMute?: () => void;

  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private world: ArenaWorld;
  private disposeEnv: () => void = () => {};
  private mp = new MultiplayerClient();

  private bots: BotEntity[] = [];
  private tracers: Tracer[] = [];
  private sparks: SparkParticle[] = [];
  private orbitalBeams: OrbitalBeam[] = [];
  private viewmodelPivot = new THREE.Group();
  private currentViewmodel: THREE.Group | null = null;
  private muzzleLight = new THREE.PointLight(0xffb454, 0, 5.5, 2);
  private muzzleFlashMesh: THREE.Mesh;
  private muzzleFlashUntil = 0;

  // Player state
  private playerPos = new THREE.Vector3(ALPHA_SPAWNS[0][0], 0, ALPHA_SPAWNS[0][2]);
  private playerVelY = 0;
  private yaw = -Math.PI / 2;
  private pitch = 0;
  private hp = 100;
  private maxHp = 100;
  private shield = 50;
  private maxShield = 50;
  private alive = true;
  private respawnAt = 0;
  private lastDamageAt = 0;
  private damageFlash = 0;
  private damageSide: DamageSide = null;

  // Weapon & Viewmodel animation state
  private weaponId: WeaponId = "vx47";
  private ammoMap: Record<WeaponId, number> = {
    vx47: WEAPONS.vx47.magSize,
    kestrel: WEAPONS.kestrel.magSize,
    breacher: WEAPONS.breacher.magSize,
    longshot: WEAPONS.longshot.magSize,
  };
  private lastFireAt = 0;
  private reloadEndAt = 0;
  private scoped = false;
  private ads = false;
  private adsBlend = 0;
  private recoilOffset = 0;
  private recoilPitch = 0;
  private bobPhase = 0;
  private swayX = 0;
  private swayY = 0;

  // Combat & match stats
  private kills = 0;
  private deaths = 0;
  private streak = 0;
  private topStreak = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private alphaScore = 0;
  private omegaScore = 0;
  private matchEndsAt: number;
  private matchEnded = false;
  private paused = false;
  private pointerLocked = false;
  private humanCount = 1;
  private botSlots = 7;

  // Killstreaks & Arena buffs
  private uavReady = false;
  private overdriveReady = false;
  private orbitalReady = false;
  private uavUntil = 0;
  private overdriveUntil = 0;
  private overchargeUntil = 0;
  private cameraShake = 0;
  private zoneTickAccum = 0;

  // Feedback
  private hitMarker: "none" | "body" | "head" | "kill" = "none";
  private hitMarkerUntil = 0;
  private bannerText: string | null = null;
  private bannerUntil = 0;
  private streakTracker: StreakState = createStreakState();
  private announcer: StreakCallout | null = null;
  private announcerUntil = 0;
  private killFeed: KillFeedItem[] = [];
  private feedSeq = 1;

  // Inputs
  private keys = new Set<string>();
  private mouseFire = false;
  private touchFire = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprinting = false;
  private isSprinting = false;
  private autoFire = false;
  private performanceMode = false;

  // Shared spark geometry
  private sparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);

  // Loop
  private rafId = 0;
  private lastFrameMs = 0;
  private lastHudEmitMs = 0;
  private lastMpSendMs = 0;
  private disposed = false;

  constructor(opts: {
    container: HTMLElement;
    mode: MatchMode;
    roomCode: string;
    username: string;
    initialWeapon: WeaponId;
    onHud: (hud: HudSnapshot) => void;
    onMatchEnd: (summary: MatchResultSummary) => void;
    onChallengeEvent?: (event: "elimination" | "streak") => void;
    onToggleMute?: () => void;
  }) {
    this.container = opts.container;
    this.mode = opts.mode;
    this.roomCode = opts.roomCode;
    this.username = opts.username;
    this.weaponId = opts.initialWeapon;
    this.onHud = opts.onHud;
    this.onMatchEnd = opts.onMatchEnd;
    this.onChallengeEvent = opts.onChallengeEvent;
    this.onToggleMute = opts.onToggleMute;

    const durationMs = this.mode === "blitz" ? 180_000 : 300_000;
    this.matchEndsAt = performance.now() + durationMs;

    this.scene.background = new THREE.Color(0x0b0f17);
    this.scene.fog = new THREE.FogExp2(0x0b0f17, 0.0115);

    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(75, width / height, 0.08, 220);
    this.camera.rotation.order = "YXZ";
    this.camera.add(this.viewmodelPivot);

    // Muzzle flash light + starburst mesh attached to viewmodelPivot
    this.muzzleFlashMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.muzzleFlashMesh.visible = false;
    this.viewmodelPivot.add(this.muzzleLight, this.muzzleFlashMesh);
    this.scene.add(this.camera);

    const hudSettings = loadHudSettings();
    this.performanceMode = hudSettings.performanceMode;
    this.autoFire = hudSettings.autoFireDefault;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.performanceMode,
      powerPreference: "high-performance",
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyPerformanceMode(this.performanceMode);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.touchAction = "none";
    this.container.appendChild(this.renderer.domElement);

    this.disposeEnv = loadEnvironmentIBL(this.renderer, this.scene, {
      setBackground: true,
      envIntensity: 0.9,
    });
    this.world = buildArenaMap(this.scene, this.renderer);

    this.initEntities();
    this.bindEvents();
    this.connectMultiplayer();

    this.lastFrameMs = performance.now();
    this.emitHud(this.lastFrameMs);
    this.loop(this.lastFrameMs);
  }

  private async initEntities() {
    await this.loadViewmodel(this.weaponId);

    const specs: Array<{ id: string; team: "alpha" | "omega"; idx: number }> = [
      { id: "bot-a1", team: "alpha", idx: 1 },
      { id: "bot-a2", team: "alpha", idx: 2 },
      { id: "bot-a3", team: "alpha", idx: 3 },
      { id: "bot-o1", team: "omega", idx: 0 },
      { id: "bot-o2", team: "omega", idx: 1 },
      { id: "bot-o3", team: "omega", idx: 2 },
      { id: "bot-o4", team: "omega", idx: 3 },
    ];

    for (const s of specs) {
      const mesh = await defaultCharacterLoader.loadOperatorModel(s.team);
      if (this.disposed) return;
      mesh.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.userData.botId = s.id;
          child.userData.hitZone = child.userData.hitbox || "body";
        }
      });
      const spawn = pickSpawn(s.team, s.idx);
      mesh.position.copy(spawn);
      this.scene.add(mesh);

      this.bots.push({
        id: s.id,
        name: getBotName(s.team, s.idx),
        team: s.team,
        mesh,
        position: spawn.clone(),
        velocityY: 0,
        yaw: s.team === "alpha" ? -Math.PI / 2 : Math.PI / 2,
        hp: 100,
        maxHp: 100,
        shield: 50,
        maxShield: 50,
        alive: true,
        respawnAt: 0,
        targetPoint: new THREE.Vector3(0, 0, 0),
        nextDecisionAt: 0,
        nextFireAt: performance.now() + 1200 + s.idx * 240,
        strafeDir: s.idx % 2 === 0 ? 1 : -1,
      });
    }
  }

  private async loadViewmodel(id: WeaponId) {
    const model = await defaultWeaponLoader.loadWeaponViewmodel(id);
    if (this.disposed) return;
    if (this.currentViewmodel) {
      this.viewmodelPivot.remove(this.currentViewmodel);
    }
    model.position.set(0.24, -0.22, -0.46);
    this.currentViewmodel = model;
    this.viewmodelPivot.add(model);
  }

  private connectMultiplayer() {
    this.mp.onSummary = (info) => {
      this.humanCount = Math.max(1, info.humanCount);
      this.botSlots = info.botSlots;
    };
    this.mp.connect(this.roomCode, this.username, this.mode, this.weaponId);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    this.keys.add(code);
    if (code === "Digit1") this.selectWeapon("vx47");
    else if (code === "Digit2") this.selectWeapon("kestrel");
    else if (code === "Digit3") this.selectWeapon("breacher");
    else if (code === "Digit4") this.selectWeapon("longshot");
    else if (code === "KeyR") this.triggerReload();
    else if (code === "KeyQ") this.toggleAds();
    else if (code === "KeyM") this.onToggleMute?.();
    else if (code === "KeyE") this.triggerKillstreak(3);
    else if (code === "KeyF") this.triggerKillstreak(5);
    else if (code === "KeyG") this.triggerKillstreak(7);
    else if (code === "Space") this.triggerJump();
    else if (code === "Escape") this.setPaused(!this.paused);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (!this.pointerLocked || this.paused || !this.alive || this.matchEnded) return;
    const sens = this.scoped ? 0.001 : this.ads ? 0.0015 : 0.0023;
    this.yaw -= e.movementX * sens;
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - e.movementY * sens));
    this.swayX = Math.max(-0.04, Math.min(0.04, this.swayX - e.movementX * 0.0005));
    this.swayY = Math.max(-0.03, Math.min(0.03, this.swayY + e.movementY * 0.0004));
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.paused || this.matchEnded) return;
    if (e.button === 0) {
      this.mouseFire = true;
      this.tryFire(performance.now());
    } else if (e.button === 2) {
      this.toggleAds();
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseFire = false;
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud(performance.now());
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private bindEvents() {
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("mousemove", this.handleMouseMove);
    this.renderer.domElement.addEventListener("mousedown", this.handleMouseDown);
    window.addEventListener("mouseup", this.handleMouseUp);
    this.renderer.domElement.addEventListener("contextmenu", this.handleContextMenu);
    document.addEventListener("pointerlockchange", this.handlePointerLockChange);
    window.addEventListener("resize", this.handleResize);
  }

  public requestPointerLock() {
    if (this.paused || this.matchEnded) return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Mobile browsers don't use PointerLock
    }
  }

  public setTouchMove(x: number, y: number, sprinting = false) {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
    this.touchSprinting = Boolean(sprinting);
  }

  public addTouchLook(dx: number, dy: number) {
    if (this.paused || !this.alive || this.matchEnded) return;
    const sens = this.scoped ? 0.0022 : this.ads ? 0.0031 : 0.0046;
    this.yaw -= dx * sens;
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - dy * sens));
    this.swayX = Math.max(-0.04, Math.min(0.04, this.swayX - dx * 0.0007));
    this.swayY = Math.max(-0.03, Math.min(0.03, this.swayY + dy * 0.0005));
  }

  public setTouchFire(active: boolean) {
    this.touchFire = active;
    if (active) this.tryFire(performance.now());
  }

  public setAds(active: boolean) {
    this.ads = active;
    this.scoped = active && WEAPONS[this.weaponId].canScope;
    this.emitHud(performance.now());
  }

  public toggleAds() {
    this.setAds(!this.ads);
  }

  public toggleScope() {
    this.toggleAds();
  }

  public applyPerformanceMode(enabled: boolean) {
    this.performanceMode = enabled;
    this.renderer.shadowMap.enabled = !enabled;
    const ratio = enabled ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(ratio);
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    if (enabled) this.scene.fog = null;
    else this.scene.fog = new THREE.FogExp2(0x0b0f17, 0.0115);
  }

  public toggleAutoFire() {
    this.autoFire = !this.autoFire;
    this.emitHud(performance.now());
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (p) {
      this.touchFire = false;
      this.mouseFire = false;
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
    this.emitHud(performance.now());
  }

  public triggerJump() {
    if (this.paused || !this.alive || this.matchEnded) return;
    const floorY = getFloorHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y, this.world);
    if (this.playerPos.y <= floorY + 0.08) {
      this.playerVelY = 9.4;
    }
  }

  public selectWeapon(id: WeaponId) {
    if (this.weaponId === id) return;
    this.weaponId = id;
    this.reloadEndAt = 0;
    this.scoped = this.ads && WEAPONS[id].canScope;
    this.loadViewmodel(id);
    this.emitHud(performance.now());
  }

  public triggerReload() {
    const now = performance.now();
    const cfg = WEAPONS[this.weaponId];
    if (this.reloadEndAt > now || this.ammoMap[this.weaponId] >= cfg.magSize) return;
    if (now < this.overdriveUntil) {
      this.reloadEndAt = now + Math.round(cfg.reloadMs * 0.6);
    } else {
      this.reloadEndAt = now + cfg.reloadMs;
    }
    this.ads = false;
    this.scoped = false;
    sfx.playReload();
    this.emitHud(now);
  }

  public triggerKillstreak(tier: 3 | 5 | 7) {
    const now = performance.now();
    if (this.paused || !this.alive || this.matchEnded) return;

    if (tier === 3 && this.uavReady) {
      this.uavReady = false;
      this.uavUntil = now + 20_000;
      this.showBanner("UAV PULSE ACTIVE — ALL ENEMIES REVEALED", now);
      sfx.playStreakFanfare(this.streak || 3);
    } else if (tier === 5 && this.overdriveReady) {
      this.overdriveReady = false;
      this.overdriveUntil = now + 15_000;
      this.showBanner("OVERDRIVE ENGAGED — SPEED & RELOAD BOOST", now);
      sfx.playStreakFanfare(this.streak || 3);
    } else if (tier === 7 && this.orbitalReady) {
      this.orbitalReady = false;
      this.deployOrbitalPulse(now);
      this.showBanner("ORBITAL PULSE STRIKE IMPACT!", now);
      sfx.playStreakFanfare(this.streak || 3);
    }
    this.emitHud(now);
  }

  private showBanner(text: string, now: number) {
    this.bannerText = text;
    this.bannerUntil = now + 3200;
  }

  private deployOrbitalPulse(now: number) {
    const enemies = this.bots.filter((b) => b.alive && b.team === "omega");
    const center = new THREE.Vector3(0, 0, 0);
    if (enemies.length > 0) {
      for (const e of enemies) center.add(e.position);
      center.divideScalar(enemies.length);
    }

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.5, 32, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.set(center.x, 16, center.z);
    this.scene.add(beam);
    this.orbitalBeams.push({ mesh: beam, expiresAt: now + 1400 });
    this.cameraShake = 0.25;

    for (const enemy of enemies) {
      if (enemy.position.distanceTo(center) <= 13.5) {
        this.damageBot(enemy, 160, false, "Orbital Pulse", now);
      }
    }
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, color: number, now: number) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, expiresAt: now + (this.performanceMode ? 55 : 95) });
    const cap = this.performanceMode ? 8 : 30;
    while (this.tracers.length > cap) {
      const old = this.tracers.shift();
      if (!old) break;
      this.scene.remove(old.line);
      old.line.geometry.dispose();
      (old.line.material as THREE.Material).dispose();
    }
  }

  private spawnSparks(point: THREE.Vector3, color: number, count: number, now: number) {
    if (this.performanceMode) return;
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sparkGeo, mat.clone());
      mesh.position.copy(point);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 6.5,
        1.5 + Math.random() * 4.5,
        (Math.random() - 0.5) * 6.5
      );
      this.scene.add(mesh);
      this.sparks.push({ mesh, vel, expiresAt: now + 220 + Math.random() * 140 });
    }
    mat.dispose();
    while (this.sparks.length > 48) {
      const old = this.sparks.shift();
      if (!old) break;
      this.scene.remove(old.mesh);
      (old.mesh.material as THREE.Material).dispose();
    }
  }

  private tryFire(now: number) {
    if (this.paused || !this.alive || this.matchEnded) return;
    const cfg = WEAPONS[this.weaponId];
    if (this.reloadEndAt > now) return;

    const rateMult = now < this.overchargeUntil ? 0.78 : 1.0;
    if (now - this.lastFireAt < cfg.fireRateMs * rateMult) return;

    if (this.ammoMap[this.weaponId] <= 0) {
      this.triggerReload();
      return;
    }

    this.lastFireAt = now;
    this.ammoMap[this.weaponId] -= 1;
    const kick = cfg.id === "longshot" ? 0.095 : cfg.id === "breacher" ? 0.075 : 0.036;
    this.recoilOffset = Math.min(0.12, this.recoilOffset + kick);
    this.recoilPitch = Math.min(0.18, this.recoilPitch + kick * 1.15);
    this.muzzleFlashUntil = now + 52;
    sfx.playShot(cfg.id);

    const enemyMeshes: THREE.Object3D[] = [];
    for (const b of this.bots) {
      if (b.alive && b.team === "omega") enemyMeshes.push(b.mesh);
    }

    const origin = new THREE.Vector3();
    this.camera.getWorldPosition(origin);
    const muzzle = new THREE.Vector3();
    const anchor = this.currentViewmodel?.getObjectByName("muzzleAnchor");
    if (anchor) {
      anchor.getWorldPosition(muzzle);
    } else {
      muzzle
        .copy(origin)
        .add(new THREE.Vector3(0.18, -0.14, -0.55).applyQuaternion(this.camera.quaternion));
    }

    const raycaster = new THREE.Raycaster();
    raycaster.far = cfg.range;

    let hitAny = false;
    let bestHitKind: "none" | "body" | "head" | "kill" = "none";

    const spreadMult = this.scoped ? 0.12 : this.ads ? 0.42 : 1;

    for (let p = 0; p < cfg.pellets; p++) {
      this.shotsFired += 1;
      const spreadX = (Math.random() - 0.5) * cfg.spread * spreadMult;
      const spreadY = (Math.random() - 0.5) * cfg.spread * spreadMult;
      const dir = new THREE.Vector3(spreadX, spreadY, -1).normalize().applyQuaternion(this.camera.quaternion);
      raycaster.set(origin, dir);

      const hits = raycaster.intersectObjects(enemyMeshes, true);
      if (hits.length > 0) {
        const hit = hits[0];
        const botId = hit.object.userData.botId as string | undefined;
        const bot = this.bots.find((b) => b.id === botId && b.alive);
        this.spawnTracer(muzzle, hit.point, cfg.tracerColor, now);
        this.spawnSparks(hit.point, cfg.tracerColor, 4, now);
        if (bot) {
          hitAny = true;
          this.shotsHit += 1;
          const isHead = hit.object.userData.hitZone === "head";
          const dmg = Math.round(cfg.damage * (isHead ? cfg.headshotMult : 1));
          const killed = this.damageBot(bot, dmg, isHead, cfg.shortName, now);
          if (killed) bestHitKind = "kill";
          else if (isHead && bestHitKind !== "kill") bestHitKind = "head";
          else if (bestHitKind === "none") bestHitKind = "body";
        }
      } else {
        const worldHits = raycaster.intersectObjects(this.world.worldMeshes, false);
        if (worldHits.length > 0) {
          const wh = worldHits[0];
          this.spawnTracer(muzzle, wh.point, cfg.tracerColor, now);
          this.spawnSparks(wh.point, 0xffc857, 3, now);
        } else {
          const end = origin.clone().addScaledVector(dir, Math.min(cfg.range, 60));
          this.spawnTracer(muzzle, end, cfg.tracerColor, now);
        }
      }
    }

    if (hitAny) {
      this.hitMarker = bestHitKind;
      this.hitMarkerUntil = now + 185;
      sfx.playHit(bestHitKind === "head", bestHitKind === "kill");
    }

    if (this.ammoMap[this.weaponId] === 0) {
      this.triggerReload();
    }
    this.emitHud(now);
  }

  private damageBot(
    bot: BotEntity,
    dmg: number,
    isHead: boolean,
    weaponLabel: string,
    now: number,
    killerName?: string,
    killerTeam: "alpha" | "omega" = "alpha"
  ): boolean {
    let rem = dmg;
    if (bot.shield > 0) {
      const absorbed = Math.min(bot.shield, rem);
      bot.shield -= absorbed;
      rem -= absorbed;
    }
    bot.hp -= rem;
    if (bot.hp <= 0 && bot.alive) {
      bot.alive = false;
      bot.mesh.visible = false;
      bot.respawnAt = now + 3500;

      const byPlayer = !killerName;
      if (byPlayer) {
        this.kills += 1;
        this.streak += 1;
        if (this.streak > this.topStreak) this.topStreak = this.streak;
        this.alphaScore += 1;
        this.mp.sendKill(bot.name, weaponLabel);
        this.onChallengeEvent?.("elimination");
        if (this.streak === 3) {
          this.uavReady = true;
          this.showBanner("3-KILL STREAK: UAV PULSE READY [E]", now);
          this.onChallengeEvent?.("streak");
        } else if (this.streak === 5) {
          this.overdriveReady = true;
          this.showBanner("5-KILL STREAK: OVERDRIVE READY [F]", now);
          this.onChallengeEvent?.("streak");
        } else if (this.streak === 7) {
          this.orbitalReady = true;
          this.showBanner("7-KILL STREAK: ORBITAL PULSE READY [G]", now);
          this.onChallengeEvent?.("streak");
        }
        const { state: nextState, callout } = registerElimination(this.streakTracker, now);
        this.streakTracker = nextState;
        if (callout) {
          this.announcer = callout;
          this.announcerUntil = now + 2600;
          if (callout.sfxType === "streak") {
            sfx.playStreakFanfare(callout.streak);
          } else {
            sfx.playMultiKill(callout.multiKill);
          }
        }
      } else if (killerTeam === "alpha") {
        this.alphaScore += 1;
      } else {
        this.omegaScore += 1;
      }

      this.pushKillFeed(
        byPlayer ? this.username : killerName!,
        bot.name,
        isHead ? `${weaponLabel} ★` : weaponLabel,
        killerTeam,
        now
      );
      return true;
    }
    return false;
  }

  private damagePlayer(dmg: number, attackerName: string, attackerPos: THREE.Vector3, now: number) {
    if (!this.alive || this.matchEnded) return;
    this.lastDamageAt = now;
    this.damageFlash = 1.0;

    // Determine directional hit indicator relative to player facing
    const toAttacker = attackerPos.clone().sub(this.playerPos);
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const dotF = toAttacker.dot(fwd);
    const dotR = toAttacker.dot(right);
    if (Math.abs(dotR) > Math.abs(dotF)) {
      this.damageSide = dotR >= 0 ? "right" : "left";
    } else {
      this.damageSide = dotF >= 0 ? "front" : "back";
    }

    let rem = dmg;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, rem);
      this.shield -= absorbed;
      rem -= absorbed;
    }
    this.hp = Math.max(0, this.hp - rem);
    if (this.hp <= 0) {
      this.alive = false;
      this.deaths += 1;
      this.streak = 0;
      this.streakTracker = resetStreakOnDeath(this.streakTracker);
      this.omegaScore += 1;
      this.ads = false;
      this.scoped = false;
      this.respawnAt = now + 3000;
      this.pushKillFeed(attackerName, this.username, "Pulse Rifle", "omega", now);
      this.emitHud(now);
    }
  }

  private pushKillFeed(
    killer: string,
    victim: string,
    weapon: string,
    killerTeam: "alpha" | "omega",
    now: number
  ) {
    this.killFeed = [
      { id: this.feedSeq++, killer, victim, weapon, killerTeam, at: now },
      ...this.killFeed.slice(0, 4),
    ];
  }

  private checkAutoFire(now: number) {
    if (!this.autoFire || !this.alive || this.paused || this.matchEnded) return;
    const enemyMeshes = this.bots.filter((b) => b.alive && b.team === "omega").map((b) => b.mesh);
    if (enemyMeshes.length === 0) return;

    const origin = new THREE.Vector3();
    this.camera.getWorldPosition(origin);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const rc = new THREE.Raycaster(origin, dir, 0, WEAPONS[this.weaponId].range);
    const hits = rc.intersectObjects(enemyMeshes, true);
    if (hits.length > 0) {
      this.tryFire(now);
    }
  }

  private finishMatch() {
    if (this.matchEnded) return;
    this.matchEnded = true;
    if (document.pointerLockElement) document.exitPointerLock?.();
    const accuracy = this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0;
    const summary: MatchResultSummary = {
      won: this.alphaScore >= this.omegaScore,
      alphaScore: this.alphaScore,
      omegaScore: this.omegaScore,
      kills: this.kills,
      deaths: this.deaths,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      accuracy,
      topStreak: this.topStreak,
      mode: this.mode,
      roomCode: this.roomCode,
    };
    this.emitHud(performance.now());
    this.onMatchEnd(summary);
  }

  public endMatchEarly() {
    this.finishMatch();
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;

    if (!this.paused && !this.matchEnded) {
      const remainingMs = this.matchEndsAt - now;
      if (remainingMs <= 0) {
        this.finishMatch();
      } else {
        this.stepSimulation(dt, now);
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (now - this.lastHudEmitMs >= 65) {
      this.emitHud(now);
    }
  };

  private stepSimulation(dt: number, now: number) {
    const timeSec = now / 1000;
    const activeSectorIndex = Math.floor(timeSec / 35) % ENERGY_SECTORS.length;
    const sector = ENERGY_SECTORS[activeSectorIndex];
    this.world.update(timeSec, activeSectorIndex);

    // Reload completion
    if (this.reloadEndAt > 0 && now >= this.reloadEndAt) {
      this.ammoMap[this.weaponId] = WEAPONS[this.weaponId].magSize;
      this.reloadEndAt = 0;
    }

    // Player respawn
    if (!this.alive && now >= this.respawnAt) {
      this.alive = true;
      this.hp = this.maxHp;
      this.shield = this.maxShield;
      const sp = ALPHA_SPAWNS[Math.floor(Math.random() * ALPHA_SPAWNS.length)];
      this.playerPos.set(sp[0], sp[1], sp[2]);
      this.playerVelY = 0;
      this.yaw = -Math.PI / 2;
      this.pitch = 0;
    }

    let moveMag = 0;
    this.isSprinting = false;

    // Player movement
    if (this.alive) {
      const forwardInput =
        (this.keys.has("KeyW") || this.keys.has("ArrowUp") ? 1 : 0) -
        (this.keys.has("KeyS") || this.keys.has("ArrowDown") ? 1 : 0) -
        this.touchMoveY;
      const strafeInput =
        (this.keys.has("KeyD") || this.keys.has("ArrowRight") ? 1 : 0) -
        (this.keys.has("KeyA") || this.keys.has("ArrowLeft") ? 1 : 0) +
        this.touchMoveX;

      const sprinting =
        !this.ads &&
        (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.touchSprinting) &&
        (Math.abs(forwardInput) > 0.1 || Math.abs(strafeInput) > 0.1);
      this.isSprinting = sprinting;

      const overdriveMult = now < this.overdriveUntil ? 1.45 : 1.0;
      const adsSpeedMult = this.ads ? 0.72 : 1.0;
      const baseSpeed =
        8.6 * WEAPONS[this.weaponId].moveSpeedMult * (sprinting ? 1.28 : 1.0) * adsSpeedMult * overdriveMult;

      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const move = new THREE.Vector3()
        .addScaledVector(fwd, forwardInput)
        .addScaledVector(right, strafeInput);

      moveMag = Math.min(1, move.length());
      if (move.lengthSq() > 1) move.normalize();
      this.playerPos.x += move.x * baseSpeed * dt;
      this.playerPos.z += move.z * baseSpeed * dt;

      // Gravity & floor
      this.playerVelY -= 26 * dt;
      this.playerPos.y += this.playerVelY * dt;
      const floorY = getFloorHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y, this.world);
      if (this.playerPos.y <= floorY) {
        this.playerPos.y = floorY;
        this.playerVelY = 0;
      }

      // Jump pads
      for (const pad of this.world.jumpPads) {
        const dx = this.playerPos.x - pad.x;
        const dz = this.playerPos.z - pad.z;
        if (dx * dx + dz * dz < pad.radius * pad.radius && this.playerPos.y < 0.7 && this.playerVelY <= 0.5) {
          this.playerVelY = pad.launchVy;
          sfx.playJumpPad();
        }
      }

      // Overcharge Power-Up Crates
      for (const crate of this.world.crates) {
        if (!crate.active && now >= crate.respawnAt) {
          crate.active = true;
        }
        if (crate.active) {
          const dx = this.playerPos.x - crate.x;
          const dz = this.playerPos.z - crate.z;
          if (dx * dx + dz * dz < 2.2 * 2.2) {
            crate.active = false;
            crate.respawnAt = now + 28_000;
            this.overchargeUntil = now + 12_000;
            this.shield = Math.min(this.maxShield, this.shield + 35);
            this.showBanner("OVERCHARGE CRATE: +25% FIRE RATE & +35 SHIELD", now);
            sfx.playJumpPad();
          }
        }
      }

      resolveHorizontalCollision(this.playerPos, 0.55, this.world);

      // Energy Zone regen & objective scoring
      const distZone = Math.hypot(this.playerPos.x - sector.x, this.playerPos.z - sector.z);
      const inZone = distZone <= sector.radius;
      if (now - this.lastDamageAt > 3500) {
        const regenRate = inZone ? 16 : 7;
        this.shield = Math.min(this.maxShield, this.shield + regenRate * dt);
      }
      if (inZone) {
        this.zoneTickAccum += dt;
        if (this.zoneTickAccum >= 4.0) {
          this.zoneTickAccum = 0;
          this.alphaScore += 1;
        }
      }

      // Automatic / Touch / Auto-Fire
      const cfg = WEAPONS[this.weaponId];
      if ((this.mouseFire || this.touchFire) && cfg.automatic) {
        this.tryFire(now);
      } else {
        this.checkAutoFire(now);
      }
    }

    // Smooth ADS blend + Camera FOV + Damage vignette decay
    const targetAds = this.ads && this.alive ? 1 : 0;
    this.adsBlend += (targetAds - this.adsBlend) * Math.min(1, dt * 14);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    if (this.damageFlash <= 0.01) this.damageSide = null;

    const targetFov = this.scoped
      ? 28
      : this.ads
        ? 54
        : now < this.overdriveUntil
          ? 85
          : this.isSprinting
            ? 81
            : 75;
    if (Math.abs(this.camera.fov - targetFov) > 0.15) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 14);
      this.camera.updateProjectionMatrix();
    }

    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
    const shakeX = (Math.random() - 0.5) * this.cameraShake;
    const shakeY = (Math.random() - 0.5) * this.cameraShake;

    this.camera.position.set(
      this.playerPos.x + shakeX,
      this.playerPos.y + 1.65 + shakeY,
      this.playerPos.z
    );
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    // FPS Weapon View-Model: bob, look sway, recoil kick, ADS centering, reload tilt + mag drop
    this.recoilOffset = Math.max(0, this.recoilOffset - dt * 0.48);
    this.recoilPitch = Math.max(0, this.recoilPitch - dt * 0.9);
    this.swayX += (0 - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (0 - this.swayY) * Math.min(1, dt * 10);

    if (moveMag > 0.08 && this.playerPos.y <= 0.15) {
      this.bobPhase += dt * (this.isSprinting ? 13 : 8.5) * moveMag;
    }

    const bobScale = (1 - this.adsBlend * 0.75) * (moveMag > 0.08 ? 1 : 0.15);
    const bobX = Math.cos(this.bobPhase) * 0.012 * bobScale;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * 0.014 * bobScale;

    if (this.currentViewmodel) {
      this.currentViewmodel.visible = !this.scoped && this.alive;
      // ADS: align the hollow red-dot window center exactly on the camera axis (crosshair)
      // so the open sight picture stays unobstructed. Weapons without a red-dot
      // (breacher ghost ring) fall back to their sight height.
      const sightAnchor = this.currentViewmodel.getObjectByName("adsSightCenter");
      const sightX = sightAnchor ? sightAnchor.position.x : 0;
      const sightY = sightAnchor
        ? sightAnchor.position.y
        : this.weaponId === "breacher"
          ? 0.095
          : 0.118;
      const baseX = THREE.MathUtils.lerp(0.24, -sightX, this.adsBlend);
      const baseY = THREE.MathUtils.lerp(-0.22, -sightY, this.adsBlend);
      const baseZ = THREE.MathUtils.lerp(-0.46, -0.36, this.adsBlend);

      const reloading = this.reloadEndAt > now;
      const cfg = WEAPONS[this.weaponId];
      const reloadProg = reloading
        ? Math.max(0, Math.min(1, 1 - (this.reloadEndAt - now) / cfg.reloadMs))
        : 0;
      const reloadArc = reloading ? Math.sin(reloadProg * Math.PI) : 0;

      this.currentViewmodel.position.set(
        baseX + bobX + this.swayX,
        baseY - bobY + this.swayY - reloadArc * 0.08,
        baseZ + this.recoilOffset
      );
      this.currentViewmodel.rotation.set(
        this.recoilPitch - reloadArc * 0.42,
        -this.swayX * 1.6,
        reloadArc * 0.48 - this.touchMoveX * 0.04
      );

      // Animate magazine drop/reinsert during reload
      const mag = this.currentViewmodel.getObjectByName("magazine");
      if (mag) {
        mag.position.y = reloading ? -reloadArc * 0.22 : 0;
      }

      // Muzzle flash placement & intensity
      const flashActive = now < this.muzzleFlashUntil && !this.scoped && this.alive;
      this.muzzleFlashMesh.visible = flashActive;
      this.muzzleLight.intensity = flashActive ? 4.5 : 0;
      if (flashActive) {
        const anchor = this.currentViewmodel.getObjectByName("muzzleAnchor");
        if (anchor) {
          this.muzzleFlashMesh.position.copy(anchor.position).add(this.currentViewmodel.position);
          this.muzzleLight.position.copy(this.muzzleFlashMesh.position);
          this.muzzleFlashMesh.rotation.z = Math.random() * Math.PI;
        }
      }
    }

    // Update Bots
    for (const bot of this.bots) {
      updateBotAI(
        bot,
        dt,
        now,
        activeSectorIndex,
        this.world,
        this.playerPos,
        this.alive,
        this.bots,
        (shooter, targetPos, isPlayer, targetBot) => {
          const start = shooter.position.clone().add(new THREE.Vector3(0, 1.35, 0));
          const end = targetPos
            .clone()
            .add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.2, (Math.random() - 0.5) * 0.8));
          this.spawnTracer(start, end, shooter.team === "alpha" ? 0x22d3ee : 0xf97316, now);

          const hitRoll = Math.random();
          if (isPlayer && hitRoll < 0.28) {
            this.damagePlayer(9 + Math.floor(Math.random() * 6), shooter.name, shooter.position, now);
          } else if (targetBot && hitRoll < 0.34) {
            this.damageBot(targetBot, 22, false, "Pulse AR", now, shooter.name, shooter.team);
          }
        }
      );
    }

    // Update spark impact particles
    this.sparks = this.sparks.filter((s) => {
      if (now >= s.expiresAt) {
        this.scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        return false;
      }
      s.vel.y -= 18 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.scale.multiplyScalar(0.94);
      return true;
    });

    // Clean expired tracers & orbital beams
    this.tracers = this.tracers.filter((t) => {
      if (now >= t.expiresAt) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        return false;
      }
      return true;
    });
    this.orbitalBeams = this.orbitalBeams.filter((b) => {
      if (now >= b.expiresAt) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        return false;
      }
      return true;
    });

    // Multiplayer state heartbeat (~10Hz)
    if (now - this.lastMpSendMs >= 100) {
      this.lastMpSendMs = now;
      this.mp.sendState({
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
        yaw: this.yaw,
        pitch: this.pitch,
        weapon: this.weaponId,
        hp: this.hp,
        shield: this.shield,
      });
    }
  }

  private emitHud(now: number) {
    this.lastHudEmitMs = now;
    const cfg = WEAPONS[this.weaponId];
    const activeSectorIndex = Math.floor(now / 1000 / 35) % ENERGY_SECTORS.length;
    const sector = ENERGY_SECTORS[activeSectorIndex];
    const inEnergyZone = Math.hypot(this.playerPos.x - sector.x, this.playerPos.z - sector.z) <= sector.radius;
    const uavActive = now < this.uavUntil;

    const blips: MinimapBlip[] = [
      { x: this.playerPos.x, z: this.playerPos.z, team: "alpha", isPlayer: true },
    ];
    for (const b of this.bots) {
      if (!b.alive) continue;
      if (b.team === "alpha" || uavActive || b.position.distanceTo(this.playerPos) < 18) {
        blips.push({ x: b.position.x, z: b.position.z, team: b.team });
      }
    }

    const reloading = this.reloadEndAt > now;
    const reloadProgress = reloading
      ? Math.max(0, Math.min(1, 1 - (this.reloadEndAt - now) / cfg.reloadMs))
      : 0;

    this.onHud({
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      shield: Math.round(this.shield),
      maxShield: this.maxShield,
      alive: this.alive,
      respawnSec: this.alive ? 0 : Math.max(0, Math.ceil((this.respawnAt - now) / 1000)),
      weaponId: this.weaponId,
      ammo: this.ammoMap[this.weaponId],
      magSize: cfg.magSize,
      reloading,
      reloadProgress,
      scoped: this.scoped,
      ads: this.ads,
      sprinting: this.isSprinting,
      kills: this.kills,
      deaths: this.deaths,
      streak: this.streak,
      topStreak: this.topStreak,
      alphaScore: this.alphaScore,
      omegaScore: this.omegaScore,
      remainingSec: Math.max(0, Math.ceil((this.matchEndsAt - now) / 1000)),
      activeSectorName: sector.name,
      inEnergyZone,
      uavActive,
      uavReady: this.uavReady,
      overdriveActive: now < this.overdriveUntil,
      overdriveReady: this.overdriveReady,
      orbitalReady: this.orbitalReady,
      overchargeBuffSec: Math.max(0, Math.ceil((this.overchargeUntil - now) / 1000)),
      autoFire: this.autoFire,
      hitMarker: now < this.hitMarkerUntil ? this.hitMarker : "none",
      damageFlash: Number(this.damageFlash.toFixed(2)),
      damageSide: this.damageSide,
      killFeed: this.killFeed.filter((k) => now - k.at < 7000),
      minimapBlips: blips,
      playerYaw: this.yaw,
      playerPos: { x: Number(this.playerPos.x.toFixed(2)), z: Number(this.playerPos.z.toFixed(2)) },
      sectorPos: { x: sector.x, z: sector.z },
      paused: this.paused,
      pointerLocked: this.pointerLocked,
      matchEnded: this.matchEnded,
      bannerText: now < this.bannerUntil ? this.bannerText : null,
      announcer: now < this.announcerUntil ? this.announcer : null,
      humanCount: this.humanCount,
      botSlots: this.botSlots,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("mousemove", this.handleMouseMove);
    this.renderer.domElement.removeEventListener("mousedown", this.handleMouseDown);
    window.removeEventListener("mouseup", this.handleMouseUp);
    this.renderer.domElement.removeEventListener("contextmenu", this.handleContextMenu);
    document.removeEventListener("pointerlockchange", this.handlePointerLockChange);
    window.removeEventListener("resize", this.handleResize);
    this.mp.disconnect();
    this.disposeEnv();
    this.world.dispose();
    this.sparkGeo.dispose();
    this.muzzleFlashMesh.geometry.dispose();
    (this.muzzleFlashMesh.material as THREE.Material).dispose();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
