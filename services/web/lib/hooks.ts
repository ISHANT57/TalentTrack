"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";

export interface Query<T> {
  data: T | undefined;
  error: ApiError | undefined;
  loading: boolean;
  reload: () => void;
  setData: (updater: (current: T | undefined) => T | undefined) => void;
}

// Loads `path` and reloads when it changes. A null path means "do not load yet".
export function useQuery<T>(path: string | null): Query<T> {
  const [data, setDataState] = useState<T | undefined>(undefined);
  const [error, setError] = useState<ApiError | undefined>(undefined);
  const [loading, setLoading] = useState(path !== null);
  const [tick, setTick] = useState(0);
  const latest = useRef(0);

  useEffect(() => {
    if (path === null) {
      setLoading(false);
      return;
    }
    const id = ++latest.current;
    setLoading(true);
    setError(undefined);
    api<T>(path)
      .then((result) => {
        if (id === latest.current) {
          setDataState(result);
          setLoading(false);
        }
      })
      .catch((caught: unknown) => {
        if (id === latest.current) {
          setError(caught instanceof ApiError ? caught : new ApiError(0, "NETWORK", "Something went wrong."));
          setLoading(false);
        }
      });
  }, [path, tick]);

  const reload = useCallback(() => setTick((value) => value + 1), []);
  const setData = useCallback(
    (updater: (current: T | undefined) => T | undefined) => setDataState((current) => updater(current)),
    [],
  );
  return { data, error, loading, reload, setData };
}

export function useDebounced<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
