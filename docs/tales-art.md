# Tales of Sagar cover art

The shelf uses the original [cover sheet](../apps/web/public/game/tales-atlas.webp). It was generated with the built-in imagegen tool and encoded as WebP. Each tile is square. The cover numbers in `apps/web/features/game/library.ts` start at 0 and run across each row from the top left. The UI renders the chapter names separately so they can be edited without changing the artwork.

## Generation prompt

```text
Use case: original print illustration for a web game's book library. Create a SINGLE SQUARE SPRITE ATLAS of nine different storytelling illustrations in an exactly aligned 3x3 grid, for 9 clothbound storybook covers. Nine completely square, equal tiles. Absolutely flush from edge to edge with NO gutters, dividers, typography, numbers, symbols, margins, borders, frames, book mockups or page curl. The edges of adjacent tiles touch. Each square tile is its own full bleed artwork, subject centered, with breathing room around subject.
Art direction: stunning vintage children's book jackets from an ocean adventure series, woodcut and gouache screenprint on cloth, intricate linework, authentic rough flecks, golden metallic ink, rich inky darks, warm golden lights, painterly illustrative, very graphic, high contrast even at thumbnail size, delicate engraved wave patterns. No photographic or 3D style. No text anywhere.
Top row left: the HERO illustration, a beautiful teal green giant sea turtle swimming diagonally toward lower right through starry space, with a tiny grassy village, large tree and golden glowing cottage perched on its shell. Golden crescent moon, trails of stars and spirals of turquoise waves on deep midnight navy. Top center: a brass mechanical robot in an orange sunset surrounded by cinnabar-red mountains. Top right: golden conch shell in twisting jade seaweed against deep emerald green underwater.
Middle row left: a humpback whale leaping in swirling indigo ocean at night with stars. Middle center: giant old tree with golden glowing fruits on a tiny rocky island against a deep forest green sky. Middle right: a beautiful kingfisher carrying a rolled letter, surrounded by clouds on a rich terracotta background.
Bottom row left: a white and gold lighthouse among dark teal stormy waves. Bottom center: an antique brass compass on a midnight wine red navigational chart. Bottom right: sailing ship with golden sails exploring a dark ocean under a radiant golden sun on dark cobalt blue. Make this a clean precise 3 by 3 contact sheet of illustrations.
```
