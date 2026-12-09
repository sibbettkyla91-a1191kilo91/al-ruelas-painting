import { useSyncExternalStore } from "react";
import { isAttachedPhoto, type AttachedPhoto } from "@/lib/photos";

/**
 * Photos the customer has attached, shared between the estimator and the
 * quote request form, so photos added on the Paint & Finishes page are
 * already attached when they click "Request a firm quote".
 *
 * Kept in memory and mirrored to sessionStorage (cleared when the tab closes)
 * so a page refresh doesn't lose them. Nothing is uploaded until the customer
 * sends the quote request.
 */
const KEY = "als-painting-photos";
const EMPTY: AttachedPhoto[] = [];
let photos: AttachedPhoto[] | null = null;
const listeners = new Set<() => void>();

function load(): AttachedPhoto[] {
  if (photos) return photos;
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(KEY) || "[]");
    photos = Array.isArray(parsed) ? parsed.filter(isAttachedPhoto) : [];
  } catch {
    photos = [];
  }
  return photos;
}

export function getAttachedPhotos(): AttachedPhoto[] {
  return typeof window === "undefined" ? EMPTY : load();
}

export function setAttachedPhotos(next: AttachedPhoto[]) {
  photos = next;
  try {
    if (next.length) sessionStorage.setItem(KEY, JSON.stringify(next));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage full or blocked (private browsing): keep them in memory only.
  }
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAttachedPhotos(): AttachedPhoto[] {
  return useSyncExternalStore(subscribe, getAttachedPhotos, () => EMPTY);
}
