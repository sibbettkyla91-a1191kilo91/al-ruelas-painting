import { Link } from "@tanstack/react-router";
import { Calculator, Phone } from "lucide-react";
import { hasPhone, telHref } from "@/lib/site";

/**
 * Thumb-reach call / quote buttons pinned to the bottom of the screen on phones.
 * Hidden on large screens, where the header buttons are always visible.
 * The Call button only appears once a phone number is set in src/lib/site.ts.
 */
export function MobileCtaBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-md gap-2">
        {hasPhone() ? (
          <a
            href={telHref()}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-forest px-4 text-sm font-semibold text-canvas"
          >
            <Phone className="size-4" aria-hidden />
            Call now
          </a>
        ) : (
          <Link
            to="/paint-and-finishes"
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border border-line bg-canvas px-4 text-sm font-semibold text-ink"
          >
            <Calculator className="size-4" aria-hidden />
            Price estimator
          </Link>
        )}
        <Link
          to="/contact"
          className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-clay px-4 text-sm font-semibold text-canvas"
        >
          Free estimate
        </Link>
      </div>
    </div>
  );
}
