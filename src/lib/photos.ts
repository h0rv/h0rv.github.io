import { type CollectionEntry, getCollection } from "astro:content";
import type { ImageMetadata } from "astro";

// Published copies sit beside the roll's index.md. Draft copies stay one level deeper.
const files = import.meta.glob<{ default: ImageMetadata }>(
  "/content/photos/*/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}",
  { eager: true },
);
if (import.meta.env.DEV) {
  const { drafts } = await import("./draft-photos");
  Object.assign(files, drafts);
}

export type Photo = { name: string; src: ImageMetadata; caption?: string };

// Reuse the same generated images in the roll, cover grid and directory preview.
export function photoWidths(photo: Photo): number[] {
  const width = Math.min(photo.src.width, 2400);
  return [480, 960, 1600].filter((w) => w < width).concat(width);
}

export function photosFor(roll: CollectionEntry<"rolls">): Photo[] {
  return Object.entries(files)
    .filter(([path]) => path.split("/")[3] === roll.id)
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([path, mod]) => {
      const name = path.split("/").pop()!;
      return { name, src: mod.default, caption: roll.data.captions[name] };
    });
}

// Chapter boundaries are filenames, so adding a scan doesn't shift the remaining chapters.
export function chaptersFor(roll: CollectionEntry<"rolls">, photos: Photo[]) {
  const chapters = roll.data.chapters;
  const starts = chapters.map((chapter) => photos.findIndex((p) => p.name === chapter.start));
  return chapters.map((chapter, index) => {
    const start = starts[index];
    if (start < 0 || (index === 0 ? start !== 0 : start <= starts[index - 1])) {
      throw new Error(
        `${roll.id}: ${chapter.start} must start a chapter in photo order, beginning at the first image.`,
      );
    }
    return { ...chapter, id: `chapter-${index + 1}`, offset: start, photos: photos.slice(start, starts[index + 1]) };
  });
}

// Keep the reading order. Mix pairs and trios without stranding a single photo at the end.
export function spreadsFor(photos: Photo[], large: string[]) {
  const spreads: { group: Photo[]; focus: number; start: number }[] = [];
  for (let start = 0; start < photos.length; ) {
    const left = photos.length - start;
    const count = left <= 3 ? left : left === 4 || spreads.length % 3 === 1 ? 2 : 3;
    const group = photos.slice(start, start + count);
    const lead = group.findIndex((p) => large.includes(p.name));
    const focus = lead >= 0 ? lead : spreads.length % 2 === 0 ? count - 1 : 0;
    spreads.push({ group, focus, start });
    start += count;
  }
  return spreads;
}

export function coverFor(roll: CollectionEntry<"rolls">): Photo | undefined {
  const photos = photosFor(roll);
  return photos.find((p) => p.name === roll.data.cover) ?? photos[0];
}

export async function getRolls() {
  const rolls = await getCollection("rolls", (r) => import.meta.env.DEV || !r.data.draft);
  return rolls.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

const dates = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export function dateRange(start: Date, end?: Date) {
  return end ? dates.formatRange(start, end) : dates.format(start);
}

export function rollDate({ data }: CollectionEntry<"rolls">) {
  if (data.ongoing) return "ongoing";
  return dateRange(data.date, data.endDate);
}

export const rollMeta = (r: CollectionEntry<"rolls">) =>
  [rollDate(r), r.data.place, r.data.camera, r.data.film].filter(Boolean);
