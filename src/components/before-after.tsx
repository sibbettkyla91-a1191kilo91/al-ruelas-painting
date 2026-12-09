import { useId, useState } from "react";
import type { BeforeAfterPair } from "@/lib/site";

/**
 * Drag-to-compare before/after photo. Uses a native range input, so it works
 * with touch, mouse, and keyboard without extra libraries.
 * Add photo pairs in src/lib/site.ts → beforeAfter.
 */
export function BeforeAfter({ pair }: { pair: BeforeAfterPair }) {
  const [pos, setPos] = useState(50);
  const id = useId();

  return (
    <figure>
      <div className="relative aspect-4/3 overflow-hidden rounded-2xl bg-cream shadow-card select-none">
        <img src={pair.after} alt={`After: ${pair.alt}`} className="absolute inset-0 h-full w-full object-cover" />
        <img
          src={pair.before}
          alt={`Before: ${pair.alt}`}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        />
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-canvas shadow" style={{ left: `${pos}%` }} aria-hidden>
          <span className="absolute top-1/2 left-1/2 size-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-canvas bg-forest/80" />
        </div>
        <span className="absolute top-3 left-3 rounded-full bg-ink/60 px-2 py-0.5 text-xs font-semibold text-canvas">
          Before
        </span>
        <span className="absolute top-3 right-3 rounded-full bg-ink/60 px-2 py-0.5 text-xs font-semibold text-canvas">
          After
        </span>
        <label htmlFor={id} className="sr-only">
          Compare before and after
        </label>
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
      <figcaption className="mt-2 text-sm text-muted">{pair.caption}</figcaption>
    </figure>
  );
}
