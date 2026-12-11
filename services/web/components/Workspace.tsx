"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { toggleTheme } from "@/lib/theme";
import { CommandPalette, type PaletteAction } from "./CommandPalette";
import { AddCandidateModal, NewJobModal } from "./Modals";
import { Kbd, Modal } from "./ui";

interface WorkspaceApi {
  openPalette: () => void;
  newJob: () => void;
  addCandidate: () => void;
  showShortcuts: () => void;
  signOut: () => Promise<void>;
  /** Goes up whenever something was created, so lists know to reload. */
  version: number;
}

const WorkspaceContext = createContext<WorkspaceApi | null>(null);

export function useWorkspace(): WorkspaceApi {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used inside Workspace");
  }
  return context;
}

type Overlay = null | "palette" | "job" | "candidate" | "shortcuts";

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) {
    return false;
  }
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

export function Workspace({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [version, setVersion] = useState(0);
  const sequence = useRef<{ key: string; at: number } | null>(null);

  const signOut = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }, [router]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOverlay((current) => (current === "palette" ? null : "palette"));
        return;
      }
      if (mod || event.altKey || isTyping(event.target) || overlay !== null) {
        return;
      }
      const now = Date.now();
      const previous = sequence.current && now - sequence.current.at < 1200 ? sequence.current.key : null;
      sequence.current = null;

      if (event.key === "/") {
        event.preventDefault();
        setOverlay("palette");
      } else if (event.key === "?") {
        event.preventDefault();
        setOverlay("shortcuts");
      } else if (previous === "g") {
        const target = { h: "/", j: "/jobs", c: "/candidates" }[event.key.toLowerCase()];
        if (target) {
          // Cancel the key so the letter is not typed into a field the next screen focuses.
          event.preventDefault();
          router.push(target);
        }
      } else if (previous === "n") {
        const letter = event.key.toLowerCase();
        if (letter === "j" || letter === "c") {
          event.preventDefault();
          setOverlay(letter === "j" ? "job" : "candidate");
        }
      } else if (event.key === "g" || event.key === "n") {
        sequence.current = { key: event.key, at: now };
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [overlay, router]);

  const close = useCallback(() => setOverlay(null), []);

  const value = useMemo<WorkspaceApi>(
    () => ({
      openPalette: () => setOverlay("palette"),
      newJob: () => setOverlay("job"),
      addCandidate: () => setOverlay("candidate"),
      showShortcuts: () => setOverlay("shortcuts"),
      signOut,
      version,
    }),
    [signOut, version],
  );

  const actions: PaletteAction[] = [
    { id: "go-home", label: "Go to Pipeline", hint: "G then H", icon: "home", run: () => router.push("/") },
    { id: "go-jobs", label: "Go to Jobs", hint: "G then J", icon: "briefcase", run: () => router.push("/jobs") },
    { id: "go-cands", label: "Go to Candidates", hint: "G then C", icon: "users", run: () => router.push("/candidates") },
    { id: "new-job", label: "Post a new job", hint: "N then J", icon: "plus", run: () => setOverlay("job") },
    { id: "new-cand", label: "Add a candidate", hint: "N then C", icon: "plus", run: () => setOverlay("candidate") },
    { id: "careers", label: "Open the careers page", icon: "globe", run: () => window.open("/careers", "_blank") },
    { id: "theme", label: "Switch light or dark theme", icon: "moon", run: () => toggleTheme() },
    { id: "keys", label: "Show keyboard shortcuts", hint: "?", icon: "keyboard", run: () => setOverlay("shortcuts") },
    { id: "out", label: "Sign out", icon: "logout", run: () => void signOut() },
  ];

  return (
    <WorkspaceContext.Provider value={value}>
      {children}

      {overlay === "palette" ? <CommandPalette actions={actions} onClose={close} onNavigate={(path) => router.push(path)} /> : null}

      {overlay === "job" ? (
        <NewJobModal
          onClose={close}
          onCreated={(job) => {
            setVersion((current) => current + 1);
            close();
            router.push(`/jobs?j=${job.id}`);
          }}
        />
      ) : null}

      {overlay === "candidate" ? (
        <AddCandidateModal
          onClose={close}
          onCreated={(candidate) => {
            setVersion((current) => current + 1);
            close();
            router.push(`/candidates?c=${candidate.id}`);
          }}
        />
      ) : null}

      {overlay === "shortcuts" ? <ShortcutsHelp onClose={close} /> : null}
    </WorkspaceContext.Provider>
  );
}

const SHORTCUTS: { label: string; keys: string[][] }[] = [
  { label: "Search or jump anywhere", keys: [["Ctrl", "K"], ["/"]] },
  { label: "Go to Pipeline, Jobs, Candidates", keys: [["G", "H"], ["G", "J"], ["G", "C"]] },
  { label: "Post a job, add a candidate", keys: [["N", "J"], ["N", "C"]] },
  { label: "Move the open application to the previous or next stage", keys: [["["], ["]"]] },
  { label: "Close a panel or dialog", keys: [["Esc"]] },
  { label: "Show this list", keys: [["?"]] },
];

function ShortcutsHelp({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Keyboard shortcuts" onClose={onClose}>
      <div className="shortcut-grid">
        {SHORTCUTS.map((row) => (
          <div key={row.label} style={{ display: "contents" }}>
            <span>{row.label}</span>
            <span className="keys">
              {row.keys.map((combo, index) => (
                <span key={index} className="row" style={{ gap: 4 }}>
                  {index > 0 ? <span className="subtle small">or</span> : null}
                  {combo.map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>
      <p className="small subtle" style={{ marginTop: 18 }}>
        Letter shortcuts are off while you are typing in a field. On a Mac, use ⌘ instead of Ctrl.
      </p>
    </Modal>
  );
}
