#!/usr/bin/env node
/**
 * Build-time CC0 PBR texture & IBL skybox fetcher using the free Poly Haven API.
 * Downloads 1k source maps and compresses them to mobile-friendly 512px/1024px WebP
 * under client/public/assets/pbr/ for fast loading in Pi Browser.
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, "../client/public/assets/pbr");
const UA = "StrikeGrid-PolyHavenFetcher/1.0 (+https://strikegrid-app.pages.dev)";

const TEXTURE_SETS = [
  { key: "concrete", id: "brushed_concrete_03", label: "Brushed Concrete 03 (Arena Walls)" },
  { key: "asphalt", id: "asphalt_03", label: "Asphalt 03 (Arena Tactical Floor)" },
  { key: "crate", id: "container_side", label: "Container Side (Tactical Steel Crates)" },
];

const HDRI_ASSET = {
  key: "env_sky",
  id: "courtyard_night",
  label: "Courtyard Night (Equirectangular Skybox & IBL)",
};

async function fetchJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
  return res.json();
}

async function downloadBuffer(url) {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error("HTTP " + res.status + " downloading " + url);
  return Buffer.from(await res.arrayBuffer());
}

function convertWithPil(srcPath, dstPath, width, height, quality) {
  const py = [
    "from PIL import Image",
    "im = Image.open(" + JSON.stringify(srcPath) + ").convert(\"RGB\")",
    "im = im.resize((" + width + ", " + height + "), Image.Resampling.LANCZOS)",
    "im.save(" + JSON.stringify(dstPath) + ", \"WEBP\", quality=" + quality + ", method=6)",
  ].join("; ");
  execFileSync("python3", ["-c", py], { stdio: "inherit" });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = path.join(OUT_DIR, ".tmp");
  fs.mkdirSync(tmpDir, { recursive: true });

  const manifest = {
    source: "Poly Haven API (https://api.polyhaven.com)",
    license: "CC0 1.0 Universal (Public Domain)",
    fetchedAt: new Date().toISOString(),
    textures: {},
    environment: null,
  };

  for (const set of TEXTURE_SETS) {
    console.log("Fetching Poly Haven files for " + set.id + "...");
    const files = await fetchJson("https://api.polyhaven.com/files/" + set.id);
    const channels = [
      { apiKey: "Diffuse", outSuffix: "diffuse", quality: 80 },
      { apiKey: "nor_gl", outSuffix: "normal", quality: 82 },
      { apiKey: "Rough", outSuffix: "roughness", quality: 78 },
    ];
    manifest.textures[set.key] = { id: set.id, label: set.label, files: {} };

    for (const ch of channels) {
      const entry = files?.[ch.apiKey]?.["1k"]?.jpg || files?.[ch.apiKey]?.["1k"]?.png;
      if (!entry?.url) throw new Error("Missing " + ch.apiKey + " 1k map for " + set.id);
      const buf = await downloadBuffer(entry.url);
      const rawPath = path.join(tmpDir, set.key + "_" + ch.outSuffix + ".raw");
      const outName = set.key + "_" + ch.outSuffix + ".webp";
      const outPath = path.join(OUT_DIR, outName);
      fs.writeFileSync(rawPath, buf);
      convertWithPil(rawPath, outPath, 512, 512, ch.quality);
      const size = fs.statSync(outPath).size;
      manifest.textures[set.key].files[ch.outSuffix] = "/assets/pbr/" + outName;
      console.log("  -> " + outName + " (" + (size / 1024).toFixed(1) + " KB)");
    }
  }

  console.log("Fetching Poly Haven HDRI tonemapped skybox for " + HDRI_ASSET.id + "...");
  const hdriFiles = await fetchJson("https://api.polyhaven.com/files/" + HDRI_ASSET.id);
  const skyUrl = hdriFiles?.tonemapped?.url;
  if (!skyUrl) throw new Error("Missing tonemapped skybox url for " + HDRI_ASSET.id);
  const skyBuf = await downloadBuffer(skyUrl);
  const rawSky = path.join(tmpDir, "env_sky.raw");
  const skyName = "env_sky.webp";
  const skyOut = path.join(OUT_DIR, skyName);
  fs.writeFileSync(rawSky, skyBuf);
  convertWithPil(rawSky, skyOut, 1024, 512, 82);
  const skySize = fs.statSync(skyOut).size;
  manifest.environment = {
    id: HDRI_ASSET.id,
    label: HDRI_ASSET.label,
    file: "/assets/pbr/" + skyName,
    bytes: skySize,
  };
  console.log("  -> " + skyName + " (" + (skySize / 1024).toFixed(1) + " KB)");

  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.writeFileSync(path.join(OUT_DIR, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

  const attribution = [
    "# StrikeGrid PBR Texture & IBL Attribution",
    "",
    "All bundled PBR textures and the equirectangular skybox/IBL environment in this directory",
    "were fetched at build time from Poly Haven (https://polyhaven.com/) via https://api.polyhaven.com",
    "and are released under CC0 1.0 Universal (Public Domain).",
    "",
    "## Bundled Assets",
    ...TEXTURE_SETS.map((s) => "- **" + s.label + "**: " + s.id + " (Diffuse, Normal GL, Roughness — 512x512 WebP)"),
    "- **" + HDRI_ASSET.label + "**: " + HDRI_ASSET.id + " (Tonemapped Equirectangular — 1024x512 WebP)",
    "",
    "Regenerate with: node scripts/fetch-polyhaven-assets.mjs",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(OUT_DIR, "ATTRIBUTION.md"), attribution);

  let total = 0;
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (f.endsWith(".webp")) total += fs.statSync(path.join(OUT_DIR, f)).size;
  }
  console.log("Done! Total WebP payload: " + (total / 1024).toFixed(1) + " KB (" + (total / (1024 * 1024)).toFixed(2) + " MB)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
