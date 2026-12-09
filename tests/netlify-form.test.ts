/**
 * Tests for Netlify Forms delivery.
 * Run with:  npm test
 *
 * Netlify silently drops any field that isn't declared in public/__forms.html,
 * so these tests make sure the static form and the quote form stay in sync.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildNetlifySubmission,
  NETLIFY_FORM_FIELDS,
  NETLIFY_FORM_NAME,
  NETLIFY_FORM_PATH,
} from "../src/lib/netlify-form.ts";
import { PHOTO_LIMITS } from "../src/lib/photos.ts";

const html = readFileSync(new URL(`../public${NETLIFY_FORM_PATH}`, import.meta.url), "utf8");
const formTag = /<form\b[^>]*>/.exec(html)?.[0] ?? "";
const declared = [...html.matchAll(/<(?:input|textarea|select)\b[^>]*\bname="([^"]+)"/g)].map((m) => m[1]);

/** The fields the real quote form sends (the zod schema in src/lib/estimate.ts). */
const QUOTE_FIELDS = ["name", "email", "phone", "propertyType", "job", "scope", "contactMethod", "message"];

function fakeJpeg(bytes: number): string {
  return `data:image/jpeg;base64,${Buffer.alloc(bytes, 1).toString("base64")}`;
}

describe("public/__forms.html", () => {
  it("declares a Netlify form with the expected name", () => {
    assert.match(formTag, new RegExp(`name="${NETLIFY_FORM_NAME}"`));
    assert.match(formTag, /data-netlify="true"/);
    assert.match(html, new RegExp(`name="form-name" value="${NETLIFY_FORM_NAME}"`));
  });

  it("accepts file uploads and has the spam trap", () => {
    assert.match(formTag, /enctype="multipart\/form-data"/);
    assert.match(formTag, /netlify-honeypot="bot-field"/);
  });

  it("declares every field the site sends, and nothing else", () => {
    assert.deepEqual([...declared].sort(), [...NETLIFY_FORM_FIELDS].sort());
  });

  it("has one file field per allowed photo", () => {
    for (let i = 1; i <= PHOTO_LIMITS.maxPhotos; i++) {
      assert.match(html, new RegExp(`name="photo-${i}" type="file"`), `photo-${i}`);
    }
  });

  it("covers every quote form field", () => {
    for (const f of QUOTE_FIELDS) assert.ok(declared.includes(f), `missing ${f}`);
  });
});

describe("buildNetlifySubmission", () => {
  const fields = {
    name: "Pat",
    email: "pat@example.test",
    phone: "5415550100",
    propertyType: "House",
    job: "Exterior",
    scope: "Not sure",
    contactMethod: "Either",
    message: undefined,
    "bot-field": "",
  };

  it("tags the submission with the form name and skips empty optional fields", () => {
    const form = buildNetlifySubmission(fields, []);
    assert.equal(form.get("form-name"), NETLIFY_FORM_NAME);
    assert.equal(form.get("name"), "Pat");
    assert.equal(form.has("message"), false);
    assert.equal(form.get("photoCount"), "0");
  });

  it("puts each photo in its own file field", () => {
    const form = buildNetlifySubmission(fields, [
      { name: "front.jpg", dataUrl: fakeJpeg(10) },
      { name: "trim.jpg", dataUrl: fakeJpeg(20) },
    ]);
    assert.equal(form.get("photoCount"), "2");
    const second = form.get("photo-2") as File;
    assert.equal(second.name, "trim.jpg");
    assert.equal(second.type, "image/jpeg");
    assert.equal(second.size, 20);
    assert.equal(form.has("photo-3"), false);
  });

  it("only ever sends declared fields", () => {
    const form = buildNetlifySubmission(
      fields,
      Array.from({ length: PHOTO_LIMITS.maxPhotos + 2 }, (_, i) => ({ name: `${i}.jpg`, dataUrl: fakeJpeg(5) })),
    );
    for (const key of new Set(form.keys())) {
      assert.ok((NETLIFY_FORM_FIELDS as readonly string[]).includes(key), `undeclared field ${key}`);
    }
    assert.equal(form.get("photoCount"), String(PHOTO_LIMITS.maxPhotos));
  });

  it("refuses a field Netlify would drop", () => {
    assert.throws(() => buildNetlifySubmission({ address: "1 Main St" }, []), /isn't declared/);
  });
});
