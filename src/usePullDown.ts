import { RefObject, useEffect, useRef } from "react";

/**
 * Downward drag that only starts when the content under the finger is already
 * scrolled to its top. Shared by pull-to-refresh, sheet dismissal and
 * minimizing the player.
 *
 * `onMove` gets the drag distance on every move, and 0 once the finger lifts.
 * It is meant to write styles straight to the DOM, so a drag never re-renders.
 */
export function usePullDown(
  ref: RefObject<HTMLElement | null>,
  { onMove, onRelease, threshold = 80, enabled = true }: {
    onMove: (distance: number) => void;
    onRelease: () => void;
    threshold?: number;
    enabled?: boolean;
  }
) {
  const callbacks = useRef({ onMove, onRelease });
  callbacks.current = { onMove, onRelease };

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let start: { x: number; y: number; scroller: Element | null } | null = null;
    let pulling = false;
    let distance = 0;

    const reset = () => {
      if (pulling) callbacks.current.onMove(0);
      start = null;
      pulling = false;
      distance = 0;
    };
    const onTouchStart = (e: TouchEvent) => {
      reset();
      if (e.touches.length !== 1) return;
      const { clientX: x, clientY: y } = e.touches[0];
      start = { x, y, scroller: (e.target as Element).closest("[data-scroll]") };
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!start) return;
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;
      if (!pulling) {
        if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
        if (dy <= Math.abs(dx) || (start.scroller?.scrollTop ?? 0) > 0) {
          start = null;
          return;
        }
        pulling = true;
      }
      // Claim the gesture, otherwise the browser throttles touchmove events
      // (Android) or rubber-bands the scroller (iOS).
      if (e.cancelable) e.preventDefault();
      distance = Math.max(0, dy);
      callbacks.current.onMove(distance);
    };
    const onTouchEnd = () => {
      const released = pulling && distance >= threshold;
      reset();
      if (released) callbacks.current.onRelease();
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", reset);
    return () => {
      reset();
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", reset);
    };
  }, [ref, threshold, enabled]);
}
