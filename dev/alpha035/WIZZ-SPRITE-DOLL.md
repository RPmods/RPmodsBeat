# WizzSv · Sprite Doll v1

Scope: ruby (WizzSv) only. The other four artists retain the existing continuous renderer. No inventory, purchase, profile or Firebase migration.

## Rendering
- Keep the original base art, hair/eye/cloth textures, material variants, Encore bolero and accessory/rarity metadata. Compose the equipped outfit before extracting two rigid images.
- Both images use the 480×480 reference coordinate system. The head follows the existing ruby contour, neck pivot [240,232], rotation ±2.2°. The body includes 6 reference pixels of overlap to avoid gaps. The original complete image is the neutral and failure fallback. The character root moves uniformly; limbs are not individually animated.
- Hair and equipped eyes move with the head. The icon uses its existing wardrobe placement. Rarity effects remain independent.
- No legacy blink for Wizz. Happy/sad use the existing mouth-only PNGs, selected discretely. No eyelid animation until hand-drawn compatible open/half/closed frames exist.
- Preserve the established choreography timeline, update API, audio/notes, transitions and rendering preferences for other characters. The tutorial uses its separate existing expression portraits; these were already independent of the old mesh.
- The derived pieces are cached per composed texture; the shared cache is capped at six, and active instances retain their references. Failed extraction uses the intact costume, not the mesh.
- Canvas rendering for Wizz is intentional on PC and mobile; the existing Pixi mesh is still used by other characters when enabled.

## Acceptance
- All Wizz-compatible catalog assets resolve in standard/HD, including material recolors and full sets.
- Geometry tests verify no limb/eye deformation and rigid distances; browser surface tests verify actual alpha coverage and retain the original Canvas/WebGL checks for the other artists.
- Review neck seam and hair tips at full resolution, left/right tilt, greeting, results, several outfits, eye colors, crown and other accessories on PC/mobile. No new drawn head/body assets were created: the contour is derived from the original flattened artwork, so visual approval remains necessary.
- Rollback: revert this PR without migrating profiles or deleting assets. For future improvements, author independent head/neck artwork and alternate body poses; do not force synthetic arm movement or eyelid scaling.

References: MDN CanvasRenderingContext2D.drawImage and imageSmoothingEnabled; PixiJS scene objects / sprite pivots.
