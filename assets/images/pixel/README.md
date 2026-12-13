# Pixel icons · THE TIU

16 original transparent PNG sprites: five class emblems and all eleven consumable items. Every production sprite is exactly **16×16 pixels**, with at most six opaque colors and binary alpha.

- `classes/`: fighter, assassin, mage, healer, summoner.
- `items/`: Bim Bim, energy drink, camera, flash, electric pulse orb, sensor trap, antidote, tainted Bim Bim, tainted core, tainted shroud, cardboard armor.
- `atlas.png`: 64×64 atlas, four columns; order follows `manifest.json` (five classes, then eleven items).
- `preview.png`: 8× nearest-neighbor enlargement of that atlas for review; not loaded by the game.
- `manifest.json`: exact final prompt for every sprite, palettes and source generation filenames. Generated using the built-in `image_gen` tool, then exported with nearest-neighbor sampling and palette reduction as requested.

Class symbols take role-level inspiration from FGO (shield, paired blades, spellbook, alchemy, summoning). These are original icons. Existing character portraits remain in use.

The renderer in `src/game_assets.js` uses the individual sprites in the inventory, shop, crafting, class result, profile and combat. CSS displays them at integer multiples with pixel rendering; missing images fall back to the existing glyph.

To reproduce exports from the saved original generated images:

```powershell
./tools/export_pixel_assets.ps1 -SourceRoot 'C:/path/to/generated_images/session'
```
