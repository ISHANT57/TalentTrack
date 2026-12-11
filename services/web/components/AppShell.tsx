"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, LogoMark, type IconName } from "./Icon";
import { useMe } from "./Session";
import { ThemeToggle } from "./ThemeToggle";
import { Avatar, Button, Kbd } from "./ui";
import { useWorkspace } from "./Workspace";

const NAV: { href: string; label: string; icon: IconName; tone: string; match: (path: string) => boolean }[] = [
  { href: "/", label: "Pipeline", icon: "home", tone: "sky", match: (path) => path === "/" },
  { href: "/jobs", label: "Jobs", icon: "briefcase", tone: "yellow", match: (path) => path.startsWith("/jobs") },
  { href: "/candidates", label: "Candidates", icon: "users", tone: "mint", match: (path) => path.startsWith("/candidates") },
  { href: "/assistant", label: "Assistant", icon: "sparkle", tone: "lilac", match: (path) => path.startsWith("/assistant") },
];

export function AppShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const pathname = usePathname();
  const workspace = useWorkspace();
  const [menu, setMenu] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [modKey, setModKey] = useState("Ctrl");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setModKey(/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl");
  }, []);

  // Close the New menu on an outside click or Escape.
  useEffect(() => {
    if (!menu) {
      return;
    }
    function onDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenu(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenu(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  async function signOut() {
    setSigningOut(true);
    await workspace.signOut();
  }

  return (
    <div className="app">
      <aside className="sidebar" aria-label="Main">
        <Link href="/" className="brand">
          <LogoMark size={36} />
          TalentTrack
        </Link>

        <nav className="nav" aria-label="Primary">
          <p className="nav-label">Workspace</p>
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              data-tone={item.tone}
              aria-current={item.match(pathname) ? "page" : undefined}
            >
              <span className="ico">
                <Icon name={item.icon} size={17} />
              </span>
              {item.label}
            </Link>
          ))}
        </nav>

        <nav className="nav" aria-label="Public">
          <p className="nav-label">Public</p>
          <a href="/careers" target="_blank" rel="noreferrer">
            <span className="ico">
              <Icon name="globe" size={17} />
            </span>
            Careers page
            <span style={{ marginLeft: "auto", color: "var(--ink-3)" }}>
              <Icon name="arrowUpRight" size={16} />
            </span>
          </a>
        </nav>

        <div className="sidebar-foot">
          <button className="btn ghost sm" style={{ justifyContent: "flex-start" }} onClick={workspace.showShortcuts}>
            <Icon name="keyboard" size={16} />
            Shortcuts
            <span style={{ marginLeft: "auto" }}>
              <Kbd>?</Kbd>
            </span>
          </button>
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
            <ThemeToggle />
            <button className="btn ghost sm" onClick={signOut} disabled={signingOut} aria-busy={signingOut || undefined}>
              <Icon name="logout" size={16} />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <Link href="/" className="brand topbar-logo" aria-label="TalentTrack home">
            <LogoMark size={32} />
          </Link>
          <button className="searchbtn" onClick={workspace.openPalette} aria-label="Search or jump to anything">
            <Icon name="search" size={18} />
            <span className="grow">Search jobs, candidates or commands</span>
            <span className="row" style={{ gap: 4 }}>
              <Kbd>{modKey}</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>
          <div style={{ flex: 1 }} />
          <div className="menu-wrap" ref={menuRef}>
            <Button icon="plus" onClick={() => setMenu((open) => !open)} aria-haspopup="menu" aria-expanded={menu}>
              <span className="new-label">New</span>
              <Icon name="chevronDown" size={16} />
            </Button>
            {menu ? (
              <div className="menu" role="menu">
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenu(false);
                    workspace.newJob();
                  }}
                >
                  <Icon name="briefcase" size={17} />
                  Post a job
                  <span style={{ marginLeft: "auto" }} className="row">
                    <Kbd>N</Kbd>
                    <Kbd>J</Kbd>
                  </span>
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenu(false);
                    workspace.addCandidate();
                  }}
                >
                  <Icon name="users" size={17} />
                  Add a candidate
                  <span style={{ marginLeft: "auto" }} className="row">
                    <Kbd>N</Kbd>
                    <Kbd>C</Kbd>
                  </span>
                </button>
              </div>
            ) : null}
          </div>
        </header>

        <main id="main">{children}</main>
      </div>

      <nav className="tabbar" aria-label="Primary">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} aria-current={item.match(pathname) ? "page" : undefined}>
            <Icon name={item.icon} size={21} />
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
