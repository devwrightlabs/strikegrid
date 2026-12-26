# StrikeGrid PBR Texture & IBL Attribution

All bundled PBR textures and the equirectangular skybox/IBL environment in this directory
were fetched at build time from Poly Haven (https://polyhaven.com/) via https://api.polyhaven.com
and are released under CC0 1.0 Universal (Public Domain).

## Bundled Assets
- **Brushed Concrete 03 (Arena Walls)**: brushed_concrete_03 (Diffuse, Normal GL, Roughness — 512x512 WebP)
- **Asphalt 03 (Arena Tactical Floor)**: asphalt_03 (Diffuse, Normal GL, Roughness — 512x512 WebP)
- **Container Side (Tactical Steel Crates)**: container_side (Diffuse, Normal GL, Roughness — 512x512 WebP)
- **Courtyard Night (Equirectangular Skybox & IBL)**: courtyard_night (Tonemapped Equirectangular — 1024x512 WebP)

Regenerate with: node scripts/fetch-polyhaven-assets.mjs
