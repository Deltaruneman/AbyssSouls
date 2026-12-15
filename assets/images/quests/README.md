# Quest sprites

Seven original transparent sprites generated with the built-in image_gen tool, then exported with nearest-neighbor sampling, binary alpha and a shared 32-color palette for a consistent 32-bit era pixel style.

The five mini-bosses and fog gate use 64×96 native pixels. Friend uses 64×80 native pixels. Canvas and CSS preserve hard pixel edges. The game loads the individual PNGs. `preview.png` displays the exact exports at 3×.

`manifest.json` records every final prompt, generated source filename, dimensions, palette and production path. Recreate the exports with `tools/export_quest_assets.ps1 -SourceRoot <generated image folder>`.

The original painterly drafts are excluded. All sprites in this directory use the final pixel generation prompts.
