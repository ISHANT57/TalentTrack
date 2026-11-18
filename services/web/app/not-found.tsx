import Link from "next/link";
import { LogoMark } from "@/components/Icon";

export default function NotFound() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="state">
        <LogoMark size={48} />
        <p className="eyebrow" style={{ margin: "10px 0 0" }}>
          Error 404
        </p>
        <h1 style={{ fontSize: 34 }}>That page is off the track</h1>
        <p>The link may be old, or the page may have moved. Head back and pick up from the dashboard.</p>
        <Link href="/" className="btn" style={{ marginTop: 8 }}>
          Back to the dashboard
        </Link>
      </div>
    </main>
  );
}
