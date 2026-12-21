import { ReactNode, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { usePullDown } from "./usePullDown";

export default function BottomSheet({ title, action, onClose, children }: {
  title: string;
  action?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  usePullDown(panelRef, {
    onMove: (d) => {
      const panel = panelRef.current;
      if (!panel) return;
      panel.style.transition = d > 0 ? "none" : "";
      panel.style.transform = d > 0 ? `translateY(${d}px)` : "";
    },
    onRelease: onClose,
  });

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCloseRef.current(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-black/60 animate-fade-in" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative w-full max-w-lg max-h-[85dvh] flex flex-col rounded-t-3xl bg-[#252019] text-[#c4b5a0] outline-none transition-transform duration-200 animate-slide-up"
      >
        <div className="shrink-0 pt-2.5 px-5">
          <div className="mx-auto w-9 h-1 rounded-full bg-[#4a4136]" />
          <div className="flex items-center justify-between min-h-12 mt-1">
            <h2 className="text-lg font-semibold text-[#d4c5b0]">{title}</h2>
            {action}
          </div>
        </div>
        <div data-scroll className="min-h-0 overflow-y-auto overscroll-none px-2 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
