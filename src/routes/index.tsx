import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Calculator, CheckCircle2, MapPin, Phone } from "lucide-react";
import { EstimateForm } from "@/components/estimate-form";
import { Gallery } from "@/components/gallery";
import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { gallery, hasPhone, processSteps, services, site, telHref } from "@/lib/site";

export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({
    meta: [
      { title: `${site.name} | Interior & Exterior Painting in ${site.seoLocation}` },
      { name: "description", content: site.description },
    ],
  }),
});

function Home() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HousePainter",
    name: site.name,
    alternateName: site.legalName,
    description: site.description,
    image: "/images/hero-craftsman.jpg",
    address: {
      "@type": "PostalAddress",
      addressLocality: site.city,
      addressRegion: site.region,
      ...(site.postalCode ? { postalCode: site.postalCode } : {}),
      ...(site.addressLine ? { streetAddress: site.addressLine } : {}),
    },
    areaServed: site.serviceArea.primary.map((name) => ({
      "@type": "City",
      name,
      containedInPlace: { "@type": "State", name: "Oregon" },
    })),
    ...(site.phone ? { telephone: site.phone } : {}),
    ...(site.email ? { email: site.email } : {}),
  };

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-forest">
        <img
          src="/images/hero-craftsman.jpg"
          alt=""
          className="absolute inset-0 -z-10 h-full w-full object-cover object-[70%_center]"
          fetchPriority="high"
        />
        <div
          className="absolute inset-0 -z-10 bg-gradient-to-r from-forest/95 via-forest/80 to-forest/20 max-lg:bg-gradient-to-t max-lg:from-forest/95 max-lg:via-forest/80 max-lg:to-forest/45"
          aria-hidden
        />
        <div className="mx-auto max-w-6xl px-4 pt-20 pb-16 sm:px-6 sm:pt-28 sm:pb-20 lg:min-h-[78vh] lg:pt-32">
          <div className="max-w-2xl text-canvas">
            <p className="inline-flex items-center gap-2 rounded-full bg-canvas/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-cream ring-1 ring-canvas/20">
              <MapPin className="size-3.5" aria-hidden />
              Albany · Lebanon · Corvallis
            </p>
            <h1 className="mt-5 text-4xl text-canvas sm:text-5xl lg:text-6xl">
              Paint that looks right on an Oregon house.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-cream/90">{site.description}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button asChild size="lg">
                <Link to="/contact">Request a free estimate</Link>
              </Button>
              {hasPhone() ? (
                <Button asChild size="lg" variant="light">
                  <a href={telHref()}>
                    <Phone className="size-4" aria-hidden />
                    Call {site.phoneLabel || site.phone}
                  </a>
                </Button>
              ) : null}
              <Button asChild size="lg" variant="light">
                <Link to="/paint-and-finishes">
                  <Calculator className="size-4" aria-hidden />
                  Price out your project
                </Link>
              </Button>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-cream/85">
              {["Free, in-person estimates", "Prep done first", "Written scope before we start"].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-sage-light" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-b border-line bg-canvas">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          {[
            ["Free estimates", "Walk the job before you decide"],
            ["Interior & exterior", "Rooms, siding, trim, and doors"],
            ["Prep first", "Scrape, sand, caulk, then paint"],
            ["Local to the mid-valley", "Albany, Lebanon & Corvallis"],
          ].map(([t, d]) => (
            <p key={t} className="border-l-2 border-clay pl-4 font-semibold">
              {t}
              <span className="mt-1 block text-sm font-normal text-muted">{d}</span>
            </p>
          ))}
        </div>
      </section>

      {/* Services */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <SectionHeading
          kicker="What we paint"
          title="House painting, done in the right order."
          lede="Most of the work is prep. We scrape, sand, caulk, and prime so the new coat stays put through wet winters and dry summers."
        />
        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {services.map((s) => (
            <Link
              key={s.slug}
              to="/services/$slug"
              params={{ slug: s.slug }}
              className="group overflow-hidden rounded-2xl bg-canvas shadow-card ring-1 ring-line transition-shadow hover:shadow-lift"
            >
              <div className="overflow-hidden">
                <img
                  src={s.image}
                  alt={s.imageAlt}
                  loading="lazy"
                  className="h-56 w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-6">
                <h3 className="text-2xl">{s.title}</h3>
                <p className="mt-2 text-muted">{s.summary}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-sage">
                  Learn more <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Estimator teaser */}
      <section className="px-4 sm:px-6">
        <div className="mx-auto grid max-w-6xl items-center gap-8 overflow-hidden rounded-3xl bg-sage-dark p-8 text-canvas shadow-lift sm:p-12 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cream/70">New · Paint &amp; Finishes</p>
            <h2 className="mt-2 text-3xl text-canvas sm:text-4xl">See a ballpark price before anyone visits.</h2>
            <p className="mt-3 max-w-xl text-cream/85">
              Compare paint grades and sheens, enter your room sizes, and get a running estimate for walls,
              ceilings, siding, trim, doors, or cabinets. Then request a firm quote.
            </p>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <Button asChild size="lg" variant="clay">
              <Link to="/paint-and-finishes">
                <Calculator className="size-4" aria-hidden />
                Open the estimator
              </Link>
            </Button>
            <p className="text-sm text-cream/70">Takes about two minutes. No sign-up.</p>
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading
            kicker="How it works"
            title="Five steps. No mystery."
            lede="The point is to take the guesswork out of having painters in the house."
          />
          <ol className="mt-10 grid gap-4 md:grid-cols-5">
            {processSteps.map((step) => (
              <li key={step.n} className="relative rounded-2xl bg-canvas p-5 shadow-card ring-1 ring-line">
                <p className="font-display text-3xl text-clay">{step.n}</p>
                <h3 className="mt-2 text-lg">{step.title}</h3>
                <p className="mt-2 text-sm text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Work */}
      <section className="bg-cream/50 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading
            kicker="Our work"
            title="How a finished house should look."
            lede="These are sample photographs until real job photos are added. The layout is ready for them."
          />
          <div className="mt-10">
            <Gallery items={gallery} />
          </div>
          <div className="mt-8">
            <Button asChild variant="ghost">
              <Link to="/work">See the full gallery</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* About */}
      <section className="py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <SectionHeading
            kicker="About"
            title="A local painter for mid-valley houses."
            lede="Al's Painting is a residential painting company based in Albany, Oregon, serving Albany, Lebanon, and Corvallis. We take on interior and exterior house painting for homeowners who want careful prep, honest scheduling, and a finish that still looks good next year."
          />
          <ul className="grid gap-4">
            {[
              ["We show up as quoted", "Clear scope, written estimate, and a start date you can plan around."],
              ["Prep is not optional", "Oregon weather finds weak spots. We wash, scrape, sand, and prime."],
              ["Respect for the house", "Drop cloths, clean edges, and a walkthrough at the end."],
            ].map(([t, d]) => (
              <li key={t} className="rounded-2xl bg-canvas p-5 shadow-card ring-1 ring-line">
                <h3 className="text-xl">{t}</h3>
                <p className="mt-1 text-muted">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Service area */}
      <section id="service-area" className="border-t border-line bg-canvas py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading
            kicker="Service area"
            title="Painting homes in Albany, Lebanon, and Corvallis."
            lede={site.serviceArea.nearbyNote}
          />
          <ul className="mt-10 grid gap-4 sm:grid-cols-3">
            {site.serviceArea.towns.map((town) => (
              <li key={town.name} className="rounded-2xl bg-paper p-6 ring-1 ring-line">
                <MapPin className="size-5 text-clay" aria-hidden />
                <h3 className="mt-3 text-2xl">{town.name}, OR</h3>
                <p className="mt-1 text-muted">{town.note}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Estimate request */}
      <section id="estimate" className="border-t border-line py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <SectionHeading
              kicker="Estimate"
              title="Tell us about the house."
              lede="A few details now means a better visit later."
            />
            <p className="mt-6 text-muted">
              No invented reviews or awards here. The work should speak — and the estimate should be honest.
            </p>
            <p className="mt-4 text-muted">
              Want a number first?{" "}
              <Link to="/paint-and-finishes" className="font-semibold text-sage underline-offset-4 hover:underline">
                Try the Paint &amp; Finishes estimator
              </Link>
              .
            </p>
          </div>
          <div className="rounded-2xl bg-canvas p-6 shadow-card ring-1 ring-line">
            <EstimateForm />
          </div>
        </div>
      </section>
    </main>
  );
}
