// PBR Texture & IBL Environment loader for StrikeGrid.
// Uses build-time bundled CC0 Poly Haven WebP maps (/assets/pbr/) with instant
// procedural Canvas2D PBR fallbacks so frame 0 renders crisply and never 404s.

import * as THREE from "three";

export interface PbrMaterialBundle {
  concreteWall: THREE.MeshStandardMaterial;
  asphaltFloor: THREE.MeshStandardMaterial;
  tacticalCrate: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeProceduralCanvasTexture(
  kind: "concrete" | "asphalt" | "crate",
  repeatX: number,
  repeatY: number
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  if (kind === "concrete") {
    ctx.fillStyle = "#3b424d";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      const v = 50 + ((i * 37) % 34);
      ctx.fillStyle = `rgba(${v},${v + 4},${v + 10},0.35)`;
      ctx.fillRect((i * 53) % 256, (i * 97) % 256, 4 + (i % 8), 2 + (i % 4));
    }
    ctx.strokeStyle = "rgba(15,20,28,0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 254, 126);
    ctx.strokeRect(1, 129, 254, 126);
  } else if (kind === "asphalt") {
    ctx.fillStyle = "#1b2028";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = 22 + ((i * 29) % 28);
      ctx.fillStyle = `rgba(${v},${v + 3},${v + 7},0.45)`;
      ctx.fillRect((i * 61) % 256, (i * 43) % 256, 2, 2);
    }
    ctx.strokeStyle = "rgba(56,189,248,0.08)";
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, 256, 256);
  } else {
    ctx.fillStyle = "#293545";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 24) {
      ctx.fillStyle = y % 48 === 0 ? "rgba(12,18,28,0.4)" : "rgba(148,163,184,0.12)";
      ctx.fillRect(0, y, 256, 12);
    }
    ctx.strokeStyle = "rgba(15,23,42,0.7)";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 250);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function configureTexture(
  tex: THREE.Texture,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy: number
): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(4, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function createArenaPbrMaterials(renderer?: THREE.WebGLRenderer): PbrMaterialBundle {
  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 2;
  const createdTextures: THREE.Texture[] = [];

  const concreteFallback = makeProceduralCanvasTexture("concrete", 3, 2);
  const asphaltFallback = makeProceduralCanvasTexture("asphalt", 18, 18);
  const crateFallback = makeProceduralCanvasTexture("crate", 1, 1);
  if (concreteFallback) createdTextures.push(concreteFallback);
  if (asphaltFallback) createdTextures.push(asphaltFallback);
  if (crateFallback) createdTextures.push(crateFallback);

  const concreteWall = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    map: concreteFallback ?? null,
    roughness: 0.86,
    metalness: 0.08,
    normalScale: new THREE.Vector2(0.85, 0.85),
  });

  const asphaltFloor = new THREE.MeshStandardMaterial({
    color: 0x7c8796,
    map: asphaltFallback ?? null,
    roughness: 0.9,
    metalness: 0.06,
    normalScale: new THREE.Vector2(0.75, 0.75),
  });

  const tacticalCrate = new THREE.MeshStandardMaterial({
    color: 0x8ea3b8,
    map: crateFallback ?? null,
    roughness: 0.48,
    metalness: 0.58,
    normalScale: new THREE.Vector2(0.95, 0.95),
  });

  if (typeof window !== "undefined") {
    const loader = new THREE.TextureLoader();

    const loadSet = (
      prefix: string,
      mat: THREE.MeshStandardMaterial,
      rx: number,
      ry: number
    ) => {
      loader.load(
        `/assets/pbr/${prefix}_diffuse.webp`,
        (tex) => {
          configureTexture(tex, rx, ry, true, maxAniso);
          createdTextures.push(tex);
          mat.map = tex;
          mat.needsUpdate = true;
        },
        undefined,
        () => {
          // Graceful fallback already bound
        }
      );
      loader.load(
        `/assets/pbr/${prefix}_normal.webp`,
        (tex) => {
          configureTexture(tex, rx, ry, false, maxAniso);
          createdTextures.push(tex);
          mat.normalMap = tex;
          mat.needsUpdate = true;
        },
        undefined,
        () => {}
      );
      loader.load(
        `/assets/pbr/${prefix}_roughness.webp`,
        (tex) => {
          configureTexture(tex, rx, ry, false, maxAniso);
          createdTextures.push(tex);
          mat.roughnessMap = tex;
          mat.needsUpdate = true;
        },
        undefined,
        () => {}
      );
    };

    loadSet("concrete", concreteWall, 3, 2);
    loadSet("asphalt", asphaltFloor, 18, 18);
    loadSet("crate", tacticalCrate, 1, 1);
  }

  return {
    concreteWall,
    asphaltFloor,
    tacticalCrate,
    dispose: () => {
      concreteWall.dispose();
      asphaltFloor.dispose();
      tacticalCrate.dispose();
      for (const t of createdTextures) t.dispose();
    },
  };
}

export function loadEnvironmentIBL(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  opts: { setBackground?: boolean; envIntensity?: number } = {}
): () => void {
  let disposed = false;
  let envRT: THREE.WebGLRenderTarget | null = null;
  let skyTex: THREE.Texture | null = null;

  if (typeof window === "undefined") return () => {};

  const loader = new THREE.TextureLoader();
  loader.load(
    "/assets/pbr/env_sky.webp",
    (tex) => {
      if (disposed) {
        tex.dispose();
        return;
      }
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      skyTex = tex;

      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        envRT = pmrem.fromEquirectangular(tex);
        scene.environment = envRT.texture;
        if ("environmentIntensity" in scene) {
          (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity =
            opts.envIntensity ?? 0.85;
        }
        pmrem.dispose();
      } catch {
        // Headless software GL fallback: still keep sky texture
      }

      if (opts.setBackground) {
        scene.background = tex;
        if ("backgroundBlurriness" in scene) {
          (scene as THREE.Scene & { backgroundBlurriness: number }).backgroundBlurriness = 0.08;
        }
        if ("backgroundIntensity" in scene) {
          (scene as THREE.Scene & { backgroundIntensity: number }).backgroundIntensity = 0.55;
        }
      }
    },
    undefined,
    () => {
      // Fallback solid tactical night color stays active
    }
  );

  return () => {
    disposed = true;
    envRT?.dispose();
    skyTex?.dispose();
  };
}
