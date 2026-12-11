"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

// One value kept in the URL query string (for example ?c=<candidate id>), so a selection can be shared and
// survives a reload. Setting null removes it. Changing it does not scroll the page.
export function useUrlState(key: string): [string | null, (value: string | null) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const value = params.get(key);

  const set = useCallback(
    (next: string | null) => {
      const copy = new URLSearchParams(params.toString());
      if (next === null) {
        copy.delete(key);
      } else {
        copy.set(key, next);
      }
      const query = copy.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [key, params, pathname, router],
  );

  return [value, set];
}
