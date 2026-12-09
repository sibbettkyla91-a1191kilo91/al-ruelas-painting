import { createFileRoute } from "@tanstack/react-router";
import { site } from "@/lib/site";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
  head: () => ({
    meta: [{ title: `Privacy | ${site.name}` }],
  }),
});

function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl">Privacy</h1>
      <p className="mt-4 text-muted">
        Estimate requests collect your name, contact information, and project notes so {site.name} can follow up.
        We don't sell that information. A copy of what you sent is also kept in your own browser so you can see
        it was submitted.
      </p>
      <p className="mt-4 text-muted">
        Photos you attach are shrunk on your device and kept only in this browser tab until you send a request.
        They are sent with your request so {site.name} can see the job.
      </p>
      <p className="mt-4 text-muted">
        Requests and photos are delivered through our website host, Netlify, and kept in our account there so we
        can reply. They're used only to plan and quote your job.
      </p>
    </main>
  );
}
