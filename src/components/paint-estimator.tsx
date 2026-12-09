import { Link } from "@tanstack/react-router";
import { AlertCircle, Info, Phone, Plus, Trash2 } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { Button } from "@/components/ui/button";
import {
  addOnsFor,
  calculateEstimate,
  calculateRunningEstimate,
  defaultProductFor,
  defaultSheenFor,
  formatMoney,
  getProjectType,
  pricesAreUniform,
  productsFor,
  sidesOf,
  summarizeEstimate,
  UNIT_LABELS,
  type Estimate,
  type FieldError,
  type JobInput,
  type LineInput,
} from "@/lib/paint-estimate";
import { estimateSettings, locations, projectTypes, sheens, type AddOn } from "@/lib/paint-prices";
import { useAttachedPhotos } from "@/lib/photo-store";
import { hasPhone, site, telHref } from "@/lib/site";
import { cn } from "@/lib/utils";

const inputClass =
  "mt-1 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-base text-ink outline-none transition-colors focus:border-sage aria-[invalid=true]:border-clay aria-[invalid=true]:bg-clay-light/80";

function newLine(id: string, projectType = "interior-walls"): LineInput {
  const type = getProjectType(projectType);
  const usesDims = type?.measure === "walls" || type?.measure === "ceiling";
  return {
    id,
    projectType,
    mode: usesDims ? "dimensions" : "total",
    length: "",
    width: "",
    height: type?.measure === "walls" ? "8" : "",
    quantity: "",
    product: defaultProductFor(projectType)?.id ?? "",
    sheen: defaultSheenFor(projectType)?.id ?? "",
  };
}

function addOnPriceLabel(a: AddOn) {
  return a.kind === "percent" ? `+${a.amount}% of labor` : `${formatMoney(a.amount)}${a.startingPrice ? "+" : ""}`;
}

export function PaintEstimator() {
  const nextId = useRef(2);
  const [lines, setLines] = useState<LineInput[]>(() => [newLine("line-1")]);
  const [location, setLocation] = useState<string>("albany");
  const [coats, setCoats] = useState<number>(2);
  const [chosenAddOns, setChosenAddOns] = useState<string[]>([]);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [showAllErrors, setShowAllErrors] = useState(false);

  const job: JobInput = { location, coats, addOns: chosenAddOns, lines };
  const { result, pendingLineIds, errors } = useMemo(
    () => calculateRunningEstimate(job),
    [location, coats, chosenAddOns, lines], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const pendingAreas = lines.flatMap((l, i) => (pendingLineIds.includes(l.id) ? [i + 1] : []));

  const availableAddOns = addOnsFor(sidesOf(lines));
  const uniform = pricesAreUniform();

  function errorFor(lineId: string | undefined, field: FieldError["field"]) {
    const key = `${lineId ?? "job"}:${field}`;
    if (!showAllErrors && !touched[key]) return undefined;
    return errors.find((e) => e.lineId === lineId && e.field === field)?.message;
  }
  const touch = (lineId: string | undefined, field: string) =>
    setTouched((t) => ({ ...t, [`${lineId ?? "job"}:${field}`]: true }));

  function updateLine(id: string, patch: Partial<LineInput>) {
    setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }

  function changeType(id: string, projectType: string) {
    setLines((ls) =>
      ls.map((l) => {
        if (l.id !== id) return l;
        const fresh = newLine(id, projectType);
        // Keep any measurements already typed when they still make sense.
        return { ...fresh, length: l.length, width: l.width, height: l.height || fresh.height };
      }),
    );
  }

  function addLine() {
    if (lines.length >= estimateSettings.maxLines) return;
    const id = `line-${nextId.current++}`;
    setLines((ls) => {
      const prev = ls[ls.length - 1];
      if (!prev) return [newLine(id)];
      // A room's walls are usually followed by its ceiling: reuse the room size.
      const ceiling = newLine(id, "ceilings");
      const reuse = prev.projectType === "interior-walls" && prev.mode === "dimensions";
      return [...ls, reuse ? { ...ceiling, length: prev.length, width: prev.width } : ceiling];
    });
  }

  function removeLine(id: string) {
    setLines((ls) => ls.filter((l) => l.id !== id));
  }

  function toggleAddOn(id: string) {
    setChosenAddOns((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  }

  function revealErrors() {
    setShowAllErrors(true);
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>("[aria-invalid='true']");
      first?.focus();
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  const summary = result.ok ? summarizeEstimate(result.estimate, coats) : undefined;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <form className="grid gap-6" noValidate onSubmit={(e) => e.preventDefault()} aria-label="Paint estimate">
        {/* Location */}
        <fieldset className="rounded-2xl bg-canvas p-5 shadow-card ring-1 ring-line sm:p-6">
          <legend className="sr-only">Where is the job?</legend>
          <p className="font-display text-xl" aria-hidden>
            1. Where is the job?
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Town">
            {locations.map((l) => (
              <label
                key={l.id}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center justify-center rounded-xl border px-2 text-center text-sm font-semibold transition-colors",
                  location === l.id ? "border-sage bg-sage-light text-sage-dark" : "border-line hover:border-ink/40",
                )}
              >
                <input
                  type="radio"
                  name="location"
                  value={l.id}
                  checked={location === l.id}
                  onChange={() => setLocation(l.id)}
                  className="sr-only"
                />
                {l.label}
              </label>
            ))}
          </div>
          <p className="mt-3 flex items-start gap-2 text-sm text-muted">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            {uniform
              ? "Same pricing in Albany, Lebanon, and Corvallis. This estimate applies to all three."
              : "Pricing varies slightly by town to cover travel."}
          </p>
        </fieldset>

        {/* Areas */}
        <fieldset className="rounded-2xl bg-canvas p-5 shadow-card ring-1 ring-line sm:p-6">
          <legend className="sr-only">What are we painting?</legend>
          <p className="font-display text-xl" aria-hidden>
            2. What are we painting?
          </p>
          <p className="mt-1 text-sm text-muted">Add one entry per room or surface. Measure in feet.</p>

          <ol className="mt-5 grid gap-4">
            {lines.map((line, i) => (
              <LineEditor
                key={line.id}
                index={i}
                line={line}
                canRemove={lines.length > 1}
                coats={coats}
                location={location}
                onChange={(patch) => updateLine(line.id, patch)}
                onTypeChange={(t) => changeType(line.id, t)}
                onRemove={() => removeLine(line.id)}
                onBlur={(field) => touch(line.id, field)}
                errorFor={(field) => errorFor(line.id, field)}
              />
            ))}
          </ol>

          {errorFor(undefined, "lines") ? (
            <p className="mt-3 text-sm font-semibold text-clay-dark" role="alert">
              {errorFor(undefined, "lines")}
            </p>
          ) : null}

          <Button
            type="button"
            variant="ghost"
            className="mt-4 w-full sm:w-auto"
            onClick={addLine}
            disabled={lines.length >= estimateSettings.maxLines}
          >
            <Plus className="size-4" aria-hidden />
            Add another room or surface
          </Button>
        </fieldset>

        {/* Coats + extras */}
        <fieldset className="rounded-2xl bg-canvas p-5 shadow-card ring-1 ring-line sm:p-6">
          <legend className="sr-only">Coats and extras</legend>
          <p className="font-display text-xl" aria-hidden>
            3. Coats &amp; extras
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Coats">
            {[
              { n: 2, title: "Two coats", body: "Recommended for color changes and full coverage." },
              { n: 1, title: "One coat", body: "A refresh in the same color, over sound paint." },
            ].map((c) => (
              <label
                key={c.n}
                className={cn(
                  "cursor-pointer rounded-xl border p-4 transition-colors",
                  coats === c.n ? "border-sage bg-sage-light" : "border-line hover:border-ink/40",
                )}
              >
                <input
                  type="radio"
                  name="coats"
                  value={c.n}
                  checked={coats === c.n}
                  onChange={() => setCoats(c.n)}
                  className="sr-only"
                />
                <span className="block font-semibold">{c.title}</span>
                <span className="mt-0.5 block text-sm text-muted">{c.body}</span>
              </label>
            ))}
          </div>

          <p className="mt-6 text-sm font-semibold">Optional extras</p>
          <ul className="mt-2 grid gap-2">
            {availableAddOns.map((a) => {
              const id = `addon-${a.id}`;
              const checked = chosenAddOns.includes(a.id);
              return (
                <li key={a.id}>
                  <label
                    htmlFor={id}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                      checked ? "border-sage bg-sage-light/60" : "border-line hover:border-ink/40",
                    )}
                  >
                    <input
                      id={id}
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAddOn(a.id)}
                      className="mt-1 size-4 accent-[var(--color-sage)]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="font-semibold">{a.label}</span>
                        <span className="text-sm font-semibold text-sage-dark">{addOnPriceLabel(a)}</span>
                      </span>
                      <span className="block text-sm text-muted">{a.description}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>

        {/* Photos */}
        <fieldset className="rounded-2xl bg-canvas p-5 shadow-card ring-1 ring-line sm:p-6">
          <legend className="sr-only">Photos</legend>
          <p className="font-display text-xl" aria-hidden>
            4. Add photos
          </p>
          <PhotoPicker className="mt-3" label="Photos of the areas to paint (optional)" />
          <p className="mt-3 text-xs text-muted">
            Photos stay on your device until you send a quote request. They don&apos;t change the online estimate.
          </p>
        </fieldset>
      </form>

      {/* Summary */}
      <aside id="estimate-summary" className="lg:sticky lg:top-28" aria-live="polite">
        <SummaryCard
          result={result.ok ? result.estimate : undefined}
          errorCount={errors.length}
          pendingAreas={pendingAreas}
          coats={coats}
          summary={summary}
          onShowErrors={revealErrors}
        />
      </aside>

      {/* Phone: running total pinned to the bottom of the screen */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Estimate</p>
            <p className="truncate font-display text-xl">
              {result.ok ? `${formatMoney(result.estimate.low)} – ${formatMoney(result.estimate.high)}` : "Add your sizes"}
            </p>
          </div>
          {result.ok ? (
            <Button asChild size="md" variant="clay">
              <a href="#estimate-summary">See details</a>
            </Button>
          ) : (
            <Button type="button" size="md" variant="ghost" onClick={revealErrors}>
              What's missing?
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function LineEditor({
  index,
  line,
  canRemove,
  coats,
  location,
  onChange,
  onTypeChange,
  onRemove,
  onBlur,
  errorFor,
}: {
  index: number;
  line: LineInput;
  canRemove: boolean;
  coats: number;
  location: string;
  onChange: (patch: Partial<LineInput>) => void;
  onTypeChange: (projectType: string) => void;
  onRemove: () => void;
  onBlur: (field: string) => void;
  errorFor: (field: FieldError["field"]) => string | undefined;
}) {
  const uid = useId();
  const type = getProjectType(line.projectType);
  const supportsDims = type?.measure === "walls" || type?.measure === "ceiling";
  const usingDims = supportsDims && line.mode === "dimensions";
  const products = productsFor(line.projectType);

  // Price this one area on its own so customers see each line add up as they type.
  const solo = calculateEstimate({ location, coats, addOns: [], lines: [line] });
  const soloLine = solo.ok ? solo.estimate.lines[0] : undefined;

  const quantityLabel = type?.quantityLabel ?? "Size";
  const quantityHint = type?.hint;

  return (
    <li className="rounded-2xl border border-line bg-paper/60 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="mt-2 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold text-canvas">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <label htmlFor={`${uid}-type`} className="block text-sm font-semibold">
            What's being painted
          </label>
          <select
            id={`${uid}-type`}
            className={inputClass}
            value={line.projectType}
            onChange={(e) => onTypeChange(e.target.value)}
          >
            {(["interior", "exterior"] as const).map((side) => (
              <optgroup key={side} label={side === "interior" ? "Inside the house" : "Outside the house"}>
                {projectTypes
                  .filter((t) => t.side === side)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          {type ? <p className="mt-1 text-xs text-muted">{type.description}</p> : null}
        </div>
        {canRemove ? (
          <button
            type="button"
            onClick={onRemove}
            className="mt-6 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-clay-light hover:text-clay-dark"
            aria-label={`Remove area ${index + 1}`}
          >
            <Trash2 className="size-4" />
          </button>
        ) : null}
      </div>

      <div className="mt-4 sm:pl-10">
        {supportsDims ? (
          <div className="mb-3 inline-flex rounded-full bg-cream/70 p-1 text-sm" role="group" aria-label="How to measure">
            {(
              [
                ["dimensions", "Room size"],
                ["total", "I know the sq ft"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={line.mode === mode}
                onClick={() => onChange({ mode })}
                className={cn(
                  "min-h-9 rounded-full px-3 font-semibold transition-colors",
                  line.mode === mode ? "bg-canvas text-ink shadow-sm" : "text-muted hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}

        {usingDims ? (
          <div className={cn("grid gap-3", type?.measure === "walls" ? "grid-cols-3" : "grid-cols-2")}>
            <NumberField
              id={`${uid}-length`}
              label="Length (ft)"
              value={line.length ?? ""}
              error={errorFor("length")}
              onChange={(v) => onChange({ length: v })}
              onBlur={() => onBlur("length")}
              placeholder="12"
            />
            <NumberField
              id={`${uid}-width`}
              label="Width (ft)"
              value={line.width ?? ""}
              error={errorFor("width")}
              onChange={(v) => onChange({ width: v })}
              onBlur={() => onBlur("width")}
              placeholder="10"
            />
            {type?.measure === "walls" ? (
              <NumberField
                id={`${uid}-height`}
                label="Ceiling (ft)"
                value={line.height ?? ""}
                error={errorFor("height")}
                onChange={(v) => onChange({ height: v })}
                onBlur={() => onBlur("height")}
                placeholder="8"
              />
            ) : null}
          </div>
        ) : (
          <NumberField
            id={`${uid}-quantity`}
            label={quantityLabel}
            value={line.quantity ?? ""}
            error={errorFor("quantity")}
            hint={quantityHint}
            onChange={(v) => onChange({ quantity: v })}
            onBlur={() => onBlur("quantity")}
            inputMode={type?.unit === "each" ? "numeric" : "decimal"}
            placeholder={type?.unit === "each" ? "4" : "400"}
          />
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-product`} className="block text-sm font-semibold">
              Paint
            </label>
            <select
              id={`${uid}-product`}
              className={inputClass}
              value={line.product}
              aria-invalid={Boolean(errorFor("product"))}
              onChange={(e) => onChange({ product: e.target.value })}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} — {formatMoney(p.pricePerGallon)}/gal
                </option>
              ))}
            </select>
            {errorFor("product") ? <FieldMessage>{errorFor("product")}</FieldMessage> : null}
          </div>
          <div>
            <label htmlFor={`${uid}-sheen`} className="block text-sm font-semibold">
              Sheen
            </label>
            <select
              id={`${uid}-sheen`}
              className={inputClass}
              value={line.sheen}
              aria-invalid={Boolean(errorFor("sheen"))}
              onChange={(e) => onChange({ sheen: e.target.value })}
            >
              {sheens.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                  {s.pricePerGallonAdjust ? ` (+${formatMoney(s.pricePerGallonAdjust)}/gal)` : ""}
                </option>
              ))}
            </select>
            {errorFor("sheen") ? <FieldMessage>{errorFor("sheen")}</FieldMessage> : null}
          </div>
        </div>

        <p className="mt-3 text-sm text-muted">
          {soloLine ? (
            <>
              {soloLine.quantity.toLocaleString("en-US")} {UNIT_LABELS[soloLine.unit].short} · about{" "}
              {soloLine.gallons} gal ·{" "}
              <span className="font-semibold text-ink">{formatMoney(soloLine.total)}</span> for this area
            </>
          ) : (
            "Enter a size to price this area."
          )}
        </p>
      </div>
    </li>
  );
}

function NumberField({
  id,
  label,
  value,
  error,
  hint,
  onChange,
  onBlur,
  placeholder,
  inputMode = "decimal",
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  hint?: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  placeholder?: string;
  inputMode?: "decimal" | "numeric";
}) {
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        className={inputClass}
        value={value}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy || undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
      />
      {hint && !error ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      ) : null}
      {error ? <FieldMessage id={`${id}-error`}>{error}</FieldMessage> : null}
    </div>
  );
}

function FieldMessage({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <p id={id} className="mt-1 flex items-start gap-1 text-sm text-clay-dark">
      <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      {children}
    </p>
  );
}

// ---------------------------------------------------------------------------

function SummaryCard({
  result,
  errorCount,
  pendingAreas,
  coats,
  summary,
  onShowErrors,
}: {
  result?: Estimate;
  errorCount: number;
  pendingAreas: number[];
  coats: number;
  summary?: string;
  onShowErrors: () => void;
}) {
  const photos = useAttachedPhotos();
  return (
    <div className="overflow-hidden rounded-3xl bg-forest text-canvas shadow-lift">
      <div className="p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-cream/70">Your estimate</p>
        {result ? (
          <>
            <p className="mt-2 font-display text-4xl leading-tight">
              {formatMoney(result.low)} <span className="text-cream/60">–</span> {formatMoney(result.high)}
            </p>
            <p className="mt-1 text-sm text-cream/75">
              {result.locationLabel} · {coats} coat{coats === 1 ? "" : "s"} · labor &amp; paint included
            </p>
            {pendingAreas.length ? (
              <p className="mt-3 rounded-xl bg-canvas/10 px-3 py-2 text-sm text-cream/90">
                Not counted yet: area {pendingAreas.join(", ")}.{" "}
                <button type="button" onClick={onShowErrors} className="font-semibold underline underline-offset-4">
                  Finish {pendingAreas.length === 1 ? "it" : "them"}
                </button>
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p className="mt-2 font-display text-3xl leading-tight text-cream/90">Add your sizes</p>
            <p className="mt-1 text-sm text-cream/75">
              Your price range shows up here as soon as each area has a size.
            </p>
            {errorCount ? (
              <button
                type="button"
                onClick={onShowErrors}
                className="mt-3 text-sm font-semibold text-sage-light underline underline-offset-4"
              >
                Show what's missing ({errorCount})
              </button>
            ) : null}
          </>
        )}
      </div>

      {result ? (
        <div className="border-t border-canvas/10 bg-ink/20 px-6 py-5 text-sm">
          <ul className="space-y-2">
            {result.lines.map((l, i) => (
              <li key={l.id} className="flex justify-between gap-3">
                <span className="text-cream/85">
                  {i + 1}. {l.label}{" "}
                  <span className="text-cream/55">
                    ({l.quantity.toLocaleString("en-US")} {UNIT_LABELS[l.unit].short})
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{formatMoney(l.total)}</span>
              </li>
            ))}
            {result.addOns.map((a) => (
              <li key={a.id} className="flex justify-between gap-3">
                <span className="text-cream/85">{a.label}</span>
                <span className="font-semibold tabular-nums">{formatMoney(a.amount)}</span>
              </li>
            ))}
            {result.locationAdjustment ? (
              <li className="flex justify-between gap-3">
                <span className="text-cream/85">{result.locationLabel} adjustment</span>
                <span className="font-semibold tabular-nums">{formatMoney(result.locationAdjustment)}</span>
              </li>
            ) : null}
            {result.tripFee ? (
              <li className="flex justify-between gap-3">
                <span className="text-cream/85">Trip charge</span>
                <span className="font-semibold tabular-nums">{formatMoney(result.tripFee)}</span>
              </li>
            ) : null}
          </ul>
          <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-canvas/10 pt-4 text-cream/75">
            <dt>Labor</dt>
            <dd className="text-right tabular-nums">{formatMoney(result.laborSubtotal)}</dd>
            <dt>Paint &amp; materials</dt>
            <dd className="text-right tabular-nums">{formatMoney(result.materialsSubtotal)}</dd>
            <dt className="font-semibold text-canvas">Midpoint</dt>
            <dd className="text-right font-semibold text-canvas tabular-nums">{formatMoney(result.total)}</dd>
          </dl>
          {result.minimumApplied ? (
            <p className="mt-3 text-cream/75">
              Includes our {formatMoney(estimateSettings.minimumJob)} minimum for small jobs.
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-3 border-t border-canvas/10 p-6">
        {photos.length ? (
          <p className="text-sm text-cream/80">
            {photos.length} photo{photos.length === 1 ? "" : "s"} will be sent with your quote request.
          </p>
        ) : null}
        <Button asChild size="lg" variant="clay" className="w-full">
          <Link to="/contact" search={summary ? { estimate: summary } : {}}>
            Request a firm quote
          </Link>
        </Button>
        {hasPhone() ? (
          <Button asChild size="lg" variant="light" className="w-full">
            <a href={telHref()}>
              <Phone className="size-4" aria-hidden />
              Call {site.phoneLabel || site.phone}
            </a>
          </Button>
        ) : null}
        <p className="text-xs leading-relaxed text-cream/65">
          <strong className="text-cream/85">This is an estimate, not a quote.</strong> Final pricing depends on
          surface condition, prep, access, and color, and is confirmed in writing after Al walks the job. Free,
          no obligation.
        </p>
      </div>
    </div>
  );
}
