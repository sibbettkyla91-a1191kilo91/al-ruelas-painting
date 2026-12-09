/**
 * ============================================================================
 *  PAINT & FINISHES PRICE LIST: the only file you need to edit to change prices
 * ============================================================================
 *
 * Every dollar figure on the "Paint & Finishes" page and in the online
 * estimator comes from this file. Change a number, save, commit, and push:
 * Netlify rebuilds the site and the new prices go live.
 *
 * Rules for editing:
 *   - Numbers only, no "$" signs or commas: write 1250, not "$1,250".
 *   - Keep the `id` values as they are. The estimator uses them internally.
 *     Changing a `label` or `description` is fine.
 *   - To add a new paint or kind of work, copy an existing entry and give it
 *     a new, unique id.
 *   - After editing, run `npm test` and `npm run typecheck` to confirm
 *     nothing broke. The typecheck catches typos like tier: "beter".
 *
 * PLACEHOLDER NOTICE
 * ------------------
 * ALL prices below are realistic PLACEHOLDERS for the Albany / Lebanon /
 * Corvallis area (late 2026), NOT Al's confirmed rates. Before relying on the
 * estimator, confirm or replace:
 *   1. projectTypes[].laborPerUnit       labor rate for each kind of work
 *   2. projectTypes[].coveragePerGallon  how far a gallon goes per coat
 *   3. paintProducts[].pricePerGallon    what you charge per gallon of paint
 *   4. sheens[].pricePerGallonAdjust     upcharge per gallon by sheen
 *   5. sheens[].laborMultiplier          extra labor for glossier sheens
 *   6. addOns[].amount                   primer, repairs, washing, lead-safe
 *   7. locations[].multiplier / tripFee  Albany, Lebanon, Corvallis pricing
 *   8. estimateSettings                  minimum job, one-coat discount, range
 * Then update PRICES_LAST_UPDATED below.
 */

/** Shown on the page so customers know how current the prices are. */
export const PRICES_LAST_UPDATED = "December 2026";

/** True while the numbers in this file have not been confirmed by Al. */
export const PRICES_ARE_PLACEHOLDERS = true;

// ---------------------------------------------------------------------------
// Shared vocabulary (no need to edit)
// ---------------------------------------------------------------------------

/** Inside or outside the house. Used for the menus and for which extras apply. */
export type Side = "interior" | "exterior";

/**
 * Surface families. A paint lists the families it can be used on
 * (`usableFor`), and each kind of work belongs to one family (`group`).
 */
export type ProjectGroup =
  | "interior" // interior walls and ceilings
  | "interior-trim" // baseboards, casing, interior doors, railings
  | "cabinets"
  | "exterior" // siding
  | "exterior-trim" // fascia, soffits, exterior doors, garage doors, shutters
  | "deck-fence" // decks and fences (stain)
  | "masonry" // brick, stucco, concrete foundations
  | "floor"; // porch, patio, and garage floors

/**
 * unit "sqft"      = square feet of surface
 * unit "linear-ft" = running feet (baseboard, fascia, railing, fence)
 * unit "each"      = per item (a door, a shutter, a cabinet door)
 *
 * measure tells the estimator what to ask the customer:
 *   "walls"   = room length, width, and ceiling height (or total wall sq ft)
 *   "ceiling" = room length and width (or total ceiling sq ft)
 *   "area"    = square feet typed in directly
 *   "length"  = linear feet typed in directly
 *   "count"   = a number of items
 */
export type ProjectType = {
  id: string;
  label: string;
  side: Side;
  group: ProjectGroup;
  unit: "sqft" | "linear-ft" | "each";
  measure: "walls" | "ceiling" | "area" | "length" | "count";
  /** $ of labor per unit (per sq ft, per linear ft, or per item). Includes normal prep. */
  laborPerUnit: number;
  /** How many units ONE gallon covers in ONE coat. */
  coveragePerGallon: number;
  /** Shown under the menu and in the labor table. */
  description: string;
  /** Label for the size box when the customer types a total. */
  quantityLabel: string;
  /** Labor table wording, e.g. "per sq ft", "per door". */
  perLabel: string;
  /** Optional measuring tip shown under the size box. */
  hint?: string;
  /** Optional paint id to preselect (must be usable for this group). */
  defaultProduct?: string;
};

export type PaintProduct = {
  id: string;
  label: string;
  tier: "good" | "better" | "best";
  /** Which section of the Paint & Finishes page it's listed under. */
  category: "interior" | "trim" | "exterior" | "specialty";
  /** What the customer is charged per gallon. */
  pricePerGallon: number;
  /** Surface families this paint can be used on. */
  usableFor: ProjectGroup[];
  /** Optional: limit this paint to specific kinds of work (project type ids). */
  onlyFor?: string[];
  description: string;
};

export type Sheen = {
  id: string;
  label: string;
  /** $ added to the paint price per gallon. */
  pricePerGallonAdjust: number;
  /** Labor multiplier (1 = no change, 1.15 = 15% more). */
  laborMultiplier: number;
  bestFor: string;
  /** 0 (flat) to 4 (high-gloss). Only used to draw the swatch. */
  gloss: number;
};

export type AddOn = {
  id: string;
  label: string;
  /** "percent" = % added to the LABOR subtotal; "flat" = fixed dollar amount. */
  kind: "percent" | "flat";
  amount: number;
  description: string;
  /** Only offered when the job includes this side of the house. Leave out to always offer it. */
  appliesTo?: Side[];
  /** Show "from" / "+" next to the price because it's a starting price. */
  startingPrice?: boolean;
};

export type Location = { id: string; label: string; multiplier: number; tripFee: number };

// ---------------------------------------------------------------------------
// 1. Kinds of work. The estimator charges labor per unit for each one.
// ---------------------------------------------------------------------------
export const projectTypes: readonly ProjectType[] = [
  // ---- Interior ----------------------------------------------------------
  {
    id: "interior-walls",
    label: "Interior walls",
    side: "interior",
    group: "interior",
    unit: "sqft",
    measure: "walls",
    laborPerUnit: 1.65, // PLACEHOLDER
    coveragePerGallon: 350, // PLACEHOLDER
    description: "Bedrooms, living rooms, hallways. Price covers normal prep, cut-in, and rolling.",
    quantityLabel: "Wall area (sq ft)",
    perLabel: "sq ft",
  },
  {
    id: "ceilings",
    label: "Ceilings",
    side: "interior",
    group: "interior",
    unit: "sqft",
    measure: "ceiling",
    laborPerUnit: 1.35, // PLACEHOLDER
    coveragePerGallon: 350, // PLACEHOLDER
    description: "Flat or lightly textured ceilings. Popcorn removal is quoted separately.",
    quantityLabel: "Ceiling area (sq ft)",
    perLabel: "sq ft",
    defaultProduct: "ceiling-flat",
  },
  {
    id: "trim",
    label: "Interior trim & baseboards",
    side: "interior",
    group: "interior-trim",
    unit: "linear-ft",
    measure: "length",
    laborPerUnit: 2.25, // PLACEHOLDER
    coveragePerGallon: 400, // PLACEHOLDER
    description: "Baseboard, door and window casing, crown molding.",
    quantityLabel: "Total length (linear feet)",
    perLabel: "linear ft",
    hint: "Tip: baseboard length is roughly the room's perimeter.",
  },
  {
    id: "doors",
    label: "Interior doors",
    side: "interior",
    group: "interior-trim",
    unit: "each",
    measure: "count",
    laborPerUnit: 95, // PLACEHOLDER: per door, both sides
    coveragePerGallon: 4, // PLACEHOLDER: doors per gallon per coat
    description: "Both sides and the edges. Door casing is under trim.",
    quantityLabel: "Number of doors",
    perLabel: "door",
  },
  {
    id: "stair-railings",
    label: "Stair railings & spindles",
    side: "interior",
    group: "interior-trim",
    unit: "linear-ft",
    measure: "length",
    laborPerUnit: 22, // PLACEHOLDER: spindles are slow, careful brushwork
    coveragePerGallon: 25, // PLACEHOLDER
    description: "Handrail, spindles, and newel posts.",
    quantityLabel: "Railing length (linear feet)",
    perLabel: "linear ft",
    hint: "Measure along the handrail.",
  },
  {
    id: "cabinets",
    label: "Kitchen & bath cabinets",
    side: "interior",
    group: "cabinets",
    unit: "each",
    measure: "count",
    laborPerUnit: 85, // PLACEHOLDER: per door or drawer front, both sides + boxes
    coveragePerGallon: 10, // PLACEHOLDER
    description: "Count every door and drawer front. Includes degreasing, sanding, and priming the boxes.",
    quantityLabel: "Number of cabinet doors + drawer fronts",
    perLabel: "door/drawer",
  },

  // ---- Exterior ----------------------------------------------------------
  {
    id: "exterior-siding",
    label: "Exterior siding",
    side: "exterior",
    group: "exterior",
    unit: "sqft",
    measure: "area",
    laborPerUnit: 2.15, // PLACEHOLDER
    coveragePerGallon: 300, // PLACEHOLDER: rough siding drinks more paint
    description: "Lap, shingle, or panel siding. Includes scraping and caulking of normal wear.",
    quantityLabel: "Siding area (sq ft)",
    perLabel: "sq ft",
    hint: "Tip: a one-story house usually has about 1 to 1.2 sq ft of siding per sq ft of floor space.",
  },
  {
    id: "exterior-trim",
    label: "Exterior trim, fascia & soffits",
    side: "exterior",
    group: "exterior-trim",
    unit: "linear-ft",
    measure: "length",
    laborPerUnit: 3.25, // PLACEHOLDER: ladder work
    coveragePerGallon: 300, // PLACEHOLDER
    description: "Fascia boards, soffits, corner boards, and window and door trim outside.",
    quantityLabel: "Total trim length (linear feet)",
    perLabel: "linear ft",
    hint: "Tip: add the length of the gutter line (fascia) to the trim around each window and door.",
  },
  {
    id: "exterior-doors",
    label: "Front & exterior doors",
    side: "exterior",
    group: "exterior-trim",
    unit: "each",
    measure: "count",
    laborPerUnit: 165, // PLACEHOLDER: per door, both sides
    coveragePerGallon: 3, // PLACEHOLDER
    description: "Front, back, and side doors, both sides, with hardware removed and replaced.",
    quantityLabel: "Number of doors",
    perLabel: "door",
    defaultProduct: "exterior-door-enamel",
  },
  {
    id: "garage-doors",
    label: "Garage doors",
    side: "exterior",
    group: "exterior-trim",
    unit: "each",
    measure: "count",
    laborPerUnit: 285, // PLACEHOLDER: per single-car door, outside face
    coveragePerGallon: 2, // PLACEHOLDER
    description: "Outside face of the door, panels and edges. Count a double door as 2.",
    quantityLabel: "Number of garage doors (count a double as 2)",
    perLabel: "single door",
  },
  {
    id: "shutters",
    label: "Shutters",
    side: "exterior",
    group: "exterior-trim",
    unit: "each",
    measure: "count",
    laborPerUnit: 45, // PLACEHOLDER: per shutter
    coveragePerGallon: 8, // PLACEHOLDER
    description: "Per shutter (a pair is 2). Painted in place or taken down as needed.",
    quantityLabel: "Number of shutters",
    perLabel: "shutter",
  },
  {
    id: "deck",
    label: "Decks",
    side: "exterior",
    group: "deck-fence",
    unit: "sqft",
    measure: "area",
    laborPerUnit: 1.85, // PLACEHOLDER
    coveragePerGallon: 200, // PLACEHOLDER
    description: "Deck boards, rails, and steps. Includes cleaning and light sanding.",
    quantityLabel: "Deck surface (sq ft)",
    perLabel: "sq ft",
    hint: "Tip: length × width of the deck floor. Railings and steps are included.",
  },
  {
    id: "fence",
    label: "Fences",
    side: "exterior",
    group: "deck-fence",
    unit: "linear-ft",
    measure: "length",
    laborPerUnit: 6.5, // PLACEHOLDER: 6-ft fence, one side
    coveragePerGallon: 40, // PLACEHOLDER
    description: "Wood fences up to 6 feet tall, priced per side.",
    quantityLabel: "Fence length (linear feet)",
    perLabel: "linear ft, one side",
    hint: "Doing both sides? Enter double the length.",
  },
  {
    id: "masonry",
    label: "Brick, stucco & foundations",
    side: "exterior",
    group: "masonry",
    unit: "sqft",
    measure: "area",
    laborPerUnit: 2.4, // PLACEHOLDER
    coveragePerGallon: 150, // PLACEHOLDER: porous surfaces soak up paint
    description: "Painted brick, stucco, and concrete foundations. Includes crack filling.",
    quantityLabel: "Area to paint (sq ft)",
    perLabel: "sq ft",
  },
  {
    id: "porch-floor",
    label: "Porch, patio & garage floors",
    side: "exterior",
    group: "floor",
    unit: "sqft",
    measure: "area",
    laborPerUnit: 1.75, // PLACEHOLDER
    coveragePerGallon: 300, // PLACEHOLDER
    description: "Wood porches and concrete patios or garage floors. Includes cleaning and etching.",
    quantityLabel: "Floor area (sq ft)",
    perLabel: "sq ft",
  },
];

// ---------------------------------------------------------------------------
// 2. Paint products. Price is what the customer is charged per gallon.
// ---------------------------------------------------------------------------
export const paintProducts: readonly PaintProduct[] = [
  // ---- Interior walls & ceilings -----------------------------------------
  {
    id: "ceiling-flat",
    label: "Flat ceiling paint",
    tier: "good",
    category: "interior",
    pricePerGallon: 34, // PLACEHOLDER
    usableFor: ["interior"],
    onlyFor: ["ceilings"],
    description: "Ultra-flat and spatter-resistant. Hides ceiling seams and roller marks.",
  },
  {
    id: "interior-standard",
    label: "Standard interior acrylic",
    tier: "good",
    category: "interior",
    pricePerGallon: 38, // PLACEHOLDER
    usableFor: ["interior"],
    description: "Solid coverage for rentals, closets, and rooms that get repainted often.",
  },
  {
    id: "interior-premium",
    label: "Premium interior, low-VOC",
    tier: "better",
    category: "interior",
    pricePerGallon: 62, // PLACEHOLDER
    usableFor: ["interior", "interior-trim"],
    description: "Scrubbable, low-odor, and better hide. The usual pick for lived-in rooms.",
  },
  {
    id: "interior-kitchen-bath",
    label: "Kitchen & bath, mildew-resistant",
    tier: "better",
    category: "interior",
    pricePerGallon: 68, // PLACEHOLDER
    usableFor: ["interior"],
    description: "Stands up to steam and splashes, with a mildew-resistant film for bathrooms.",
  },
  {
    id: "interior-zero-voc",
    label: "Zero-VOC, allergy-friendly",
    tier: "best",
    category: "interior",
    pricePerGallon: 74, // PLACEHOLDER
    usableFor: ["interior", "interior-trim"],
    description: "Virtually no odor. A good choice for nurseries and anyone sensitive to fumes.",
  },
  {
    id: "interior-ultra",
    label: "Ultra-premium interior",
    tier: "best",
    category: "interior",
    pricePerGallon: 86, // PLACEHOLDER
    usableFor: ["interior", "interior-trim"],
    description: "Richest color and the most washable finish, for deep colors and busy rooms.",
  },

  // ---- Interior trim, doors & cabinets -----------------------------------
  {
    id: "trim-standard",
    label: "Trim & door paint",
    tier: "good",
    category: "trim",
    pricePerGallon: 46, // PLACEHOLDER
    usableFor: ["interior-trim"],
    description: "A hard-wearing acrylic for baseboards and doors on a budget.",
  },
  {
    id: "enamel",
    label: "Trim & cabinet enamel",
    tier: "best",
    category: "trim",
    pricePerGallon: 88, // PLACEHOLDER
    usableFor: ["interior-trim", "cabinets"],
    description: "Self-leveling urethane-modified enamel that dries hard and resists chips.",
  },
  {
    id: "cabinet-urethane",
    label: "Cabinet-grade waterborne urethane",
    tier: "best",
    category: "trim",
    pricePerGallon: 105, // PLACEHOLDER
    usableFor: ["cabinets"],
    description: "Factory-like finish for kitchen cabinets. The toughest option for daily use.",
  },

  // ---- Exterior siding & trim --------------------------------------------
  {
    id: "exterior-standard",
    label: "Exterior acrylic",
    tier: "good",
    category: "exterior",
    pricePerGallon: 58, // PLACEHOLDER
    usableFor: ["exterior", "exterior-trim"],
    description: "Good weather resistance for sheltered walls and outbuildings.",
  },
  {
    id: "exterior-mid",
    label: "Exterior satin, mid-grade",
    tier: "better",
    category: "exterior",
    pricePerGallon: 68, // PLACEHOLDER
    usableFor: ["exterior", "exterior-trim"],
    description: "Better hide and fade resistance. A solid everyday choice for siding and trim.",
  },
  {
    id: "exterior-premium",
    label: "Premium exterior, all-weather",
    tier: "best",
    category: "exterior",
    pricePerGallon: 82, // PLACEHOLDER
    usableFor: ["exterior", "exterior-trim"],
    description: "Built for wet Willamette Valley winters: flexible, mildew-resistant, fade-resistant.",
  },
  {
    id: "exterior-door-enamel",
    label: "Exterior door & trim enamel",
    tier: "best",
    category: "exterior",
    pricePerGallon: 92, // PLACEHOLDER
    usableFor: ["exterior-trim"],
    description: "Hard, glossy, and UV-resistant. Made for front doors and high-touch trim.",
  },
  {
    id: "solid-stain",
    label: "Solid-color stain",
    tier: "better",
    category: "exterior",
    pricePerGallon: 62, // PLACEHOLDER
    usableFor: ["exterior", "deck-fence"],
    description: "Opaque color that still shows wood texture. For cedar siding, decks, and fences.",
  },

  // ---- Stains, masonry & floors ------------------------------------------
  {
    id: "semi-transparent-stain",
    label: "Semi-transparent stain",
    tier: "good",
    category: "specialty",
    pricePerGallon: 52, // PLACEHOLDER
    usableFor: ["deck-fence"],
    description: "Tints and protects while letting the wood grain show through.",
  },
  {
    id: "deck-coating",
    label: "Deck & porch resurfacer",
    tier: "best",
    category: "specialty",
    pricePerGallon: 74, // PLACEHOLDER
    usableFor: ["deck-fence", "floor"],
    description: "Thick, textured coating that fills cracks and gives older boards new life.",
  },
  {
    id: "masonry-acrylic",
    label: "Masonry & stucco acrylic",
    tier: "better",
    category: "specialty",
    pricePerGallon: 60, // PLACEHOLDER
    usableFor: ["masonry"],
    description: "Breathable paint for brick, stucco, and block that lets moisture escape.",
  },
  {
    id: "masonry-elastomeric",
    label: "Elastomeric masonry coating",
    tier: "best",
    category: "specialty",
    pricePerGallon: 78, // PLACEHOLDER
    usableFor: ["masonry"],
    description: "Thick, stretchy film that bridges hairline cracks and sheds driving rain.",
  },
  {
    id: "porch-floor-enamel",
    label: "Porch & floor enamel",
    tier: "better",
    category: "specialty",
    pricePerGallon: 64, // PLACEHOLDER
    usableFor: ["floor"],
    description: "Tough, scuff-resistant paint for wood porches and concrete patios.",
  },
  {
    id: "floor-epoxy",
    label: "One-part epoxy floor coating",
    tier: "best",
    category: "specialty",
    pricePerGallon: 95, // PLACEHOLDER
    usableFor: ["floor"],
    description: "Resists hot tires, oil, and road salt. The go-to for garage floors.",
  },
];

// ---------------------------------------------------------------------------
// 3. Sheens. Added to the paint price per gallon; glossier sheens take more
//    careful prep, so they can carry a small labor multiplier (1 = no change).
// ---------------------------------------------------------------------------
export const sheens: readonly Sheen[] = [
  {
    id: "flat",
    label: "Flat / matte",
    pricePerGallonAdjust: 0, // PLACEHOLDER
    laborMultiplier: 1, // PLACEHOLDER
    bestFor: "Ceilings, low-traffic walls, and stains. Hides flaws best, least washable.",
    gloss: 0,
  },
  {
    id: "eggshell",
    label: "Eggshell",
    pricePerGallonAdjust: 2, // PLACEHOLDER
    laborMultiplier: 1, // PLACEHOLDER
    bestFor: "Living rooms, bedrooms, hallways. A soft glow that wipes clean.",
    gloss: 1,
  },
  {
    id: "satin",
    label: "Satin",
    pricePerGallonAdjust: 3, // PLACEHOLDER
    laborMultiplier: 1, // PLACEHOLDER
    bestFor: "Kitchens, baths, kids' rooms, siding, and floors.",
    gloss: 2,
  },
  {
    id: "semi-gloss",
    label: "Semi-gloss",
    pricePerGallonAdjust: 5, // PLACEHOLDER
    laborMultiplier: 1.05, // PLACEHOLDER
    bestFor: "Trim, doors, and cabinets. Durable and easy to scrub.",
    gloss: 3,
  },
  {
    id: "high-gloss",
    label: "High-gloss",
    pricePerGallonAdjust: 8, // PLACEHOLDER
    laborMultiplier: 1.15, // PLACEHOLDER: shows every flaw, so prep takes longer
    bestFor: "Front doors and statement trim. Shows every flaw, so prep matters.",
    gloss: 4,
  },
];

// ---------------------------------------------------------------------------
// 4. Optional add-ons (whole job).
// ---------------------------------------------------------------------------
export const addOns: readonly AddOn[] = [
  {
    id: "primer",
    label: "Full primer coat",
    kind: "percent",
    amount: 25, // PLACEHOLDER
    description: "For new drywall, bare wood, water stains, or switching from oil-based paint.",
  },
  {
    id: "color-change",
    label: "Big color change (dark to light)",
    kind: "percent",
    amount: 20, // PLACEHOLDER
    description: "An extra coat so a deep color doesn't ghost through the new one.",
  },
  {
    id: "repairs",
    label: "Drywall or wood repair",
    kind: "flat",
    amount: 175, // PLACEHOLDER: starting price, confirmed on site
    description: "Patching holes and cracks or replacing small rotted sections. Starting price.",
    startingPrice: true,
  },
  {
    id: "pressure-wash",
    label: "Pressure washing",
    kind: "flat",
    amount: 275, // PLACEHOLDER
    description: "Removes dirt, chalking, and mildew so exterior paint and stain bond.",
    appliesTo: ["exterior"],
  },
  {
    id: "lead-safe",
    label: "Lead-safe practices (home built before 1978)",
    kind: "percent",
    amount: 15, // PLACEHOLDER
    description: "EPA RRP containment and cleanup for older homes with original paint.",
  },
];

// ---------------------------------------------------------------------------
// 5. Service areas. Prices are multiplied by `multiplier`, then `tripFee` is
//    added. With every multiplier 1 and every trip fee 0, the page tells
//    customers that the same pricing applies in all three towns.
// ---------------------------------------------------------------------------
export const locations: readonly Location[] = [
  { id: "albany", label: "Albany", multiplier: 1, tripFee: 0 }, // PLACEHOLDER
  { id: "lebanon", label: "Lebanon", multiplier: 1, tripFee: 0 }, // PLACEHOLDER
  { id: "corvallis", label: "Corvallis", multiplier: 1, tripFee: 0 }, // PLACEHOLDER
];

// ---------------------------------------------------------------------------
// 6. General estimate settings.
// ---------------------------------------------------------------------------
export const estimateSettings = {
  /** Smallest job total the estimator will show. PLACEHOLDER */
  minimumJob: 450,
  /** Labor multiplier when the customer picks a single coat. PLACEHOLDER */
  oneCoatLaborFactor: 0.7,
  /** The estimate is shown as a range: total minus/plus this fraction (0.15 = 15%). */
  rangeSpread: 0.15,
  /** Range ends are rounded to the nearest multiple of this many dollars. */
  roundTo: 25,
  /** Most areas a customer can add to one estimate. */
  maxLines: 12,
  /** Sanity limits so typos like "1200" feet of room length get caught. */
  limits: {
    roomFeet: 100,
    ceilingHeightFeet: 30,
    sqft: 20000,
    linearFeet: 5000,
    count: 300,
  },
} as const;
