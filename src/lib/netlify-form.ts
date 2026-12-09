/**
 * Sends estimate requests (and photos) to Netlify Forms.
 *
 * How it works: public/__forms.html declares a hidden form named
 * "estimate-request". When the site deploys, Netlify finds it and starts
 * accepting submissions for it. The quote form then POSTs its fields and photos
 * to that static file as multipart/form-data. Submissions show up in the
 * Netlify dashboard under Forms, and Netlify can email them to Al.
 *
 * No React or browser-only APIs here, so it's covered by `npm test`.
 */
import { dataUrlToBlob, PHOTO_LIMITS } from "./photos.ts";

/** Must match the `name` of the form in public/__forms.html. */
export const NETLIFY_FORM_NAME = "estimate-request";

/** The static file Netlify scans for the form, and where submissions are posted. */
export const NETLIFY_FORM_PATH = "/__forms.html";

/** Every field the quote form sends. public/__forms.html must declare all of them. */
export const NETLIFY_FORM_FIELDS = [
  "form-name",
  "bot-field",
  "name",
  "email",
  "phone",
  "propertyType",
  "job",
  "scope",
  "contactMethod",
  "message",
  "photoCount",
  ...Array.from({ length: PHOTO_LIMITS.maxPhotos }, (_, i) => `photo-${i + 1}`),
] as const;

/**
 * Builds the multipart body Netlify Forms expects. Netlify takes one file per
 * file field, so photos go in photo-1 … photo-6.
 */
export function buildNetlifySubmission(
  fields: Record<string, string | undefined>,
  photos: readonly { name: string; dataUrl: string }[],
): FormData {
  const form = new FormData();
  form.append("form-name", NETLIFY_FORM_NAME);
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    if (!(NETLIFY_FORM_FIELDS as readonly string[]).includes(key)) {
      throw new Error(`Field "${key}" isn't declared in ${NETLIFY_FORM_PATH}. Netlify would silently drop it.`);
    }
    form.append(key, value);
  }
  const sending = photos.slice(0, PHOTO_LIMITS.maxPhotos);
  form.append("photoCount", String(sending.length));
  sending.forEach((p, i) => form.append(`photo-${i + 1}`, dataUrlToBlob(p.dataUrl), p.name));
  return form;
}
