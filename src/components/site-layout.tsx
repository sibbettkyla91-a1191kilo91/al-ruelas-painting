import { useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { MobileCtaBar } from "@/components/mobile-cta-bar";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

/** Pages that show their own bottom bar on phones instead of the call/quote bar. */
const OWN_MOBILE_BAR = ["/paint-and-finishes"];

export function SiteLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const showCtaBar = !OWN_MOBILE_BAR.includes(pathname.replace(/\/$/, ""));

  return (
    <div className="flex min-h-dvh flex-col bg-paper pb-20 text-ink lg:pb-0">
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
      {showCtaBar ? <MobileCtaBar /> : null}
    </div>
  );
}
