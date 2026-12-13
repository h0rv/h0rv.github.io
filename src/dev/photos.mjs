// mise run photos: clean the web copies in place. Never put masters in the repo.
// mise run import-photos <roll> <folder>: create web copies without modifying originals.
// node src/dev/photos.mjs --check: read-only check used by CI.
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { parse } from "yaml";

const ROOT = fileURLToPath(new URL("../../content/photos/", import.meta.url));
const MAX = 2400;
const supported = /\.(jpe?g|heic|heif|tiff?|webp|png|avif)$/i;
const needsConversion = /\.(heic|heif|tiff?)$/i;

async function isDraft(dir) {
  const markdown = await readFile(join(dir, "index.md"), "utf8");
  const header = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!header) throw new Error(`Expected frontmatter in ${dir}/index.md`);
  return parse(header[1]).draft === true;
}

async function pictures(dir) {
  return (await readdir(dir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && supported.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

async function needsCleaning(file) {
  if (needsConversion.test(file)) return true;
  const m = await sharp(file).metadata();
  return Math.max(m.width, m.height) > MAX || m.exif || m.xmp || m.iptc || m.comments?.length || m.orientation > 1;
}

async function encode(file, ext) {
  // macOS can decode iPhone HEIC even when Sharp can't. Avoid a lossy intermediate JPEG.
  let temporary;
  try {
    if (/\.hei[cf]$/i.test(file)) {
      temporary = await mkdtemp(join(tmpdir(), "horv-photos-"));
      const png = join(temporary, "decoded.png");
      execFileSync("sips", ["-s", "format", "png", file, "--out", png], { stdio: "ignore" });
      file = png;
    }
    const image = sharp(file).autoOrient().resize({ width: MAX, height: MAX, fit: "inside", withoutEnlargement: true });
    // Sharp converts to sRGB and drops metadata unless explicitly told to keep it.
    if (ext === ".png") return await image.png().toBuffer();
    if (ext === ".webp") return await image.webp({ quality: 90 }).toBuffer();
    if (ext === ".avif") return await image.avif({ quality: 80 }).toBuffer();
    return await image.jpeg({ quality: 92, mozjpeg: true }).toBuffer();
  } finally {
    if (temporary) await rm(temporary, { recursive: true, force: true });
  }
}

async function importPhotos(roll, source) {
  if (!roll || !source || basename(roll) !== roll || roll.startsWith(".")) {
    throw new Error("Usage: mise run import-photos <existing-roll-name> <source-folder>");
  }
  const base = join(ROOT, roll);
  const dir = (await isDraft(base)) ? join(base, "drafts") : base;
  if (dir !== base) await mkdir(dir, { recursive: true });
  const names = await pictures(source);
  if (!names.length) throw new Error("No supported pictures in the source folder.");
  const taken = new Set((await readdir(dir)).map((name) => name.toLowerCase()));
  const jobs = names.map((name) => {
    const target = `${basename(name, extname(name))}.jpg`;
    if (taken.has(target.toLowerCase()))
      throw new Error(`Refusing to overwrite ${roll}/${target}. Rename the input or use a fresh folder.`);
    taken.add(target.toLowerCase());
    return { name, target };
  });
  let total = 0;
  for (const { name, target } of jobs) {
    const bytes = await encode(join(source, name), ".jpg");
    await writeFile(join(dir, target), bytes, { flag: "wx" });
    total += bytes.length;
    console.log(`${roll}/${target} (${Math.ceil(bytes.length / 1024)} KiB)`);
  }
  console.log(`${jobs.length} photos, ${(total / 1024 ** 2).toFixed(1)} MiB. Source folder unchanged.`);
}

async function clean(check) {
  const dirty = [];
  let count = 0;
  for (const roll of await readdir(ROOT, { withFileTypes: true })) {
    if (!roll.isDirectory()) continue;
    const base = join(ROOT, roll.name);
    const draft = await isDraft(base);
    if (draft && (await pictures(base)).length) {
      throw new Error(`${roll.name}: move unpublished images into drafts/ before building.`);
    }
    const dir = draft ? join(base, "drafts") : base;
    if (draft && !(await readdir(base)).includes("drafts")) continue;
    for (const name of await pictures(dir)) {
      const file = join(dir, name);
      count++;
      if (!(await needsCleaning(file))) continue;
      dirty.push(`${roll.name}/${name}`);
      if (check) continue;
      const out = file.replace(needsConversion, ".jpg");
      const bytes = await encode(file, extname(out).toLowerCase());
      if (out !== file) {
        await writeFile(out, bytes, { flag: "wx" });
        await rm(file);
      } else {
        await writeFile(`${out}.tmp`, bytes, { flag: "wx" });
        await rename(`${out}.tmp`, out);
      }
      console.log(`cleaned ${roll.name}/${basename(out)}`);
    }
  }
  if (check && dirty.length) {
    console.error(`Run mise run photos before publishing. These files need cleaning:\n  ${dirty.join("\n  ")}`);
    process.exitCode = 1;
  } else {
    console.log(`${count} photos checked, ${dirty.length} cleaned`);
  }
}

const [action, ...args] = process.argv.slice(2);
if (action === "--import" && args.length === 2) await importPhotos(...args);
else if ((!action || action === "--check") && !args.length) await clean(action === "--check");
else throw new Error("Expected --check, --import <roll> <source-folder>, or no arguments.");
