import { createFileRoute } from "@tanstack/react-router";
import { Calculator, Info } from "lucide-react";
import { PaintEstimator } from "@/components/paint-estimator";
import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { formatMoney, pricesAreUniform, projectTypesFor } from "@/lib/paint-estimate";
import {
  addOns,
  paintProducts,
  PRICES_ARE_PLACEHOLDERS,
  PRICES_LAST_UPDATED,
  projectTypes,
  sheens,
} from "@/lib/paint-prices";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/paint-and-finishes")({
  component: PaintAndFinishesPage,
  head: () => ({
    meta: [
      { title: `Paint & Finishes Price Estimator | ${site.name}` },
      {
        name: "description",
        content:
          "Compare paint grades and sheens and get an instant painting estimate for interior walls, ceilings, exterior siding, trim, doors, and cabinets in Albany, Lebanon, and Corvallis, Oregon.",
      },
    ],
  }),
});

const TIER_STYLES = {
  good: "bg-cream text-ink",
  better: "bg-sage-light text-sage-dark",
  best: "bg-clay-light text-clay-dark",
} as const;

const PAINT_CATEGORIES = [
  { id: "interior", title: "Interior walls & ceilings" },
  { id: "trim", title: "Interior trim, doors & cabinets" },
  { id: "exterior", title: "Exterior siding, trim & doors" },
  { id: "specialty", title: "Stains, masonry & floors" },
] as const;

function PaintAndFinishesPage() {
  return (
    <main>
      {/* Intro */}
      <section className="border-b border-line bg-canvas">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 sm:py-16 lg:grid-cols-[1.5fr_1fr] lg:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-sage">Paint &amp; Finishes</p>
            <h1 className="mt-2 text-4xl sm:text-5xl">Pick your paint. See a price.</h1>
            <p className="mt-4 max-w-2xl text-lg text-muted">
              Browse the paints and sheens we use, then build a quick estimate for your rooms or the outside of
              the house. Every number updates as you go.
            </p>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <Button asChild size="lg">
              <a href="#estimator">
                <Calculator className="size-4" aria-hidden />
                Jump to the estimator
              </a>
            </Button>
            <p className="text-sm text-muted">
              {pricesAreUniform()
                ? "Same prices in Albany, Lebanon & Corvallis."
                : "Serving Albany, Lebanon & Corvallis."}
            </p>
          </div>
        </div>
        {PRICES_ARE_PLACEHOLDERS ? (
          <div className="border-t border-line bg-clay-light/50">
            <p className="mx-auto flex max-w-6xl items-start gap-2 px-4 py-3 text-sm text-clay-dark sm:px-6">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              Sample pricing: these figures are typical for the area and are being finalized. Your written
              quote is always the final word.
            </p>
          </div>
        ) : null}
      </section>

      {/* Paints */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <SectionHeading
          kicker="Paint options"
          title="Good, better, best."
          lede="Prices are per gallon, as billed on your job. Better paint covers in fewer coats and holds up to scrubbing and weather longer."
        />
        <div className="mt-10 grid gap-10">
          {PAINT_CATEGORIES.map((group) => {
            const items = paintProducts.filter((p) => p.category === group.id);
            if (!items.length) return null;
            return (
              <div key={group.title}>
                <h3 className="text-xl">{group.title}</h3>
                <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((p) => (
                    <li key={p.id} className="flex flex-col rounded-2xl bg-canvas p-5 shadow-card ring-1 ring-line">
                      <div className="flex items-start justify-between gap-3">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider",
                            TIER_STYLES[p.tier],
                          )}
                        >
                          {p.tier}
                        </span>
                        <p className="text-right">
                          <span className="font-display text-2xl">{formatMoney(p.pricePerGallon)}</span>
                          <span className="text-sm text-muted">/gal</span>
                        </p>
                      </div>
                      <h4 className="mt-3 text-lg">{p.label}</h4>
                      <p className="mt-1 text-sm text-muted">{p.description}</p>
                      <p className="mt-auto pt-3 text-xs text-muted">
                        <span className="font-semibold text-ink">Use for:</span>{" "}
                        {projectTypesFor(p.id)
                          .map((t) => t.label)
                          .join(", ")}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sheens */}
      <section className="bg-cream/50 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading
            kicker="Sheens"
            title="From flat to high-gloss."
            lede="More shine means more durable and easier to clean, but it also shows every dent. Sheen upcharges are added per gallon."
          />
          <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {sheens.map((s) => (
              <li key={s.id} className="overflow-hidden rounded-2xl bg-canvas shadow-card ring-1 ring-line">
                <SheenSwatch gloss={s.gloss} />
                <div className="p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-lg">{s.label}</h3>
                  </div>
                  <p className="text-sm font-semibold text-sage-dark">
                    {s.pricePerGallonAdjust ? `+${formatMoney(s.pricePerGallonAdjust)}/gal` : "No upcharge"}
                    {s.laborMultiplier > 1 ? ` · +${Math.round((s.laborMultiplier - 1) * 100)}% labor` : ""}
                  </p>
                  <p className="mt-2 text-sm text-muted">{s.bestFor}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Labor rates + extras */}
      <section className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <SectionHeading
            kicker="Labor"
            title="What the work costs."
            lede="Labor includes normal prep: patching nail holes, light sanding, caulking, masking, and cleanup. Paint is billed separately at the gallon prices above."
          />
          <div className="mt-8 overflow-hidden rounded-2xl bg-canvas shadow-card ring-1 ring-line">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Labor rates by kind of work</caption>
              <thead className="bg-cream/60 text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Kind of work
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Labor rate
                  </th>
                </tr>
              </thead>
              {(["interior", "exterior"] as const).map((side) => (
              <tbody key={side} className="divide-y divide-line border-t border-line">
                <tr className="bg-paper/70">
                  <th scope="colgroup" colSpan={2} className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-sage">
                    {side === "interior" ? "Inside the house" : "Outside the house"}
                  </th>
                </tr>
                {projectTypes.filter((t) => t.side === side).map((t) => (
                  <tr key={t.id}>
                    <th scope="row" className="px-4 py-3 align-top font-normal">
                      <span className="block font-semibold text-ink">{t.label}</span>
                      <span className="block text-muted">{t.description}</span>
                    </th>
                    <td className="px-4 py-3 text-right align-top whitespace-nowrap">
                      <span className="font-display text-lg">
                        {t.unit === "each" ? formatMoney(t.laborPerUnit) : `$${t.laborPerUnit.toFixed(2)}`}
                      </span>
                      <span className="block text-muted">per {t.perLabel}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
              ))}
            </table>
          </div>
        </div>

        <div>
          <SectionHeading kicker="Extras" title="When a job needs more." />
          <ul className="mt-8 grid gap-3">
            {addOns.map((a) => (
              <li key={a.id} className="rounded-2xl bg-canvas p-4 ring-1 ring-line">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-sans text-base font-semibold tracking-normal">
                    {a.label}
                  </h3>
                  <span className="shrink-0 text-sm font-semibold text-sage-dark">
                    {a.kind === "percent"
                      ? `+${a.amount}% labor`
                      : `${a.startingPrice ? "from " : ""}${formatMoney(a.amount)}`}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">{a.description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Estimator */}
      <section id="estimator" className="scroll-mt-28 border-t border-line bg-cream/40 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading
            kicker="Estimator"
            title="Build your estimate."
            lede="Add each room or surface, choose your paint and sheen, and watch the total update. When it looks right, send it to Al for a firm quote."
          />
          <div className="mt-10">
            <PaintEstimator />
          </div>
          <p className="mt-8 text-xs text-muted">Prices last updated {PRICES_LAST_UPDATED}.</p>
        </div>
      </section>
    </main>
  );
}

/** A little paint chip that gets shinier as the sheen goes up. */
function SheenSwatch({ gloss }: { gloss: number }) {
  const shine = [0, 0.18, 0.32, 0.5, 0.75][gloss] ?? 0;
  return (
    <div
      className="h-20 bg-sage"
      style={{
        backgroundImage: `linear-gradient(125deg, rgba(255,255,255,0) 30%, rgba(255,255,255,${shine}) 48%, rgba(255,255,255,0) ${52 + gloss * 4}%), linear-gradient(180deg, rgba(0,0,0,${0.04 * gloss}) 0%, rgba(0,0,0,0) 100%)`,
      }}
      aria-hidden
    />
  );
}
