/**
 * Shared rules for the "Our Activities" media gallery, used by both the admin
 * upload form and the API route so the two can never disagree.
 *
 * Pure module — no server-only imports — so it is safe to import from client
 * components, route handlers, and middleware alike.
 */

export type MediaType = "image" | "video";

/** A media record as returned by `GET /api/media` (metadata only, no binary). */
export type MediaItem = {
  _id: string;
  type: MediaType;
  title: string;
  contentType: string;
  size: number;
  createdAt: string;
};

/** Binary for an item is streamed from this URL. */
export function mediaSrc(id: string): string {
  return `/api/media/${id}`;
}

/* ------------------------------ Upload limits ----------------------------- */

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
] as const;

export const ALLOWED_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/ogg",
  "video/quicktime",
] as const;

/** `accept` attribute for the file input of a given media type. */
export function acceptFor(type: MediaType): string {
  return (
    type === "image" ? ALLOWED_IMAGE_TYPES : ALLOWED_VIDEO_TYPES
  ).join(",");
}

export function maxBytesFor(type: MediaType): number {
  return type === "image" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
}

/** Coerce an untrusted value into a MediaType, or null when it isn't one. */
export function parseMediaType(value: unknown): MediaType | null {
  return value === "image" || value === "video" ? value : null;
}

/**
 * Validate a file against the rules for its declared type.
 * Returns a human-readable reason it was rejected, or null when it's valid.
 */
export function validateMediaFile(
  type: MediaType,
  file: { type?: string; size?: number } | null | undefined
): string | null {
  if (!file || !file.size) return "Please choose a file to upload.";

  const allowed: readonly string[] =
    type === "image" ? ALLOWED_IMAGE_TYPES : ALLOWED_VIDEO_TYPES;

  // Browsers occasionally report an empty type for exotic containers; the
  // extension allowlist on the input has already filtered those, so only reject
  // a type we can positively identify as wrong.
  if (file.type && !allowed.includes(file.type)) {
    return type === "image"
      ? "Unsupported image format. Use JPG, PNG, WebP, GIF, or AVIF."
      : "Unsupported video format. Use MP4, WebM, OGG, or MOV.";
  }

  const max = maxBytesFor(type);
  if (file.size > max) {
    return `${type === "image" ? "Image" : "Video"} is too large. Maximum size is ${formatBytes(max)}.`;
  }

  return null;
}

/** Compact human-readable byte size, e.g. "4.2 MB". */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}
