/**
 * Rules for the customer photos attached to an estimate request.
 *
 * Pure functions only (no browser APIs) so they're covered by `npm test`.
 * Photos are shrunk in the browser before upload (see components/photo-picker.tsx),
 * so these limits apply to the shrunk JPEGs, not the original camera files.
 */

export const PHOTO_LIMITS = {
  /** Most photos per request. */
  maxPhotos: 6,
  /** Longest side after shrinking, in pixels. Plenty to judge peeling paint or a stain. */
  maxDimension: 1600,
  /** JPEG quality for the shrunk copy (0 to 1). */
  jpegQuality: 0.8,
  /** Largest original file we'll try to open (phone photos are usually 2–8 MB). */
  maxOriginalBytes: 30 * 1024 * 1024,
  /** Largest single photo after shrinking. */
  maxPhotoBytes: 1.2 * 1024 * 1024,
  /** All photos together after shrinking. Keeps the request under hosting limits. */
  maxTotalBytes: 4 * 1024 * 1024,
} as const;

/** File types customers can pick. HEIC/HEIF are iPhone photos. */
export const ACCEPTED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"] as const;

/** A photo ready to send: always a shrunk JPEG stored as a data URL. */
export type AttachedPhoto = {
  id: string;
  name: string;
  dataUrl: string;
  /** Decoded size of the JPEG in bytes. */
  bytes: number;
  width: number;
  height: number;
};

/**
 * Checks a picked file before we try to open it.
 * Returns a customer-friendly error message, or null if it's fine to process.
 */
export function checkPickedFile(
  file: { name: string; type: string; size: number },
  alreadyAttached: number,
): string | null {
  if (alreadyAttached >= PHOTO_LIMITS.maxPhotos) {
    return `You can attach up to ${PHOTO_LIMITS.maxPhotos} photos. Remove one to add another.`;
  }
  const type = file.type.toLowerCase();
  const looksLikeHeic = /\.(heic|heif)$/i.test(file.name);
  if (type && !type.startsWith("image/")) {
    return `"${file.name}" isn't a photo. Please choose a JPG, PNG, or phone photo.`;
  }
  if (type && !(ACCEPTED_PHOTO_TYPES as readonly string[]).includes(type) && !looksLikeHeic) {
    return `"${file.name}" is a type of image we can't use. Please choose a JPG, PNG, or phone photo.`;
  }
  if (!type && !looksLikeHeic && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    return `"${file.name}" isn't a photo. Please choose a JPG, PNG, or phone photo.`;
  }
  if (file.size === 0) return `"${file.name}" is empty. Try taking the photo again.`;
  if (file.size > PHOTO_LIMITS.maxOriginalBytes) {
    return `"${file.name}" is too large (over ${Math.round(PHOTO_LIMITS.maxOriginalBytes / 1024 / 1024)} MB). Try a regular photo instead of a panorama or video still.`;
  }
  return null;
}

/** Scales width × height down to fit inside a square of `max` pixels, keeping the shape. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

const DATA_URL_RE = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/;

/** Decoded byte size of a base64 JPEG data URL, or -1 if it isn't one. */
export function dataUrlBytes(dataUrl: string): number {
  const match = DATA_URL_RE.exec(dataUrl);
  if (!match) return -1;
  const b64 = match[1]!;
  const padding = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return (b64.length * 3) / 4 - padding;
}

/** True if adding a photo of `bytes` keeps the total under the limit. */
export function fitsTotal(existing: readonly { bytes: number }[], bytes: number): boolean {
  return existing.reduce((s, p) => s + p.bytes, 0) + bytes <= PHOTO_LIMITS.maxTotalBytes;
}

/** Turns a camera file name into something safe to email, e.g. "IMG_2041.jpg". */
export function safePhotoName(name: string, index: number): string {
  const base = name
    .replace(/\.[^./\\]*$/, "") // drop the extension (not a folder path)
    .replace(/[^\w\- ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return `${base || `photo-${index + 1}`}.jpg`;
}

export type PhotoPayloadResult =
  | { ok: true; photos: { name: string; dataUrl: string; bytes: number }[] }
  | { ok: false; error: string };

/**
 * Server-side check of the photos in an estimate request.
 * Never trust the browser: re-check count, type, and size here.
 */
export function validatePhotoPayload(raw: unknown): PhotoPayloadResult {
  if (raw === undefined || raw === null) return { ok: true, photos: [] };
  if (!Array.isArray(raw)) return { ok: false, error: "The photos couldn't be read. Please attach them again." };
  if (raw.length > PHOTO_LIMITS.maxPhotos) {
    return { ok: false, error: `Please attach no more than ${PHOTO_LIMITS.maxPhotos} photos.` };
  }
  const photos: { name: string; dataUrl: string; bytes: number }[] = [];
  let total = 0;
  for (const [i, item] of raw.entries()) {
    const p = item as Partial<AttachedPhoto> | null;
    if (!p || typeof p.dataUrl !== "string" || typeof p.name !== "string") {
      return { ok: false, error: "One of the photos couldn't be read. Please remove it and try again." };
    }
    const bytes = dataUrlBytes(p.dataUrl);
    if (bytes <= 0) {
      return { ok: false, error: "One of the photos couldn't be read. Please remove it and try again." };
    }
    if (bytes > PHOTO_LIMITS.maxPhotoBytes) {
      return { ok: false, error: "One of the photos is too large. Please remove it and try again." };
    }
    total += bytes;
    photos.push({ name: safePhotoName(p.name, i), dataUrl: p.dataUrl, bytes });
  }
  if (total > PHOTO_LIMITS.maxTotalBytes) {
    return { ok: false, error: "The photos are too large together. Please remove one or two." };
  }
  return { ok: true, photos };
}

/** Runtime check for photos restored from the browser's session storage. */
export function isAttachedPhoto(x: unknown): x is AttachedPhoto {
  const p = x as AttachedPhoto | null;
  return (
    !!p &&
    typeof p.id === "string" &&
    typeof p.name === "string" &&
    typeof p.dataUrl === "string" &&
    typeof p.bytes === "number" &&
    dataUrlBytes(p.dataUrl) > 0
  );
}

/** Turns a validated JPEG data URL back into a file-like Blob for forwarding. */
export function dataUrlToBlob(dataUrl: string): Blob {
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: "image/jpeg" });
}

/**
 * Builds the request sent on to the estimate inbox (Formspree, Getform, ...).
 * Without photos it's plain JSON, exactly as before. With photos it's a
 * multipart form with each photo as a file field: photo-1, photo-2, ...
 */
export function buildForwardRequest(
  fields: Record<string, string | undefined>,
  photos: readonly { name: string; dataUrl: string }[],
): { body: string | FormData; headers: Record<string, string> } {
  if (!photos.length) {
    return {
      body: JSON.stringify(fields),
      headers: { "Content-Type": "application/json", Accept: "application/json" },
    };
  }
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) if (v !== undefined) form.append(k, v);
  form.append("photoCount", String(photos.length));
  photos.forEach((p, i) => form.append(`photo-${i + 1}`, dataUrlToBlob(p.dataUrl), p.name));
  // No Content-Type header: fetch sets the multipart boundary itself.
  return { body: form, headers: { Accept: "application/json" } };
}
