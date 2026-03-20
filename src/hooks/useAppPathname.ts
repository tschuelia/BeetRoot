import { useCallback, useEffect, useState } from "react";
import { OVERVIEW_PATH } from "@/lib/routing";

export const useAppPathname = () => {
  const [pathname, setPathname] = useState(() =>
    typeof window === "undefined" ? OVERVIEW_PATH : window.location.pathname,
  );

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  return {
    pathname,
    navigate: useCallback((nextPath: string, options?: { replace?: boolean }) => {
      if (typeof window === "undefined") {
        return;
      }

      if (window.location.pathname === nextPath) {
        setPathname(nextPath);
        return;
      }

      if (options?.replace) {
        window.history.replaceState(null, "", nextPath);
      } else {
        window.history.pushState(null, "", nextPath);
      }

      setPathname(nextPath);
    }, []),
  };
};
