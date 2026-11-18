"use client";

import { ErrorState } from "@/components/ui";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <ErrorState message="An unexpected problem stopped this page from loading. Nothing you entered was lost on the server." onRetry={reset} />
    </main>
  );
}
