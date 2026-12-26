# Sagar village art

See [building artwork](building-art.md) for the nine designs and their three construction stages. The former workshop and task buildings are archived here for reference.

## Title sign

Built-in imagegen used the supplied bilingual sign as the edit target. The [transparent source](village-source/sagar-sign.png) is exported as a [600 × 300 WebP](../apps/web/public/game/sagar-sign.webp). The lettering is part of the artwork.

### Generation prompt

Use the uploaded SAGAR wooden game title image as the edit target. Isolate ONLY the complete wooden plaque with its two rows of gold lettering and the gold bar above. Remove the entire blue background, stars and all outside glows to transparent alpha. Keep the sign itself as faithful as possible to the supplied image. Preserve the exact text "SAGAR" in chunky golden Luckiest Guy style uppercase block letters and "सागर" in bold golden Devanagari centered underneath it. Preserve spelling, the bevel highlights, dark extrusions, wooden plank silhouette and nail heads, and the gold horizontal bar above. Sharp high contrast for a small game logo. No other text, no border, no star or outside effects. Center on a wide landscape canvas, fit the entire wooden sign snugly edge to edge with just a thin transparent margin at left and right.

## Isometric meadow and village

The two transparent PNGs below were created with built-in imagegen in reference-image mode. The game loads WebP exports via `apps/web/features/game/assets.config.ts`. Phaser draws the roads, placement grid and shadows in the same 2:1 projection.

### Meadow

Reference [original meadow](village-source/meadow.webp). The [1536 × 1024 source](village-source/iso-meadow.png) supplies the [runtime meadow](../apps/web/public/game/iso-meadow.webp).

#### Generation prompt

Edit this Sagar transparent game sprite for a spacious isometric village building map. Make the shell meadow noticeably larger and more expansive, seen from a slightly HIGHER overhead, diagonal three-quarter camera. ONLY change the grassy shell and rim. Raise the entire back grassy edge of the shell toward the top of the image (near y=60 of 1024) and extend left and right edges out slightly, keep the lower front shell rim and feet in place. Aim for a very broad, gently rounded diamond-shaped meadow as the dominant focal point. Preserve the original sleeping turtle with its sweet closed smiling eyes, turquoise pattern, golden belly, head and detailed flippers at EXACT ORIGINAL size and positions for the animation joints. Keep full turtle visible in frame. Let the topmost rear fin peek out behind the wider shell. Luminous velvety spring-green grass, with a subtle natural checker of alternating lighter grass tones like mown grass, extremely subtle large rhombus-shaped patches of grass on the diagonal 2:1 isometric diamond axes to express perspective. No lines or outlines on grass. Center totally empty for a builder game. Very narrow organic rim of warm golden stones, ivy and a few tiny flowers only at perimeter. Remove central flowers and distracting clutter. High-end detailed hand-painted fantasy illustration with warm sunlight. No buildings, no grid lines, no paths, no text, no icons and no props. Match the reference landscape format 1536x1024, true transparent background.

### Village sprites

References [Workshop](village-source/workshop.webp) and [original atlas](village-source/village.webp). The [1254 × 1254 source](village-source/iso-village.png) supplied the [former atlas](village-source/iso-village.webp). The four 627 × 627 frames are Workshop, Shield Dome, Heart Core and starter tent in reading order. The Memory Tree used frame zero from the original atlas.

#### Generation prompt

Create exactly one SQUARE 2 x 2 sprite atlas with four separated miniature buildings for Sagar's original mobile village builder. The first reference shows the robot workshop, the second reference is our original village sheet for visual style. Repaint from a HIGHER, true ISOMETRIC diagonal top-down strategy game camera, 45 degrees around and looking down at 32 degrees. Emphasize rich glorious roofs. All buildings aligned to identical 2:1 diamond grid axes. Each building sits on its own very thin square foundation projected as an isometric diamond, a single corner pointing directly DOWN, parallel sides sloping 1 up for 2 across. Show an equal amount of TWO sides of every building as well as the top. All front doors or stairways face diagonally down-right. Vertical lines stay vertical. NO front-on views. Render chunky stylized hand-painted miniature fantasy architecture with the same vibrant turquoise and golden yellow color palette and warm upper left light as the references. TOP LEFT ONLY: a squat detailed robot workshop with teal roof shingles, amber window, brass chimney back left, gear crest and open crafting counter facing diagonal right. TOP RIGHT ONLY: luminous aqua open-air shield dome, arched magic ribs on stone columns, square foundation, little wood scaffolding and lanterns. BOTTOM LEFT ONLY: glowing mint crystal cluster on ancient square diamond-oriented carved stone platform with 3 steps and turquoise runes. BOTTOM RIGHT ONLY: tiny orange canvas A-frame tent with triangular opening facing down right on a wooden deck with amber hanging lantern, tiny crates and a blue map on a bench. Make each object fully visible inside its own quadrant, centered, visually balanced and similar size. 8% clear margin around all edges of each sprite. Clear gaps. Transparent background between and around all four. No text, no labels, no visible grid, no connecting terrain, no exterior cast shadows, no bleed or clipping, no large grass patches, no tree.

## Earlier artwork

The two original PNGs were made with the built-in imagegen tool using `docs/village-source/sagar.webp` as the reference. The original artwork stays available. The archived WebP exports are `docs/village-source/meadow.webp` and `docs/village-source/village.webp`. 

## Empty meadow

`docs/village-source/meadow.png` is a 1536 × 1024 transparent sprite. The head and front flippers pivot around the neck and shoulders defined in `turtle.ts`.

### Generation prompt

Edit this Sagar turtle game sprite. Produce the empty starter meadow version of this exact same sleeping turtle. Completely remove all the structures on its broad grassy shell, the large tree and its stars, magic crystal and plinth, dome and scaffolding, paths and lanterns. Replace those areas with continuous beautiful clean lush softly textured bright sunlit green meadow grass, tiny flowers, delicate grass tufts and a few stones only on the outer rim. Nothing built on the meadow. Keep the big unobstructed grassy playable area of shell. Match this turtle's exact full anatomy and composition, including its large sleeping smiling closed-eyed head at bottom right, front flippers, rear flippers, rich golden and turquoise shell rim, ivy, warm magical highlights and highly detailed painterly video-game style. Preserve its position, proportions, angle, scale and every detail outside the construction area. Entire turtle in shot, no clipping, landscape 1536 x 1024. Fully transparent background outside turtle silhouette, no drop shadow, no ground, no text or interface.

## Construction sprites

`docs/village-source/village.png` is a 1254 × 1254 transparent sheet. Read its four 627 × 627 frames left to right, top to bottom. The original powered Workshop used the original `docs/village-source/workshop.webp`.

### Generation prompt

Use the supplied Sagar turtle village as the style and object reference for ONE production game sprite sheet. Square transparent PNG divided into exact 2x2 equal quadrants, NO visible grid lines. Four separate, centered, fully isolated miniature game buildings. Each entire object fits within its own square cell with transparent empty margin on all sides. All in same painterly rich warm 3/4 top-down perspective, premium lush hand-painted cozy fantasy game quality like reference. TOP LEFT: the reference lush turquoise magical tree with golden glowing hanging star fruits and chunky curling roots with rocks and flowers. TOP RIGHT: the reference round stone plinth with luminous turquoise protective arch dome and wooden scaffolding, amber lanterns. BOTTOM LEFT: the reference cluster of glowing mint crystals on round carved stone dais with 3 tiny stone steps facing viewer. BOTTOM RIGHT: small pioneer camp with a warm glowing orange and ivory canvas tent, crates, rolled blueprints and amber lantern on a wooden pole, a tiny wooden workbench to one side. Each sprite has its own compact base, a few tufts of grass directly at its base and soft small contact shadow only. No turtle, no connecting ground, no text, no words, no labels, no numbers, no character, no background, no outer glow outside silhouette. Keep generous clear transparent gutters between sprites. Make the four objects large and balanced within each separate quadrant.
