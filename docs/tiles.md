# The tile pictures

Every tile in the game is a picture in `src/tiles/`. Replace a file with another
one of the same name and the app uses it from the next build on; nothing else
has to change.

| File | Used for |
| --- | --- |
| `green-01.png` … `green-13.png` | the green tiles; also `pink-`, `purple-` and `yellow-` |
| `joker.png` | the joker |
| `joker-on-table.png` | a joker standing for a tile: leave the lower part empty, the game writes the number there |
| `green-blank.png`, `pink-blank.png`, `purple-blank.png`, `yellow-blank.png`, `joker-blank.png` | clay without a number, behind the letters of the logo |

- PNG with a transparent background, 360 × 485 pixels. Another size works if the
  proportions stay the same.
- The tile fills the whole picture. The game adds the shadow and the coloured
  rings itself, and they follow rounded corners of 112 pixels.

## Changing them from an iPad

1. Edit the tile and export it as **PNG**, with exactly the same file name.
2. In the browser, open the `src/tiles` folder of the repository on github.com and
   choose **Add file › Upload files**.
3. Add the changed pictures and press **Commit changes**. Files with the same name
   are replaced.
4. The players see the new tiles after the next build (see `docs/ios.md` for
   TestFlight).
