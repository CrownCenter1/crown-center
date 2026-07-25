import { useEffect, useRef } from "react";
    import { useLocation } from "wouter";

    // ─── Module-level setup (runs once) ─────────────────────────────────────────

    if (typeof window !== "undefined") {
    // Tell the browser we control scroll restoration completely
    if ("scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }

    // Intercept pushState so we save the OUTGOING scroll position
    // BEFORE the new history entry is created.
    const _origPush = history.pushState.bind(history);
    history.pushState = function (state, title, url) {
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

    // ─── Hook ────────────────────────────────────────────────────────────────────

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
    const observerRef = useRef<ResizeObserver | null>(null);

    // Cleanup helper
    const cleanup = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }
    };

    // Cancel any pending restore when location changes
    useEffect(() => {
      restoredRef.current = false;
      cleanup();
    }, [location]);

    // Restore scroll once the page is ready and tall enough
    useEffect(() => {
      if (!ready || restoredRef.current) return;

      const targetY: number | undefined =
        (history.state as Record<string, unknown>)?.__sy as number | undefined;

      if (!targetY) {
        // Fresh visit (no saved position) — go to top
        window.scrollTo({ top: 0, behavior: "instant" });
        restoredRef.current = true;
        return;
      }

      // Try to scroll to saved position; returns true when successful
      const tryRestore = (): boolean => {
        const maxScroll =
          document.documentElement.scrollHeight - window.innerHeight;
        if (maxScroll >= targetY) {
          window.scrollTo({ top: targetY, behavior: "instant" });
          restoredRef.current = true;
          cleanup();
          return true;
        }
        return false;
      };

      if (tryRestore()) return;

      // ── Strategy 1: ResizeObserver ───────────────────────────────────────
      // Fires every time the document grows (images load, lazy content, etc.)
      // This is the most reliable mechanism — no polling needed.
      if (typeof ResizeObserver !== "undefined") {
        observerRef.current = new ResizeObserver(() => {
          if (!restoredRef.current) tryRestore();
        });
        // Observe the full document so any content growth triggers a check
        observerRef.current.observe(document.documentElement);
      }

      // ── Strategy 2: rAF polling (fallback + belt-and-suspenders) ────────
      // Polls up to ~5 seconds (300 frames at 60 fps) as a safety net for
      // browsers where ResizeObserver misses intermediate renders.
      let attempts = 0;
      const MAX = 300;

      const poll = () => {
        if (restoredRef.current) return;
        if (tryRestore()) return;
        if (++attempts < MAX) {
          rafRef.current = requestAnimationFrame(poll);
        }
        // If we exhaust retries without success, force-scroll anyway so the
        // user at least lands close to the right position.
        else {
          window.scrollTo({ top: targetY, behavior: "instant" });
          restoredRef.current = true;
          cleanup();
        }
      };

      rafRef.current = requestAnimationFrame(poll);

      return cleanup;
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
    