# Blender human base preview

`male-base-v1.glb` and `female-base-v1.glb` are used by `/human-preview` and the
clothing slide on the product detail page.
The existing `/test3d` assets and saved previews are unchanged.

## Provenance and license

- Publisher: Blender Studio and community contributors.
- Bundle: **Human Base Meshes v1.4.1**, realistic male/female bodies and their eyes.
- Source and license listing: https://www.blender.org/download/demo-files/ (Asset Bundles).
- Exact download: https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip
- License: **CC0 1.0 Universal**, https://creativecommons.org/publicdomain/zero/1.0/
- The bundle's `README` text explicitly states that all provided assets are public domain under CC0.
  An unrelated legacy `License` text in the same blend refers to the Rain Rig; no Rain Rig is used here.

## Changes for this project

The original anatomy is retained. One multiresolution level is evaluated, the body and eyes are
centered and grounded, both models are normalized to a display height of 1.8 units, and sculpting
materials are replaced by neutral PBR materials. Each short-sleeve shirt is cut as a single
connected mesh from the body's evaluated surface, with smooth neckline, hem, and angled cuffs.
The starting mesh has a 25 mm offset and extra room at the hem. Blender settles it for 35 frames
against a reduced collision copy of the body, then smooths the underarms, sleeve openings, and
lower-chest side folds. The simulation is baked into the exported GLBs; the website does not run
cloth physics.
The browser applies shirt color and front artwork locally. The front artwork is an offset UV-mapped
surface patch that follows the final shirt mesh, so it remains attached when the model rotates. The
shirt keeps its front print surface and stays under 2 MiB in each GLB.
No remote CDN, decoder or paid API is needed.

These are unrigged, static anatomical bases with a mannequin finish, not photoreal scans. Equal
display heights do not represent real measurements. The shirt is a static snapshot of a cloth
simulation, not a fit prediction for the listed product; body-shape morph targets are not included.

## Reproduce (Blender 4.5 LTS)

Download and extract the official bundle, then run from the frontend repository:

```text
blender --background --factory-startup --disable-autoexec --python scripts/export-blender-human.py -- /absolute/path/to/human_base_meshes_bundle.blend
```

The script does not modify the downloaded source. Only the resulting two GLBs are needed to run
the website; Blender and the source bundle are not production dependencies.
