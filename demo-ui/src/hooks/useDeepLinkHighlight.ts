import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

/**
 * Hook that scrolls to and highlights an element when the URL hash matches its ID.
 * Uses polling to wait for the element to appear in the DOM (handles tab switches, lazy loading, etc.)
 */
export function useDeepLinkHighlight() {
  const location = useLocation();
  const lastHighlightedHash = useRef<string | null>(null);

  useEffect(() => {
    const hash = location.hash.slice(1); // Remove the '#'
    if (!hash) return;

    // Prevent re-highlighting the same hash (e.g., on re-renders)
    if (lastHighlightedHash.current === hash) return;

    let attempts = 0;
    const maxAttempts = 20; // Try for up to 2 seconds (20 * 100ms)

    const tryHighlight = () => {
      const element = document.getElementById(hash);
      if (element) {
        // Found the element - scroll and highlight
        element.scrollIntoView({ behavior: "smooth", block: "center" });
        element.classList.add("deep-link-highlight");
        lastHighlightedHash.current = hash;

        // Remove highlight after animation
        setTimeout(() => {
          element.classList.remove("deep-link-highlight");
        }, 2000);
        return true;
      }
      return false;
    };

    // First attempt immediately
    if (tryHighlight()) return;

    // Poll for the element to appear (handles tab switches, lazy loading)
    const intervalId = setInterval(() => {
      attempts++;
      if (tryHighlight() || attempts >= maxAttempts) {
        clearInterval(intervalId);
      }
    }, 100);

    return () => clearInterval(intervalId);
  }, [location.hash]);

  // Reset the last highlighted hash when navigating to a different path
  useEffect(() => {
    lastHighlightedHash.current = null;
  }, [location.pathname]);
}
