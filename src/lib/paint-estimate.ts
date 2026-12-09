/**
 * Estimate math for the Paint & Finishes page.
 *
 * Pure functions only (no React, no browser APIs) so they can be tested with
 * `npm test`. Prices come from ./paint-prices.ts: edit prices there, not here.
 */
import {
  addOns,
  estimateSettings,
  locations,
  paintProducts,
  projectTypes,
  sheens,
} from "./paint-prices.ts";
import type {
  AddOn,
  Location,
  PaintProduct,
  ProjectGroup,
  ProjectType,
  Sheen,
  Side,
} from "./paint-prices.ts";

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------

export function getProjectType(id: string): ProjectType | undefined {
  return projectTypes.find((t) => t.id === id);
}

export function getPaintProduct(id: string): PaintProduct | undefined {
  return paintProducts.find((p) => p.id === id);
}

export function getSheen(id: string): Sheen | undefined {
  return sheens.find((s) => s.id === id);
}

export function getAddOn(id: string): AddOn | undefined {
  return addOns.find((a) => a.id === id);
}

export function getLocation(id: string): Location | undefined {
  return locations.find((l) => l.id === id);
}

/** True when a paint can be used for a kind of work. */
export function isProductUsableFor(product: PaintProduct, type: ProjectType): boolean {
  if (!product.usableFor.includes(type.group)) return false;
  return !product.onlyFor || product.onlyFor.includes(type.id);
}

/** Paint products that can be used for a kind of work. */
export function productsFor(projectTypeId: string): PaintProduct[] {
  const type = getProjectType(projectTypeId);
  if (!type) return [];
  return paintProducts.filter((p) => isProductUsableFor(p, type));
}

/** Kinds of work a paint can be used for (for the "Use for" list on the price page). */
export function projectTypesFor(productId: string): ProjectType[] {
  const product = getPaintProduct(productId);
  if (!product) return [];
  return projectTypes.filter((t) => isProductUsableFor(product, t));
}

/**
 * The product the estimator preselects: the type's `defaultProduct` if set and
 * usable, else the "better" tier, else "best", else the first usable one.
 */
export function defaultProductFor(projectTypeId: string): PaintProduct | undefined {
  const usable = productsFor(projectTypeId);
  const preferred = getProjectType(projectTypeId)?.defaultProduct;
  return (
    usable.find((p) => p.id === preferred) ??
    usable.find((p) => p.tier === "better") ??
    usable.find((p) => p.tier === "best") ??
    usable[0]
  );
}

const DEFAULT_SHEEN: Record<ProjectGroup, string> = {
  interior: "eggshell",
  "interior-trim": "semi-gloss",
  cabinets: "semi-gloss",
  exterior: "satin",
  "exterior-trim": "semi-gloss",
  "deck-fence": "flat",
  masonry: "flat",
  floor: "satin",
};

export function defaultSheenFor(projectTypeId: string): Sheen | undefined {
  const type = getProjectType(projectTypeId);
  if (!type) return undefined;
  if (type.id === "ceilings") return getSheen("flat");
  return getSheen(DEFAULT_SHEEN[type.group]);
}

/** Add-ons offered for a job that includes the given sides of the house ("interior", "exterior"). */
export function addOnsFor(sides: readonly string[]): AddOn[] {
  return addOns.filter((a) => !a.appliesTo || a.appliesTo.some((s) => sides.includes(s)));
}

/** Which sides of the house a list of areas covers. */
export function sidesOf(lines: readonly { projectType: string }[]): Side[] {
  const sides = new Set<Side>();
  for (const l of lines) {
    const side = getProjectType(l.projectType)?.side;
    if (side) sides.add(side);
  }
  return [...sides];
}

/** True when Albany, Lebanon, and Corvallis are all priced the same. */
export function pricesAreUniform(list: readonly { multiplier: number; tripFee: number }[] = locations): boolean {
  return list.every((l) => l.multiplier === list[0]?.multiplier && l.tripFee === list[0]?.tripFee);
}

export const UNIT_LABELS: Record<ProjectType["unit"], { short: string; long: string }> = {
  sqft: { short: "sq ft", long: "square feet" },
  "linear-ft": { short: "linear ft", long: "linear feet" },
  each: { short: "each", long: "items" },
};

// ---------------------------------------------------------------------------
// Input parsing
// ---------------------------------------------------------------------------

export type ParsedNumber =
  | { ok: true; value: number }
  | { ok: false; reason: "missing" | "not-a-number" | "not-positive" };

/**
 * Turns what a customer typed into a number. Accepts "12", "12.5", " 1,200 ".
 * Rejects blanks, words, and zero or negative values.
 */
export function parseMeasurement(raw: unknown): ParsedNumber {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return { ok: false, reason: "not-a-number" };
    return raw > 0 ? { ok: true, value: raw } : { ok: false, reason: "not-positive" };
  }
  if (typeof raw !== "string") return { ok: false, reason: "missing" };
  const cleaned = raw.trim().replace(/,/g, "");
  if (cleaned === "") return { ok: false, reason: "missing" };
  if (/^-\s*(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) return { ok: false, reason: "not-positive" };
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) return { ok: false, reason: "not-a-number" };
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return { ok: false, reason: "not-a-number" };
  if (value <= 0) return { ok: false, reason: "not-positive" };
  return { ok: true, value };
}

// ---------------------------------------------------------------------------
// Estimate input / output
// ---------------------------------------------------------------------------

export type MeasureMode = "dimensions" | "total";

/** One area of the job, exactly as typed into the form (strings). */
export type LineInput = {
  id: string;
  projectType: string;
  /** "dimensions" = room length × width (× height); "total" = quantity typed directly. */
  mode: MeasureMode;
  length?: string;
  width?: string;
  height?: string;
  quantity?: string;
  product: string;
  sheen: string;
};

export type JobInput = {
  location: string;
  coats: number;
  addOns: string[];
  lines: LineInput[];
};

export type FieldError = {
  /** Which line the error belongs to, or undefined for whole-job fields. */
  lineId?: string;
  field: "lines" | "location" | "coats" | "projectType" | "length" | "width" | "height" | "quantity" | "product" | "sheen";
  message: string;
};

export type LineResult = {
  id: string;
  label: string;
  quantity: number;
  unit: ProjectType["unit"];
  productLabel: string;
  sheenLabel: string;
  gallons: number;
  labor: number;
  materials: number;
  total: number;
};

export type Estimate = {
  lines: LineResult[];
  laborSubtotal: number;
  materialsSubtotal: number;
  addOns: { id: string; label: string; amount: number }[];
  locationLabel: string;
  locationAdjustment: number;
  tripFee: number;
  minimumApplied: boolean;
  total: number;
  low: number;
  high: number;
};

export type EstimateResult = { ok: true; estimate: Estimate } | { ok: false; errors: FieldError[] };

// ---------------------------------------------------------------------------
// Quantities
// ---------------------------------------------------------------------------

const FIELD_NAMES = {
  length: "room length",
  width: "room width",
  height: "ceiling height",
} as const;

function measurementError(
  parsed: ParsedNumber,
  name: string,
  unitWord: string,
  max: number,
): string | null {
  if (!parsed.ok) {
    if (parsed.reason === "missing") return `Enter the ${name} in ${unitWord}.`;
    if (parsed.reason === "not-a-number") return `The ${name} needs to be a number, like 12 or 12.5.`;
    return `The ${name} needs to be more than 0.`;
  }
  if (parsed.value > max) {
    return `${capitalize(name)} over ${max.toLocaleString("en-US")} ${unitWord} looks like a typo. Double-check it, or call us about large jobs.`;
  }
  return null;
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Works out the quantity (sq ft, linear ft, or count) for one line, or the errors that stop it. */
export function resolveQuantity(line: LineInput, type: ProjectType): { quantity: number } | { errors: FieldError[] } {
  const errors: FieldError[] = [];
  const { limits } = estimateSettings;
  const usesDimensions = line.mode === "dimensions" && (type.measure === "walls" || type.measure === "ceiling");

  if (usesDimensions) {
    const fields: ("length" | "width" | "height")[] =
      type.measure === "walls" ? ["length", "width", "height"] : ["length", "width"];
    const values: Partial<Record<"length" | "width" | "height", number>> = {};
    for (const f of fields) {
      const parsed = parseMeasurement(line[f]);
      const max = f === "height" ? limits.ceilingHeightFeet : limits.roomFeet;
      const message = measurementError(parsed, FIELD_NAMES[f], "feet", max);
      if (message) errors.push({ lineId: line.id, field: f, message });
      else if (parsed.ok) values[f] = parsed.value;
    }
    if (errors.length) return { errors };
    const l = values.length!;
    const w = values.width!;
    // Walls: perimeter × height. Door and window openings are not subtracted;
    // that roughly balances the extra cutting-in around them.
    const quantity = type.measure === "walls" ? 2 * (l + w) * values.height! : l * w;
    return { quantity: round2(quantity) };
  }

  const parsed = parseMeasurement(line.quantity);
  const [name, unitWord, max] =
    type.unit === "sqft"
      ? ["square footage", "square feet", limits.sqft]
      : type.unit === "linear-ft"
        ? ["length", "linear feet", limits.linearFeet]
        : ["number of items", "items", limits.count];
  if (type.unit === "each" && parsed.ok && !Number.isInteger(parsed.value)) {
    return { errors: [{ lineId: line.id, field: "quantity", message: "Enter a whole number, like 1, 2, or 12." }] };
  }
  const message =
    type.unit === "each" && !parsed.ok && parsed.reason === "missing"
      ? "Enter how many."
      : measurementError(parsed, name, unitWord, max);
  if (message) return { errors: [{ lineId: line.id, field: "quantity", message }] };
  return { quantity: (parsed as { ok: true; value: number }).value };
}

// ---------------------------------------------------------------------------
// The estimate
// ---------------------------------------------------------------------------

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function roundToNearest(n: number, step: number): number {
  return Math.round(n / step) * step;
}

/** Gallons needed for one line: whole gallons, at least one. */
export function gallonsNeeded(quantity: number, coveragePerGallon: number, coats: number): number {
  return Math.max(1, Math.ceil((quantity * coats) / coveragePerGallon));
}

/**
 * Validates the job and returns either a full estimate or a list of
 * customer-friendly errors (never throws on bad input).
 */
export function calculateEstimate(job: JobInput): EstimateResult {
  const errors: FieldError[] = [];

  const location = getLocation(job.location);
  if (!location) errors.push({ field: "location", message: "Choose the town where the job is." });

  if (job.coats !== 1 && job.coats !== 2) {
    errors.push({ field: "coats", message: "Choose one or two coats." });
  }

  if (!Array.isArray(job.lines) || job.lines.length === 0) {
    errors.push({ field: "lines", message: "Add at least one area to paint." });
  } else if (job.lines.length > estimateSettings.maxLines) {
    errors.push({
      field: "lines",
      message: `Online estimates cover up to ${estimateSettings.maxLines} areas. For bigger jobs, request a quote and we'll walk the house.`,
    });
  }

  const coats = job.coats === 1 ? 1 : 2;
  const lineResults: LineResult[] = [];

  for (const line of job.lines ?? []) {
    const type = getProjectType(line.projectType);
    if (!type) {
      errors.push({ lineId: line.id, field: "projectType", message: "Choose what you'd like painted." });
      continue;
    }

    const product = getPaintProduct(line.product);
    const productOk = product && isProductUsableFor(product, type);
    if (!productOk) {
      errors.push({
        lineId: line.id,
        field: "product",
        message: product
          ? `${product.label} isn't made for ${type.label.toLowerCase()}. Pick another paint.`
          : "Choose a paint.",
      });
    }

    const sheen = getSheen(line.sheen);
    if (!sheen) errors.push({ lineId: line.id, field: "sheen", message: "Choose a sheen." });

    const qty = resolveQuantity(line, type);
    if ("errors" in qty) {
      errors.push(...qty.errors);
      continue;
    }
    if (!productOk || !sheen || !product) continue;

    const coatFactor = coats === 1 ? estimateSettings.oneCoatLaborFactor : 1;
    const labor = round2(qty.quantity * type.laborPerUnit * coatFactor * sheen.laborMultiplier);
    const gallons = gallonsNeeded(qty.quantity, type.coveragePerGallon, coats);
    const materials = round2(gallons * (product.pricePerGallon + sheen.pricePerGallonAdjust));

    lineResults.push({
      id: line.id,
      label: type.label,
      quantity: qty.quantity,
      unit: type.unit,
      productLabel: product.label,
      sheenLabel: sheen.label,
      gallons,
      labor,
      materials,
      total: round2(labor + materials),
    });
  }

  if (errors.length || !location) return { ok: false, errors };

  const laborSubtotal = round2(lineResults.reduce((s, l) => s + l.labor, 0));
  const materialsSubtotal = round2(lineResults.reduce((s, l) => s + l.materials, 0));

  // Only charge add-ons that make sense for this job (e.g. no pressure washing on an interior-only job).
  const allowed = new Set(addOnsFor(sidesOf(job.lines)).map((a) => a.id));
  const chosen = [...new Set(job.addOns ?? [])].filter((id) => allowed.has(id));
  const addOnLines = chosen.map((id) => {
    const a = getAddOn(id)!;
    const amount = a.kind === "percent" ? round2((laborSubtotal * a.amount) / 100) : a.amount;
    return { id: a.id, label: a.label, amount };
  });
  const addOnTotal = addOnLines.reduce((s, a) => s + a.amount, 0);

  const beforeLocation = laborSubtotal + materialsSubtotal + addOnTotal;
  const locationAdjustment = round2(beforeLocation * (location.multiplier - 1));
  const tripFee = location.tripFee;
  let total = round2(beforeLocation + locationAdjustment + tripFee);

  const minimumApplied = total < estimateSettings.minimumJob;
  if (minimumApplied) total = estimateSettings.minimumJob;

  const { rangeSpread, roundTo, minimumJob } = estimateSettings;
  const low = Math.max(minimumJob, roundToNearest(total * (1 - rangeSpread), roundTo));
  const high = Math.max(low, roundToNearest(total * (1 + rangeSpread), roundTo));

  return {
    ok: true,
    estimate: {
      lines: lineResults,
      laborSubtotal,
      materialsSubtotal,
      addOns: addOnLines,
      locationLabel: location.label,
      locationAdjustment,
      tripFee,
      minimumApplied,
      total,
      low,
      high,
    },
  };
}

/**
 * For the live total while a customer is still typing: prices every area that
 * is filled in correctly, and lists the ids of areas that aren't ready yet.
 * `errors` always holds the full list of problems for the whole job.
 */
export function calculateRunningEstimate(job: JobInput): {
  result: EstimateResult;
  pendingLineIds: string[];
  errors: FieldError[];
} {
  const full = calculateEstimate(job);
  if (full.ok) return { result: full, pendingLineIds: [], errors: [] };

  const lines = Array.isArray(job.lines) ? job.lines : [];
  // Judge each area on its own fields only, not on whole-job choices like the town.
  const soloJob = {
    location: getLocation(job.location) ? job.location : locations[0].id,
    coats: job.coats === 1 ? 1 : 2,
    addOns: [],
  };
  const ready = lines.filter((l) => calculateEstimate({ ...soloJob, lines: [l] }).ok);
  const pendingLineIds = lines.filter((l) => !ready.includes(l)).map((l) => l.id);
  if (ready.length === 0 || pendingLineIds.length === 0) {
    return { result: full, pendingLineIds, errors: full.errors };
  }
  return { result: calculateEstimate({ ...job, lines: ready }), pendingLineIds, errors: full.errors };
}

export function formatMoney(n: number): string {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

/** Plain-text summary used to prefill the quote request form. */
export function summarizeEstimate(estimate: Estimate, coats: number): string {
  const lines = estimate.lines.map(
    (l) =>
      `- ${l.label}: ${l.quantity.toLocaleString("en-US")} ${UNIT_LABELS[l.unit].short}, ${l.productLabel}, ${l.sheenLabel}`,
  );
  const extras = estimate.addOns.length ? [`Extras: ${estimate.addOns.map((a) => a.label).join(", ")}`] : [];
  return [
    `Online estimate: ${formatMoney(estimate.low)} – ${formatMoney(estimate.high)} (${estimate.locationLabel}, ${coats} coat${coats === 1 ? "" : "s"})`,
    ...lines,
    ...extras,
  ].join("\n");
}
