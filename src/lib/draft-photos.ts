import type { ImageMetadata } from "astro";

// This whole module is excluded from production. Astro emits even unused eager image imports.
export const drafts = import.meta.glob<{ default: ImageMetadata }>(
  "/content/photos/*/drafts/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}",
  { eager: true },
);
