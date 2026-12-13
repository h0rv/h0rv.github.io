# Photos

Each folder is a **roll**: a trip, a month, a walk, or an ongoing set like `food/`.
Name it `YYYY-MM-name/` (or anything, for ongoing ones) and put the pictures in it.

```
content/photos/
  2026-09-portugal/
    index.md        title, date, place, camera, film, tags (all but title and date optional)
    drafts/         private web copies, visible only in the dev server
      01.jpg        photos show in file name order
      02.jpg
  food/
    index.md        ongoing: true
```

Keep the originals and a backup outside Git. Put just the pictures you want to publish in a separate folder. For a new roll, create its `index.md` with `draft: true` first. For example:

```sh
mise run import-photos 2026-09-portugal "$HOME/Pictures/Portugal picks"
node src/dev/photos.mjs --check
mise run dev
```

The importer reads the top level of that folder. It accepts JPEG, TIFF, PNG, WebP and AVIF. For HEIC and HEIF it uses `sips` on macOS. It leaves the originals alone, refuses to overwrite files, and prints the total size of the new copies. It rotates each photo, limits the long edge to 2400 pixels without enlarging smaller images, and saves an sRGB JPEG at quality 92 without the original metadata. The site builds responsive WebP images. Only commit the JPEG copies and the roll's `index.md`.

Check `/photos/2026-09-portugal` locally. While `draft: true`, the importer puts the copies inside `drafts/`. Git ignores this directory, and Astro loads it only in development. Do not put private files beside `index.md`, even in a draft. Astro can copy them to the public build without linking to them.

To publish, confirm the dates, move the approved copies from `drafts/` next to `index.md`, remove `draft: true`, and run the metadata check again. Check the filenames and images before staging them. Anyone can see files committed to the public repository.

If you already copied photos into a roll, `mise run photos` cleans those copies **in place**. Do not use that folder to store your only originals.

Optional extras in `index.md`:

```yaml
cover: 03.jpg              # defaults to the first photo
captions:
  03.jpg: Francesinha, obviously
```

For a trip with multiple stops, add `chapters` to switch from a long roll to a contact sheet with a full size viewer. Each chapter starts at the given filename and runs until the next chapter. The first must start at the first photo. Dates are optional except for the trip start. Use `endDate` for the confirmed return date. `highlights` selects up to three homepage photos in the order listed. If you omit it, the homepage shows the cover alone. The gallery lays out pairs and trios in file order. Add filenames to `large` to pick which photos get more space. The first pick in each group wins. Without a pick the gallery alternates sides.

```yaml
highlights: [15.jpg, 33.jpg, 44.jpg]
large: [05.jpg, 15.jpg, 33.jpg]
chapters:
  - title: Porto
    start: 01.jpg
  - title: Vinho Verde
    start: 19.jpg
```

Body text under the frontmatter shows above the photos, if you write any.
