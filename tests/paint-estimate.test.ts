/**
 * Tests for the Paint & Finishes estimator.
 * Run with:  npm test
 * Uses Node's built-in test runner (no extra packages). Needs Node 22.18+.
 *
 * Expected values are worked out from the live price list, so these tests keep
 * passing when Al edits prices, and fail if the math or the data shape breaks.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  addOnsFor,
  calculateEstimate,
  calculateRunningEstimate,
  defaultProductFor,
  defaultSheenFor,
  formatMoney,
  gallonsNeeded,
  getAddOn,
  getLocation,
  getPaintProduct,
  getProjectType,
  getSheen,
  parseMeasurement,
  pricesAreUniform,
  productsFor,
  projectTypesFor,
  sidesOf,
  resolveQuantity,
  round2,
  summarizeEstimate,
} from "../src/lib/paint-estimate.ts";
import type { JobInput, LineInput } from "../src/lib/paint-estimate.ts";
import {
  addOns,
  estimateSettings,
  locations,
  paintProducts,
  projectTypes,
  sheens,
} from "../src/lib/paint-prices.ts";

function wallsLine(overrides: Partial<LineInput> = {}): LineInput {
  return {
    id: "a",
    projectType: "interior-walls",
    mode: "dimensions",
    length: "12",
    width: "10",
    height: "8",
    product: "interior-premium",
    sheen: "eggshell",
    ...overrides,
  };
}

function job(overrides: Partial<JobInput> = {}): JobInput {
  return { location: "albany", coats: 2, addOns: [], lines: [wallsLine()], ...overrides };
}

function mustEstimate(input: JobInput) {
  const result = calculateEstimate(input);
  if (!result.ok) assert.fail(`Expected an estimate, got errors: ${JSON.stringify(result.errors)}`);
  return result.estimate;
}

function mustFail(input: JobInput) {
  const result = calculateEstimate(input);
  if (result.ok) assert.fail("Expected validation errors, got an estimate");
  return result.errors;
}

// ---------------------------------------------------------------------------
describe("price data", () => {
  it("has unique ids in every list", () => {
    for (const list of [projectTypes, paintProducts, sheens, addOns, locations]) {
      const ids = list.map((x) => x.id);
      assert.equal(new Set(ids).size, ids.length, `duplicate id in ${ids.join(", ")}`);
    }
  });

  it("has positive, finite prices everywhere", () => {
    for (const t of projectTypes) {
      assert.ok(t.laborPerUnit > 0 && Number.isFinite(t.laborPerUnit), `${t.id} laborPerUnit`);
      assert.ok(t.coveragePerGallon > 0, `${t.id} coveragePerGallon`);
    }
    for (const p of paintProducts) assert.ok(p.pricePerGallon > 0, `${p.id} pricePerGallon`);
    for (const s of sheens) {
      assert.ok(s.pricePerGallonAdjust >= 0, `${s.id} pricePerGallonAdjust`);
      assert.ok(s.laborMultiplier >= 1, `${s.id} laborMultiplier`);
    }
    for (const a of addOns) assert.ok(a.amount > 0, `${a.id} amount`);
    for (const l of locations) {
      assert.ok(l.multiplier > 0, `${l.id} multiplier`);
      assert.ok(l.tripFee >= 0, `${l.id} tripFee`);
    }
    assert.ok(estimateSettings.minimumJob >= 0);
    assert.ok(estimateSettings.rangeSpread >= 0 && estimateSettings.rangeSpread < 1);
  });

  it("covers Albany, Lebanon, and Corvallis", () => {
    assert.deepEqual(
      locations.map((l) => l.id),
      ["albany", "lebanon", "corvallis"],
    );
  });

  it("offers at least one paint and a default paint and sheen for every kind of work", () => {
    for (const t of projectTypes) {
      assert.ok(productsFor(t.id).length > 0, `no paint for ${t.id}`);
      assert.ok(defaultProductFor(t.id), `no default paint for ${t.id}`);
      assert.ok(defaultSheenFor(t.id), `no default sheen for ${t.id}`);
    }
  });
});

describe("expanded options", () => {
  it("has interior and exterior kinds of work, including exterior trim", () => {
    const ids = projectTypes.map((t) => t.id);
    for (const id of ["exterior-trim", "exterior-doors", "garage-doors", "shutters", "deck", "fence", "masonry", "porch-floor", "stair-railings"]) {
      assert.ok(ids.includes(id), `missing ${id}`);
    }
    assert.ok(projectTypes.some((t) => t.side === "interior"));
    assert.ok(projectTypes.some((t) => t.side === "exterior"));
  });

  it("gives every kind of work a size label and a unit label", () => {
    for (const t of projectTypes) {
      assert.ok(t.quantityLabel.trim(), `${t.id} quantityLabel`);
      assert.ok(t.perLabel.trim(), `${t.id} perLabel`);
    }
  });

  it("only points defaultProduct at a paint that fits", () => {
    for (const t of projectTypes) {
      if (!t.defaultProduct) continue;
      assert.ok(
        productsFor(t.id).some((p) => p.id === t.defaultProduct),
        `${t.id} defaultProduct ${t.defaultProduct} isn't usable for it`,
      );
      assert.equal(defaultProductFor(t.id)?.id, t.defaultProduct);
    }
  });

  it("makes every paint usable for at least one kind of work", () => {
    for (const p of paintProducts) {
      assert.ok(projectTypesFor(p.id).length > 0, `${p.id} can't be used for anything`);
      for (const only of p.onlyFor ?? []) assert.ok(getProjectType(only), `${p.id} onlyFor unknown id ${only}`);
    }
    assert.deepEqual(projectTypesFor("nope"), []);
  });

  it("offers exterior paints, not interior ones, for exterior trim", () => {
    const ids = productsFor("exterior-trim").map((p) => p.id);
    assert.ok(ids.includes("exterior-premium"));
    assert.ok(ids.includes("exterior-door-enamel"));
    assert.ok(!ids.includes("interior-premium"));
    assert.ok(!ids.includes("enamel"));
  });

  it("limits ceiling paint to ceilings and preselects it there", () => {
    assert.ok(productsFor("ceilings").some((p) => p.id === "ceiling-flat"));
    assert.ok(!productsFor("interior-walls").some((p) => p.id === "ceiling-flat"));
    assert.deepEqual(projectTypesFor("ceiling-flat").map((t) => t.id), ["ceilings"]);
    assert.equal(defaultProductFor("ceilings")?.id, "ceiling-flat");
  });

  it("rejects ceiling paint on walls", () => {
    const errors = mustFail(job({ lines: [wallsLine({ product: "ceiling-flat" })] }));
    assert.equal(errors[0]!.field, "product");
  });

  it("prices every kind of work with its default paint and sheen", () => {
    for (const t of projectTypes) {
      const line: LineInput = {
        id: t.id,
        projectType: t.id,
        mode: "total",
        quantity: t.unit === "each" ? "3" : "250",
        product: defaultProductFor(t.id)!.id,
        sheen: defaultSheenFor(t.id)!.id,
      };
      const est = mustEstimate(job({ lines: [line] }));
      const l = est.lines[0]!;
      assert.ok(l.labor > 0 && l.materials > 0, `${t.id} priced at zero`);
      assert.equal(l.labor, round2(Number(line.quantity) * t.laborPerUnit * getSheen(line.sheen)!.laborMultiplier));
    }
  });

  it("offers pressure washing for exterior trim jobs", () => {
    const est = mustEstimate(
      job({
        lines: [{ id: "t", projectType: "exterior-trim", mode: "total", quantity: "300", product: "exterior-mid", sheen: "semi-gloss" }],
        addOns: ["pressure-wash"],
      }),
    );
    assert.deepEqual(est.addOns.map((a) => a.id), ["pressure-wash"]);
  });

  it("works out which sides of the house a job covers", () => {
    assert.deepEqual(sidesOf([{ projectType: "ceilings" }, { projectType: "trim" }]), ["interior"]);
    assert.deepEqual(sidesOf([{ projectType: "deck" }, { projectType: "interior-walls" }]).sort(), ["exterior", "interior"]);
    assert.deepEqual(sidesOf([{ projectType: "unknown" }]), []);
  });
});

// ---------------------------------------------------------------------------
describe("lookups", () => {
  it("finds items by id", () => {
    assert.equal(getProjectType("ceilings")?.label, "Ceilings");
    assert.equal(getPaintProduct("enamel")?.id, "enamel");
    assert.equal(getSheen("satin")?.id, "satin");
    assert.equal(getAddOn("primer")?.kind, "percent");
    assert.equal(getLocation("corvallis")?.label, "Corvallis");
  });

  it("returns undefined for unknown ids", () => {
    assert.equal(getProjectType("roof"), undefined);
    assert.equal(getPaintProduct(""), undefined);
    assert.equal(getSheen("glitter"), undefined);
    assert.equal(getAddOn("nope"), undefined);
    assert.equal(getLocation("portland"), undefined);
  });

  it("only offers paints made for that kind of work", () => {
    const cabinetPaints = productsFor("cabinets").map((p) => p.id);
    assert.ok(cabinetPaints.includes("enamel"));
    assert.ok(!cabinetPaints.includes("interior-standard"));
    const exteriorPaints = productsFor("exterior-siding").map((p) => p.id);
    assert.ok(!exteriorPaints.includes("interior-premium"));
    assert.deepEqual(productsFor("unknown"), []);
  });

  it("defaults ceilings to flat and trim to semi-gloss", () => {
    assert.equal(defaultSheenFor("ceilings")?.id, "flat");
    assert.equal(defaultSheenFor("trim")?.id, "semi-gloss");
    assert.equal(defaultSheenFor("interior-walls")?.id, "eggshell");
  });

  it("offers pressure washing only when exterior work is included", () => {
    assert.ok(!addOnsFor(["interior"]).some((a) => a.id === "pressure-wash"));
    assert.ok(addOnsFor(["interior", "exterior"]).some((a) => a.id === "pressure-wash"));
    assert.ok(addOnsFor([]).some((a) => a.id === "primer"));
  });

  it("detects whether pricing is the same in every town", () => {
    assert.equal(pricesAreUniform([{ multiplier: 1, tripFee: 0 }, { multiplier: 1, tripFee: 0 }]), true);
    assert.equal(pricesAreUniform([{ multiplier: 1, tripFee: 0 }, { multiplier: 1.05, tripFee: 0 }]), false);
    assert.equal(pricesAreUniform([{ multiplier: 1, tripFee: 0 }, { multiplier: 1, tripFee: 40 }]), false);
  });
});

// ---------------------------------------------------------------------------
describe("parseMeasurement", () => {
  it("accepts plain numbers, decimals, commas, and spaces", () => {
    assert.deepEqual(parseMeasurement("12"), { ok: true, value: 12 });
    assert.deepEqual(parseMeasurement(" 12.5 "), { ok: true, value: 12.5 });
    assert.deepEqual(parseMeasurement("1,200"), { ok: true, value: 1200 });
    assert.deepEqual(parseMeasurement(".5"), { ok: true, value: 0.5 });
    assert.deepEqual(parseMeasurement(8), { ok: true, value: 8 });
  });

  it("flags blanks as missing", () => {
    assert.deepEqual(parseMeasurement(""), { ok: false, reason: "missing" });
    assert.deepEqual(parseMeasurement("   "), { ok: false, reason: "missing" });
    assert.deepEqual(parseMeasurement(undefined), { ok: false, reason: "missing" });
  });

  it("flags words and junk as not-a-number", () => {
    for (const bad of ["twelve", "12ft", "1e3", "12..5", "abc", "$100"]) {
      assert.deepEqual(parseMeasurement(bad), { ok: false, reason: "not-a-number" }, bad);
    }
    assert.deepEqual(parseMeasurement(Number.NaN), { ok: false, reason: "not-a-number" });
    assert.deepEqual(parseMeasurement(Infinity), { ok: false, reason: "not-a-number" });
  });

  it("flags zero and negatives as not-positive", () => {
    for (const bad of ["0", "0.0", "-5", "- 3", -2, 0]) {
      assert.deepEqual(parseMeasurement(bad), { ok: false, reason: "not-positive" }, String(bad));
    }
  });
});

// ---------------------------------------------------------------------------
describe("resolveQuantity", () => {
  const walls = getProjectType("interior-walls")!;
  const ceilings = getProjectType("ceilings")!;
  const doors = getProjectType("doors")!;

  it("computes wall area as perimeter × height", () => {
    assert.deepEqual(resolveQuantity(wallsLine(), walls), { quantity: 2 * (12 + 10) * 8 });
  });

  it("computes ceiling area as length × width and ignores height", () => {
    const line = wallsLine({ projectType: "ceilings", height: "" });
    assert.deepEqual(resolveQuantity(line, ceilings), { quantity: 120 });
  });

  it("uses the typed total in total mode", () => {
    assert.deepEqual(resolveQuantity(wallsLine({ mode: "total", quantity: "500" }), walls), { quantity: 500 });
  });

  it("reports every bad dimension, with friendly wording", () => {
    const r = resolveQuantity(wallsLine({ length: "", width: "abc", height: "0" }), walls);
    assert.ok("errors" in r);
    assert.deepEqual(
      r.errors.map((e) => [e.field, e.message]),
      [
        ["length", "Enter the room length in feet."],
        ["width", "The room width needs to be a number, like 12 or 12.5."],
        ["height", "The ceiling height needs to be more than 0."],
      ],
    );
  });

  it("catches likely typos over the sanity limits", () => {
    const r = resolveQuantity(wallsLine({ length: "1200" }), walls);
    assert.ok("errors" in r);
    assert.match(r.errors[0]!.message, /looks like a typo/);
    const h = resolveQuantity(wallsLine({ height: "80" }), walls);
    assert.ok("errors" in h && h.errors[0]!.field === "height");
  });

  it("requires whole numbers for counted items", () => {
    const r = resolveQuantity({ ...wallsLine(), projectType: "doors", mode: "total", quantity: "2.5" }, doors);
    assert.ok("errors" in r);
    assert.equal(r.errors[0]!.message, "Enter a whole number, like 1, 2, or 12.");
    const missing = resolveQuantity({ ...wallsLine(), projectType: "doors", mode: "total", quantity: "" }, doors);
    assert.ok("errors" in missing && missing.errors[0]!.message === "Enter how many.");
  });

  it("ignores dimension mode for kinds of work measured another way", () => {
    // Doors can't be measured by room dimensions: falls back to the typed count.
    const r = resolveQuantity({ ...wallsLine(), projectType: "doors", mode: "dimensions", quantity: "3" }, doors);
    assert.deepEqual(r, { quantity: 3 });
  });
});

// ---------------------------------------------------------------------------
describe("gallonsNeeded", () => {
  it("rounds up to whole gallons and never returns less than one", () => {
    assert.equal(gallonsNeeded(352, 350, 2), 3); // 704 / 350 = 2.01 -> 3
    assert.equal(gallonsNeeded(350, 350, 1), 1);
    assert.equal(gallonsNeeded(1, 350, 1), 1);
    assert.equal(gallonsNeeded(10, 4, 2), 5); // 10 doors, 2 coats, 4 per gallon
  });
});

// ---------------------------------------------------------------------------
describe("calculateEstimate", () => {
  it("prices one room from the price list", () => {
    const type = getProjectType("interior-walls")!;
    const product = getPaintProduct("interior-premium")!;
    const sheen = getSheen("eggshell")!;
    const sqft = 352;
    const labor = round2(sqft * type.laborPerUnit * sheen.laborMultiplier);
    const gallons = gallonsNeeded(sqft, type.coveragePerGallon, 2);
    const materials = round2(gallons * (product.pricePerGallon + sheen.pricePerGallonAdjust));

    const est = mustEstimate(job());
    assert.equal(est.lines.length, 1);
    assert.equal(est.lines[0]!.quantity, sqft);
    assert.equal(est.lines[0]!.gallons, gallons);
    assert.equal(est.laborSubtotal, labor);
    assert.equal(est.materialsSubtotal, materials);
    assert.equal(est.total, Math.max(estimateSettings.minimumJob, round2(labor + materials)));
  });

  it("returns a range around the total, rounded and never below the minimum", () => {
    const est = mustEstimate(job({ lines: [wallsLine({ mode: "total", quantity: "3000" })] }));
    assert.ok(est.low <= est.total && est.total <= est.high);
    assert.equal(est.low % estimateSettings.roundTo, 0);
    assert.equal(est.high % estimateSettings.roundTo, 0);
    assert.ok(est.low >= estimateSettings.minimumJob);
  });

  it("applies the minimum job charge to tiny jobs", () => {
    const est = mustEstimate(
      job({ lines: [{ ...wallsLine(), projectType: "doors", mode: "total", quantity: "1", product: "enamel", sheen: "semi-gloss" }] }),
    );
    assert.equal(est.minimumApplied, true);
    assert.equal(est.total, estimateSettings.minimumJob);
    assert.equal(est.low, estimateSettings.minimumJob);
  });

  it("adds up several areas", () => {
    const one = mustEstimate(job({ lines: [wallsLine({ mode: "total", quantity: "800" })] }));
    const two = mustEstimate(
      job({ lines: [wallsLine({ id: "a", mode: "total", quantity: "800" }), wallsLine({ id: "b", mode: "total", quantity: "800" })] }),
    );
    assert.equal(two.laborSubtotal, round2(one.laborSubtotal * 2));
    assert.equal(two.lines.length, 2);
  });

  it("charges less labor and paint for a single coat", () => {
    const big = { lines: [wallsLine({ mode: "total", quantity: "2000" })] };
    const twoCoats = mustEstimate(job(big));
    const oneCoat = mustEstimate(job({ ...big, coats: 1 }));
    assert.equal(oneCoat.laborSubtotal, round2(twoCoats.laborSubtotal * estimateSettings.oneCoatLaborFactor));
    assert.ok(oneCoat.materialsSubtotal < twoCoats.materialsSubtotal);
  });

  it("charges more for glossier sheens", () => {
    const base = { mode: "total" as const, quantity: "2000" };
    const flat = mustEstimate(job({ lines: [wallsLine({ ...base, sheen: "flat" })] }));
    const gloss = mustEstimate(job({ lines: [wallsLine({ ...base, sheen: "high-gloss" })] }));
    assert.ok(gloss.total > flat.total);
  });

  it("applies percent add-ons to labor and flat add-ons as-is", () => {
    const base = mustEstimate(job({ lines: [wallsLine({ mode: "total", quantity: "2000" })] }));
    const est = mustEstimate(job({ lines: [wallsLine({ mode: "total", quantity: "2000" })], addOns: ["primer", "repairs"] }));
    const primer = getAddOn("primer")!;
    const repairs = getAddOn("repairs")!;
    assert.deepEqual(
      est.addOns.map((a) => [a.id, a.amount]),
      [
        ["primer", round2((base.laborSubtotal * primer.amount) / 100)],
        ["repairs", repairs.amount],
      ],
    );
    assert.equal(est.total, round2(base.total + est.addOns[0]!.amount + est.addOns[1]!.amount));
  });

  it("ignores add-ons that don't apply, unknown add-ons, and duplicates", () => {
    const est = mustEstimate(job({ addOns: ["pressure-wash", "bogus", "repairs", "repairs"] }));
    assert.deepEqual(
      est.addOns.map((a) => a.id),
      ["repairs"],
    );
  });

  it("applies a location multiplier and trip fee when they are set", () => {
    // Temporarily change Corvallis pricing, then restore it.
    const corvallis = locations.find((l) => l.id === "corvallis")! as { multiplier: number; tripFee: number };
    const saved = { ...corvallis };
    try {
      corvallis.multiplier = 1.1;
      corvallis.tripFee = 50;
      const lines = [wallsLine({ mode: "total", quantity: "2000" })];
      const albany = mustEstimate(job({ lines }));
      const est = mustEstimate(job({ lines, location: "corvallis" }));
      assert.equal(est.locationLabel, "Corvallis");
      assert.equal(est.tripFee, 50);
      assert.equal(est.total, round2(albany.total * 1.1 + 50));
    } finally {
      Object.assign(corvallis, saved);
    }
  });

  it("prices exterior, trim, doors, and cabinets", () => {
    const est = mustEstimate(
      job({
        lines: [
          { id: "1", projectType: "exterior-siding", mode: "total", quantity: "1800", product: "exterior-premium", sheen: "satin" },
          { id: "2", projectType: "trim", mode: "total", quantity: "300", product: "enamel", sheen: "semi-gloss" },
          { id: "3", projectType: "doors", mode: "total", quantity: "4", product: "enamel", sheen: "semi-gloss" },
          { id: "4", projectType: "cabinets", mode: "total", quantity: "24", product: "enamel", sheen: "satin" },
        ],
        addOns: ["pressure-wash"],
      }),
    );
    assert.equal(est.lines.length, 4);
    assert.ok(est.lines.every((l) => l.total > 0));
    assert.deepEqual(
      est.addOns.map((a) => a.id),
      ["pressure-wash"],
    );
  });

  // --- validation --------------------------------------------------------
  it("requires at least one area", () => {
    const errors = mustFail(job({ lines: [] }));
    assert.deepEqual(errors, [{ field: "lines", message: "Add at least one area to paint." }]);
  });

  it("caps the number of areas", () => {
    const lines = Array.from({ length: estimateSettings.maxLines + 1 }, (_, i) => wallsLine({ id: String(i) }));
    assert.ok(mustFail(job({ lines })).some((e) => e.field === "lines"));
  });

  it("rejects an unknown town and bad coat counts", () => {
    const errors = mustFail(job({ location: "salem", coats: 3 }));
    assert.deepEqual(
      errors.map((e) => e.field),
      ["location", "coats"],
    );
  });

  it("rejects a paint that doesn't fit the work", () => {
    const errors = mustFail(job({ lines: [wallsLine({ product: "exterior-premium" })] }));
    assert.equal(errors[0]!.field, "product");
    assert.match(errors[0]!.message, /isn't made for interior walls/);
  });

  it("rejects unknown project types, paints, and sheens", () => {
    assert.equal(mustFail(job({ lines: [wallsLine({ projectType: "roof" })] }))[0]!.field, "projectType");
    assert.equal(mustFail(job({ lines: [wallsLine({ product: "" })] }))[0]!.message, "Choose a paint.");
    assert.equal(mustFail(job({ lines: [wallsLine({ sheen: "glitter" })] }))[0]!.field, "sheen");
  });

  it("tags errors with the line they belong to", () => {
    const errors = mustFail(job({ lines: [wallsLine({ id: "ok" }), wallsLine({ id: "bad", length: "zero" })] }));
    assert.deepEqual(
      errors.map((e) => [e.lineId, e.field]),
      [["bad", "length"]],
    );
  });

  it("never throws on garbage input", () => {
    const garbage = { location: undefined, coats: Number.NaN, addOns: undefined, lines: undefined } as unknown as JobInput;
    assert.doesNotThrow(() => calculateEstimate(garbage));
    assert.equal(calculateEstimate(garbage).ok, false);
  });
});

// ---------------------------------------------------------------------------
describe("calculateRunningEstimate", () => {
  it("matches calculateEstimate when every area is filled in", () => {
    const r = calculateRunningEstimate(job());
    assert.deepEqual(r.result, calculateEstimate(job()));
    assert.deepEqual(r.pendingLineIds, []);
    assert.deepEqual(r.errors, []);
  });

  it("prices the finished areas and lists the unfinished ones", () => {
    const blank = wallsLine({ id: "new", projectType: "ceilings", length: "", width: "", product: "interior-premium", sheen: "flat" });
    const r = calculateRunningEstimate(job({ lines: [wallsLine({ id: "done" }), blank] }));
    assert.deepEqual(r.pendingLineIds, ["new"]);
    assert.ok(r.result.ok);
    assert.deepEqual(r.result.ok && r.result.estimate.lines.map((l) => l.id), ["done"]);
    // Field errors still cover the unfinished area so the form can highlight it.
    assert.deepEqual(
      r.errors.map((e) => [e.lineId, e.field]),
      [
        ["new", "length"],
        ["new", "width"],
      ],
    );
  });

  it("gives no estimate when nothing is filled in yet", () => {
    const r = calculateRunningEstimate(job({ lines: [wallsLine({ length: "", width: "" })] }));
    assert.equal(r.result.ok, false);
    assert.deepEqual(r.pendingLineIds, ["a"]);
  });

  it("gives no estimate when a whole-job choice is invalid", () => {
    const r = calculateRunningEstimate(job({ location: "salem" }));
    assert.equal(r.result.ok, false);
    assert.deepEqual(r.pendingLineIds, []);
  });
});

// ---------------------------------------------------------------------------
describe("formatting", () => {
  it("formats whole dollars", () => {
    assert.equal(formatMoney(1234.56), "$1,235");
    assert.equal(formatMoney(450), "$450");
  });

  it("summarizes an estimate for the quote form", () => {
    const est = mustEstimate(job({ addOns: ["repairs"] }));
    const text = summarizeEstimate(est, 2);
    assert.match(text, /^Online estimate: \$[\d,]+ – \$[\d,]+ \(Albany, 2 coats\)/);
    assert.match(text, /- Interior walls: 352 sq ft, Premium interior, low-VOC, Eggshell/);
    assert.match(text, /Extras: Drywall or wood repair/);
  });
});
