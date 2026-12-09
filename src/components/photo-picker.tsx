import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import { useId, useState, type DragEvent } from "react";
import { setAttachedPhotos, getAttachedPhotos, useAttachedPhotos } from "@/lib/photo-store";
import { checkPickedFile, dataUrlBytes, fitsTotal, fitWithin, PHOTO_LIMITS, type AttachedPhoto } from "@/lib/photos";
import { cn } from "@/lib/utils";

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void };

/** Opens a picked file as an image. Tries the fast path first, then a plain <img>. */
async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall through */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("decode");
  }
}

/** Shrinks a photo to a JPEG small enough to send, retrying smaller if needed. */
async function shrink(file: File): Promise<AttachedPhoto> {
  const img = await decode(file);
  try {
    let max: number = PHOTO_LIMITS.maxDimension;
    let quality: number = PHOTO_LIMITS.jpegQuality;
    for (let attempt = 0; attempt < 4; attempt++) {
      const { width, height } = fitWithin(img.width, img.height, max);
      if (!width || !height) throw new Error("decode");
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("decode");
      ctx.fillStyle = "#fff"; // PNGs with transparency get a white background
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img.source, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      const bytes = dataUrlBytes(dataUrl);
      if (bytes > 0 && bytes <= PHOTO_LIMITS.maxPhotoBytes) {
        return { id: crypto.randomUUID(), name: file.name, dataUrl, bytes, width, height };
      }
      max = Math.round(max * 0.75);
      quality = Math.max(0.6, quality - 0.1);
    }
    throw new Error("too-big");
  } finally {
    img.close();
  }
}

/**
 * "Add photos" box with thumbnails. Photos are shared between the estimator
 * and the quote form through lib/photo-store.
 */
export function PhotoPicker({ className, label = "Photos of the area (optional)" }: { className?: string; label?: string }) {
  const photos = useAttachedPhotos();
  const inputId = useId();
  const [busy, setBusy] = useState(0);
  const [problems, setProblems] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const full = photos.length >= PHOTO_LIMITS.maxPhotos;

  async function addFiles(list: FileList | File[]) {
    const files = Array.from(list);
    if (!files.length) return;
    const errors: string[] = [];
    let queued = getAttachedPhotos().length;
    const accepted: File[] = [];
    for (const f of files) {
      const problem = checkPickedFile(f, queued);
      if (problem) {
        if (queued >= PHOTO_LIMITS.maxPhotos) {
          errors.push(`Only ${PHOTO_LIMITS.maxPhotos} photos fit. The rest weren't added.`);
          break;
        }
        errors.push(problem);
      } else {
        accepted.push(f);
        queued++;
      }
    }
    setBusy((b) => b + accepted.length);
    for (const f of accepted) {
      try {
        const photo = await shrink(f);
        const current = getAttachedPhotos();
        if (current.length >= PHOTO_LIMITS.maxPhotos) {
          errors.push(`Only ${PHOTO_LIMITS.maxPhotos} photos fit. "${f.name}" wasn't added.`);
        } else if (!fitsTotal(current, photo.bytes)) {
          errors.push(`"${f.name}" didn't fit. The photos are too large together; remove one to add more.`);
        } else {
          setAttachedPhotos([...current, photo]);
        }
      } catch {
        errors.push(`We couldn't open "${f.name}". Try a JPG or PNG, or take the photo again.`);
      } finally {
        setBusy((b) => b - 1);
      }
    }
    setProblems(errors);
  }

  function remove(id: string) {
    setAttachedPhotos(getAttachedPhotos().filter((p) => p.id !== id));
    setProblems([]);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (!full) void addFiles(e.dataTransfer.files);
  }

  return (
    <div className={className}>
      <p className="text-sm font-semibold" id={`${inputId}-label`}>
        {label}
      </p>
      <p className="mt-0.5 text-sm text-muted">
        Wide shots of each room or wall, plus close-ups of peeling paint, stains, or damage, help Al price it closer.
      </p>

      {photos.length || busy ? (
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6" aria-label="Attached photos">
          {photos.map((p, i) => (
            <li key={p.id} className="group relative aspect-square overflow-hidden rounded-xl bg-cream ring-1 ring-line">
              <img src={p.dataUrl} alt={`Photo ${i + 1}: ${p.name}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => remove(p.id)}
                className="absolute top-1 right-1 inline-flex size-8 items-center justify-center rounded-full bg-ink/70 text-canvas transition-colors hover:bg-clay-dark"
                aria-label={`Remove photo ${i + 1}`}
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
          {Array.from({ length: busy }, (_, i) => (
            <li
              key={`busy-${i}`}
              className="flex aspect-square items-center justify-center rounded-xl bg-cream/70 ring-1 ring-line"
              aria-label="Adding photo"
            >
              <Loader2 className="size-5 animate-spin text-muted" aria-hidden />
            </li>
          ))}
        </ul>
      ) : null}

      {!full ? (
        <label
          htmlFor={inputId}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "mt-3 flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors",
            dragging ? "border-sage bg-sage-light/60" : "border-line bg-paper/60 hover:border-sage/60",
          )}
        >
          <span className="inline-flex items-center gap-2 font-semibold text-sage-dark">
            <Camera className="size-5 sm:hidden" aria-hidden />
            <ImagePlus className="hidden size-5 sm:block" aria-hidden />
            <span className="sm:hidden">Take or choose photos</span>
            <span className="hidden sm:inline">Choose photos or drag them here</span>
          </span>
          <span className="text-xs text-muted">
            {photos.length} of {PHOTO_LIMITS.maxPhotos} photos · JPG, PNG, or iPhone photos
          </span>
        </label>
      ) : (
        <p className="mt-3 text-sm text-muted">That's the limit of {PHOTO_LIMITS.maxPhotos} photos. Remove one to swap it out.</p>
      )}
      <input
        id={inputId}
        type="file"
        accept="image/*,.heic,.heif"
        multiple
        className="sr-only"
        aria-labelledby={`${inputId}-label`}
        disabled={full}
        onChange={(e) => {
          if (e.target.files) void addFiles(e.target.files);
          e.target.value = ""; // allow picking the same file again after removing it
        }}
      />

      {busy ? (
        <p className="mt-2 text-sm text-muted" role="status">
          Preparing {busy} photo{busy === 1 ? "" : "s"}…
        </p>
      ) : null}
      {problems.length ? (
        <ul className="mt-2 space-y-1 text-sm text-clay-dark" role="alert">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
