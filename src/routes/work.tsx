import { createFileRoute } from "@tanstack/react-router";
import { BeforeAfter } from "@/components/before-after";
import { Gallery } from "@/components/gallery";
import { SectionHeading } from "@/components/section-heading";
import { beforeAfter, gallery, site } from "@/lib/site";

export const Route = createFileRoute("/work")({
  component: WorkPage,
  head: () => ({
    meta: [
      { title: `Our Work | ${site.name}` },
      {
        name: "description",
        content: "Sample photography and a gallery ready for real interior and exterior painting jobs in Albany, Lebanon, and Corvallis, Oregon.",
      },
    ],
  }),
});

function WorkPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <SectionHeading
        kicker="Our work"
        title="A gallery built for real job photos."
        lede="Until Al's Painting adds completed projects, these are style samples — not claimed jobs. Click any photo to open it."
      />
      <div className="mt-10">
        <Gallery items={gallery} />
      </div>
      {beforeAfter.length ? (
        <section className="mt-20">
          <SectionHeading kicker="Before & after" title="Same house, fresh paint." lede="Drag the handle to compare." />
          <ul className="mt-8 grid gap-6 md:grid-cols-2">
            {beforeAfter.map((pair) => (
              <li key={pair.after}>
                <BeforeAfter pair={pair} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
