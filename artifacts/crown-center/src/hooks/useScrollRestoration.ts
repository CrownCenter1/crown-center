import { useEffect, useRef } from "react";
import { useLocation } from "wouter";

// ─── Module-level setup (runs once) ──────────────────────────────────────────

if (typeof window !== "undefined") {
  // Tell the browser we control scroll restoration completely
  if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }

  // Intercept pushState so we save the OUTGOING scroll position
  // BEFORE the new history entry is created. This is the only
  // reliable moment — by the time a React cleanup runs, the
  // history entry may have already changed.
  const _origPush = history.pushState.bind(history);
  history.pushState = function (state, title, url) {
    // Stamp current scrollY onto the current (outgoing) entry
    try {
      history.replaceState(
        { ...(history.state ?? {}), __sy: window.scrollY },
        ""
      );
    } catch {
      // replaceState can throw in some edge cases — ignore
    }
    return _origPush(state, title, url);
  };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Call this hook in every page that needs scroll restoration.
 *
 * @param ready  Pass `false` while the page is still loading its content.
 *               The hook will wait until this is `true` AND the page is
 *               tall enough before scrolling.
 */
export function useScrollRestoration(ready = true) {
  const [location] = useLocation();
  const restoredRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  // Cancel any pending restore frame when location changes
  useEffect(() => {
    restoredRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, [location]);

  // Restore scroll once the page is ready and tall enough
  useEffect(() => {
    if (!ready || restoredRef.current) return;

    // The saved position lives in the history entry's state (__sy).
    // On a back/forward navigation the browser has already swapped
    // history.state back to the outgoing entry before React renders,
    // so history.state.__sy is exactly the position the user left at.
    const targetY: number | undefined = (history.state as Record<string, unknown>)?.__sy as number | undefined;

    if (!targetY) {
      // Fresh visit (no saved position) → go to top
      window.scrollTo({ top: 0, behavior: "instant" });
      restoredRef.current = true;
      return;
    }

    let attempts = 0;
    const MAX = 100; // ~1.6 s at 60 fps

    const tryRestore = () => {
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;

      if (maxScroll >= targetY || attempts >= MAX) {
        window.scrollTo({ top: targetY, behavior: "instant" });
        restoredRef.current = true;
        return;
      }

      attempts++;
      rafRef.current = requestAnimationFrame(tryRestore);
    };

    rafRef.current = requestAnimationFrame(tryRestore);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [ready, location]);

  // Keep history.state up-to-date while the user scrolls on this page
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    const save = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          history.replaceState(
            { ...(history.state ?? {}), __sy: window.scrollY },
            ""
          );
        } catch {}
      }, 80);
    };

    window.addEventListener("scroll", save, { passive: true });

    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", save);
    };
  }, [location]);
}
