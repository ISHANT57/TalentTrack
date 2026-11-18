import Link from "next/link";
import { LogoMark } from "@/components/Icon";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function CareersLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="public">
      <header className="public-head">
        <Link href="/careers" className="brand" style={{ padding: 0 }}>
          <LogoMark size={30} />
          TalentTrack <span className="muted" style={{ fontFamily: "var(--font-body)", fontSize: 14, fontWeight: 600 }}>Careers</span>
        </Link>
        <div className="row">
          <ThemeToggle />
          <Link href="/login" className="btn secondary sm">
            Recruiter sign in
          </Link>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
