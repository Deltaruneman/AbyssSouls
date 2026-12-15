# Crafting materials

Four original 32×32 pixel sprites generated with the built-in image_gen tool for the 32-bit era style used by the quest assets. The exports share the quest palette, preserve hard pixel edges and use binary transparency. `preview.png` shows the final sprites at 3×.

The ground renderer displays the actual material or consumable sprite and its name. These material sprites are also used in the inventory.

The final prompts, source filenames, palette and production paths are recorded in `manifest.json`. Export again with `tools/export_quest_assets.ps1 -SourceRoot <generated images directory> -AssetDirectory assets/images/components -Trim`.
