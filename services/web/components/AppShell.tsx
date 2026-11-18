"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { Icon, LogoMark, type IconName } from "./Icon";
import { useMe } from "./Session";
import { ThemeToggle } from "./ThemeToggle";
import { Avatar } from "./ui";

const NAV: { href: string; label: string; icon: IconName; match: (path: string) => boolean }[] = [
  { href: "/", label: "Dashboard", icon: "home", match: (path) => path === "/" },
  {
    href: "/jobs",
    label: "Jobs",
    icon: "briefcase",
    match: (path) => path.startsWith("/jobs") || path.startsWith("/applications"),
  },
  { href: "/candidates", label: "Candidates", icon: "users", match: (path) => path.startsWith("/candidates") },
];

export function AppShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  async function signOut() {
    setSigningOut(true);
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <button className="btn ghost icon" onClick={() => setOpen(true)} aria-label="Open menu">
          <Icon name="menu" size={20} />
        </button>
        <Link href="/" className="brand" style={{ fontSize: 19 }}>
          <LogoMark size={28} />
          TalentTrack
        </Link>
      </header>

      {open ? <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" /> : null}

      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Main">
        <Link href="/" className="brand">
          <LogoMark />
          TalentTrack
        </Link>

        <nav className="nav" aria-label="Primary">
          <p className="nav-label">Workspace</p>
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} aria-current={item.match(pathname) ? "page" : undefined}>
              <Icon name={item.icon} size={19} />
              {item.label}
            </Link>
          ))}
        </nav>

        <nav className="nav" aria-label="Public">
          <p className="nav-label">Public</p>
          <a href="/careers" target="_blank" rel="noreferrer">
            <Icon name="globe" size={19} />
            Careers page
            <span style={{ marginLeft: "auto", color: "var(--ink-3)" }}>
              <Icon name="external" size={15} />
            </span>
          </a>
        </nav>

        <div className="sidebar-foot">
          <div className="user-card">
            <Avatar name={me.email} />
            <div className="grow">
              <p className="truncate" style={{ fontWeight: 700, fontSize: 13.5 }} title={me.email}>
                {me.email}
              </p>
              <p className="small subtle truncate">
                {me.company_name} · {me.role}
              </p>
            </div>
          </div>
          <div className="row between">
            <ThemeToggle withLabel />
            <button className="btn ghost sm" onClick={signOut} disabled={signingOut} aria-busy={signingOut || undefined}>
              <Icon name="logout" size={16} />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <main className="main" id="main">
        {children}
      </main>
    </div>
  );
}
