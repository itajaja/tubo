import { useSyncExternalStore } from "react";

// Phones in landscape are wider than 768px, so width alone would hand them the
// desktop layout. A short, touch-driven viewport counts as mobile too.
const query = window.matchMedia(
  "(max-width: 767px), (max-height: 500px) and (pointer: coarse)"
);

function subscribe(onChange: () => void) {
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribe, () => query.matches);
}
