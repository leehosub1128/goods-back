# Torso mannequin asset

`abstract-torso-mannequin.glb` is the 3D Assets abstract headless mannequin used as the upper-body base.

- Source: https://3dassets.dev/assets/retail-store-fixtures-and-mall-mannequin-abstract-head-c8ab989a
- CDN: https://cdn.3dassets.dev/assets/25267/v1/model.glb
- License: Creative Commons Zero 1.0 Universal (CC0)

## Generated fitting models

`male-fitting-v1.glb` and `female-fitting-v1.glb` are the deployable fitting-model assets for `/test3d`.
They contain a headless, human-proportioned upper body and separate garment meshes. The shared cotton
material is loaded at runtime from `textures/cotton-jersey-v1.png` so the shirt color can be changed in
the configurator.

Regenerate both GLB files after changing `src/components/test3d/humanMannequin.js`:

```bash
npm run generate:fitting-models
```

These are generated mannequin assets, not scans of real people. Do not describe them as size-accurate
or photorealistic fitting data.
