import { createFileRoute } from "@tanstack/react-router";
import { estimateSchema } from "@/lib/estimate";
import { buildForwardRequest, validatePhotoPayload } from "@/lib/photos";
import { site } from "@/lib/site";

export const Route = createFileRoute("/api/estimate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
        }
        const parsed = estimateSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json({ ok: false, error: "Please check the form and try again." }, { status: 400 });
        }
        const photos = validatePhotoPayload((body as { photos?: unknown }).photos);
        if (!photos.ok) {
          return Response.json({ ok: false, error: photos.error }, { status: 400 });
        }

        const endpoint = site.estimateEndpoint;
        if (endpoint) {
          try {
            const { body: forwardBody, headers } = buildForwardRequest(parsed.data, photos.photos);
            const forwarded = await fetch(endpoint, { method: "POST", headers, body: forwardBody });
            if (!forwarded.ok) {
              return Response.json(
                { ok: false, error: "Could not deliver the request. Try again shortly." },
                { status: 502 },
              );
            }
            return Response.json({ ok: true, delivery: "forwarded", photos: photos.photos.length });
          } catch {
            return Response.json(
              { ok: false, error: "Could not reach the estimate inbox." },
              { status: 502 },
            );
          }
        }

        return Response.json({ ok: true, delivery: "local", photos: photos.photos.length });
      },
    },
  },
});
