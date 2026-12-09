/**
 * Tests for the photo-attachment rules (limits, file checks, server-side validation).
 * Run with:  npm test
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildForwardRequest,
  checkPickedFile,
  dataUrlBytes,
  dataUrlToBlob,
  fitsTotal,
  fitWithin,
  isAttachedPhoto,
  PHOTO_LIMITS,
  safePhotoName,
  validatePhotoPayload,
} from "../src/lib/photos.ts";

/** A data URL whose JPEG payload is `bytes` long (content doesn't matter for these checks). */
function fakeJpeg(bytes: number): string {
  return `data:image/jpeg;base64,${Buffer.alloc(bytes, 7).toString("base64")}`;
}

const MB = 1024 * 1024;

describe("checkPickedFile", () => {
  const photo = { name: "IMG_2041.jpg", type: "image/jpeg", size: 3 * MB };

  it("accepts normal phone photos, including iPhone HEIC", () => {
    assert.equal(checkPickedFile(photo, 0), null);
    assert.equal(checkPickedFile({ name: "a.png", type: "image/png", size: 1000 }, 0), null);
    assert.equal(checkPickedFile({ name: "IMG_1.HEIC", type: "image/heic", size: MB }, 0), null);
    // Some browsers give HEIC files no type at all.
    assert.equal(checkPickedFile({ name: "IMG_1.heic", type: "", size: MB }, 0), null);
  });

  it("rejects files that aren't photos", () => {
    assert.match(checkPickedFile({ name: "quote.pdf", type: "application/pdf", size: 1000 }, 0)!, /isn't a photo/);
    assert.match(checkPickedFile({ name: "notes", type: "", size: 1000 }, 0)!, /isn't a photo/);
    assert.match(checkPickedFile({ name: "x.svg", type: "image/svg+xml", size: 1000 }, 0)!, /can't use/);
  });

  it("rejects empty and huge files", () => {
    assert.match(checkPickedFile({ ...photo, size: 0 }, 0)!, /empty/);
    assert.match(checkPickedFile({ ...photo, size: PHOTO_LIMITS.maxOriginalBytes + 1 }, 0)!, /too large/);
  });

  it("stops at the photo limit", () => {
    assert.match(checkPickedFile(photo, PHOTO_LIMITS.maxPhotos)!, /up to 6 photos/);
    assert.equal(checkPickedFile(photo, PHOTO_LIMITS.maxPhotos - 1), null);
  });
});

describe("fitWithin", () => {
  it("shrinks big photos, keeping the shape", () => {
    assert.deepEqual(fitWithin(4032, 3024, 1600), { width: 1600, height: 1200 });
    assert.deepEqual(fitWithin(3024, 4032, 1600), { width: 1200, height: 1600 });
  });
  it("never enlarges small photos", () => {
    assert.deepEqual(fitWithin(800, 600, 1600), { width: 800, height: 600 });
  });
  it("handles broken sizes", () => {
    assert.deepEqual(fitWithin(0, 600, 1600), { width: 0, height: 0 });
    assert.deepEqual(fitWithin(Number.NaN, 600, 1600), { width: 0, height: 0 });
  });
});

describe("dataUrlBytes", () => {
  it("measures the decoded JPEG size", () => {
    for (const n of [1, 2, 3, 100, 1001]) assert.equal(dataUrlBytes(fakeJpeg(n)), n);
  });
  it("returns -1 for anything that isn't a base64 JPEG data URL", () => {
    assert.equal(dataUrlBytes("data:image/png;base64,AAAA"), -1);
    assert.equal(dataUrlBytes("https://example.com/a.jpg"), -1);
    assert.equal(dataUrlBytes("data:image/jpeg;base64,<script>"), -1);
    assert.equal(dataUrlBytes(""), -1);
  });
});

describe("fitsTotal", () => {
  it("keeps the total under the limit", () => {
    assert.equal(fitsTotal([{ bytes: MB }, { bytes: MB }], MB), true);
    assert.equal(fitsTotal([{ bytes: PHOTO_LIMITS.maxTotalBytes }], 1), false);
  });
});

describe("safePhotoName", () => {
  it("strips odd characters and always ends in .jpg", () => {
    assert.equal(safePhotoName("IMG_2041.HEIC", 0), "IMG_2041.jpg");
    assert.equal(safePhotoName("../../etc/passwd", 0), "etc passwd.jpg");
    assert.equal(safePhotoName("<>.png", 2), "photo-3.jpg");
  });
});

describe("validatePhotoPayload", () => {
  const ok = { name: "kitchen.jpg", dataUrl: fakeJpeg(200_000) };

  it("accepts no photos", () => {
    assert.deepEqual(validatePhotoPayload(undefined), { ok: true, photos: [] });
    assert.deepEqual(validatePhotoPayload([]), { ok: true, photos: [] });
  });

  it("accepts good photos and cleans up their names", () => {
    const r = validatePhotoPayload([ok, { ...ok, name: "wall?.jpg" }]);
    assert.ok(r.ok);
    assert.deepEqual(r.photos.map((p) => [p.name, p.bytes]), [
      ["kitchen.jpg", 200_000],
      ["wall.jpg", 200_000],
    ]);
  });

  it("rejects too many photos", () => {
    const r = validatePhotoPayload(Array.from({ length: PHOTO_LIMITS.maxPhotos + 1 }, () => ok));
    assert.equal(r.ok, false);
  });

  it("rejects non-JPEG or malformed data", () => {
    for (const bad of [
      "nope",
      [{ name: "a.jpg" }],
      [{ name: "a.jpg", dataUrl: "data:image/png;base64,AAAA" }],
      [{ name: 5, dataUrl: fakeJpeg(10) }],
      [null],
    ]) {
      assert.equal(validatePhotoPayload(bad).ok, false, JSON.stringify(bad).slice(0, 60));
    }
  });

  it("rejects a photo that's too big, and photos too big together", () => {
    assert.equal(validatePhotoPayload([{ name: "a.jpg", dataUrl: fakeJpeg(PHOTO_LIMITS.maxPhotoBytes + 1) }]).ok, false);
    const big = { name: "b.jpg", dataUrl: fakeJpeg(PHOTO_LIMITS.maxPhotoBytes) };
    const count = Math.ceil(PHOTO_LIMITS.maxTotalBytes / PHOTO_LIMITS.maxPhotoBytes) + 1;
    const r = validatePhotoPayload(Array.from({ length: Math.min(count, PHOTO_LIMITS.maxPhotos) }, () => big));
    assert.equal(r.ok, false);
    assert.match(!r.ok ? r.error : "", /too large together/);
  });
});

describe("isAttachedPhoto", () => {
  it("only accepts well-formed stored photos", () => {
    assert.equal(isAttachedPhoto({ id: "1", name: "a.jpg", dataUrl: fakeJpeg(10), bytes: 10, width: 1, height: 1 }), true);
    assert.equal(isAttachedPhoto({ id: "1", name: "a.jpg", dataUrl: "x", bytes: 10 }), false);
    assert.equal(isAttachedPhoto(null), false);
  });
});

describe("forwarding to the estimate inbox", () => {
  it("rebuilds the JPEG bytes exactly", async () => {
    const blob = dataUrlToBlob(fakeJpeg(300));
    assert.equal(blob.type, "image/jpeg");
    assert.equal(blob.size, 300);
    assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), new Uint8Array(300).fill(7));
  });

  it("sends plain JSON when there are no photos", () => {
    const r = buildForwardRequest({ name: "Pat", message: undefined }, []);
    assert.equal(r.body, JSON.stringify({ name: "Pat" }));
    assert.equal(r.headers["Content-Type"], "application/json");
  });

  it("sends a multipart form with one file per photo", () => {
    const r = buildForwardRequest({ name: "Pat", message: undefined }, [
      { name: "a.jpg", dataUrl: fakeJpeg(10) },
      { name: "b.jpg", dataUrl: fakeJpeg(20) },
    ]);
    assert.ok(r.body instanceof FormData);
    assert.equal(r.headers["Content-Type"], undefined);
    assert.equal(r.body.get("name"), "Pat");
    assert.equal(r.body.has("message"), false);
    assert.equal(r.body.get("photoCount"), "2");
    const second = r.body.get("photo-2") as File;
    assert.equal(second.name, "b.jpg");
    assert.equal(second.size, 20);
  });
});
