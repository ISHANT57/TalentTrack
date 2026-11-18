"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useQuery } from "@/lib/hooks";
import type { Me } from "@/lib/types";
import { ErrorState, Spinner } from "./ui";

const SessionContext = createContext<Me | null>(null);

// Loads the signed-in user once. Every page under the app shell can rely on `useMe()` being set.
export function SessionProvider({ children }: { children: ReactNode }) {
  const { data, error, reload } = useQuery<Me>("/api/me");

  if (error && error.status !== 401) {
    return <ErrorState message={error.message} onRetry={reload} />;
  }
  if (!data) {
    return (
      <div style={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
        <Spinner large />
      </div>
    );
  }
  return <SessionContext.Provider value={data}>{children}</SessionContext.Provider>;
}

export function useMe(): Me {
  const me = useContext(SessionContext);
  if (!me) {
    throw new Error("useMe must be used inside SessionProvider");
  }
  return me;
}
