"use client";

import { useEffect, useId, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { avatarTone, initials } from "@/lib/format";
import { STAGE_LABEL } from "@/lib/stages";
import type { Stage } from "@/lib/types";

/* ---------- Buttons ---------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "sm";
  loading?: boolean;
  icon?: IconName;
};

export function Button({ variant = "primary", size = "md", loading, icon, children, className, disabled, ...rest }: ButtonProps) {
  const classes = ["btn", variant === "primary" ? "" : variant, size === "sm" ? "sm" : "", className ?? ""]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      {...rest}
      type={rest.type ?? "button"}
      className={classes}
      disabled={disabled}
      aria-busy={loading ? "true" : undefined}
    >
      {loading ? <span className="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} size={size === "sm" ? 15 : 17} /> : null}
      {children}
    </button>
  );
}

/* ---------- People and status ---------- */

export function Avatar({ name, size }: { name: string; size?: "sm" | "lg" }) {
  return (
    <span className={`avatar ${size ?? ""} ${avatarTone(name)}`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function StageBadge({ stage }: { stage: Stage }) {
  return (
    <span className={`pill stage-${stage}`}>
      <span className="dot" aria-hidden="true" />
      {STAGE_LABEL[stage]}
    </span>
  );
}

export function JobStatus({ status }: { status: "open" | "closed" }) {
  return (
    <span className={`pill ${status}`}>
      <span className="dot" aria-hidden="true" style={{ background: "currentColor" }} />
      {status === "open" ? "Open" : "Closed"}
    </span>
  );
}

/* ---------- Layout bits ---------- */

export function PageHeader({
  eyebrow,
  title,
  sub,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 className="page-title">{title}</h1>
        {sub ? <p className="page-sub">{sub}</p> : null}
      </div>
      {actions ? <div className="row wrap">{actions}</div> : null}
    </header>
  );
}

/* ---------- Feedback ---------- */

export function Skeleton({ width, height = 14, style }: { width?: number | string; height?: number | string; style?: CSSProperties }) {
  return <span className="skeleton" style={{ width: width ?? "100%", height, ...style }} aria-hidden="true" />;
}

export function Spinner({ large }: { large?: boolean }) {
  return <span className={`spinner ${large ? "lg" : ""}`} role="status" aria-label="Loading" />;
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="list-row" style={index > 0 ? { borderTop: "1px solid var(--line)" } : undefined}>
          <Skeleton width={36} height={36} style={{ borderRadius: "50%" }} />
          <div className="grow stack tight">
            <Skeleton width="38%" />
            <Skeleton width="22%" height={11} />
          </div>
          <Skeleton width={70} height={22} style={{ borderRadius: 999 }} />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon = "inbox",
  title,
  children,
  action,
}: {
  icon?: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="state">
      <span className="art">
        <Icon name={icon} size={28} />
      </span>
      <h3>{title}</h3>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}

export function Alert({ kind = "danger", children }: { kind?: "danger" | "ok" | "info" | "warn"; children: ReactNode }) {
  const icon: IconName = kind === "danger" ? "xCircle" : kind === "ok" ? "checkCircle" : kind === "warn" ? "alert" : "info";
  const label = kind === "danger" ? "Error" : kind === "ok" ? "Success" : kind === "warn" ? "Warning" : "Info";
  return (
    <div className={`alert ${kind}`} role={kind === "danger" ? "alert" : "status"}>
      <Icon name={icon} size={19} />
      <p className="msg">
        <strong style={{ color: "inherit" }}>{label}. </strong>
        {children}
      </p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state">
      <span className="art" style={{ background: "var(--danger-soft)", color: "var(--danger)" }}>
        <Icon name="alert" size={28} />
      </span>
      <h3>Something went wrong</h3>
      <p>{message}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/* ---------- Modal ---------- */

export function Modal({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const first = dialog.current?.querySelector<HTMLElement>("input, textarea, select, button:not([data-close])");
    first?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
      if (event.key === "Tab" && dialog.current) {
        const focusable = dialog.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
        );
        if (focusable.length === 0) {
          return;
        }
        const firstEl = focusable[0];
        const lastEl = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === firstEl) {
          event.preventDefault();
          lastEl.focus();
        } else if (!event.shiftKey && document.activeElement === lastEl) {
          event.preventDefault();
          firstEl.focus();
        }
      }
    }
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div ref={dialog} className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button className="btn ghost icon" data-close onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>
        {children}
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

/* ---------- Pagination ---------- */

export function Pager({
  offset,
  limit,
  count,
  onChange,
  noun,
}: {
  offset: number;
  limit: number;
  count: number;
  onChange: (offset: number) => void;
  noun: string;
}) {
  const hasNext = count === limit;
  if (offset === 0 && !hasNext) {
    return null;
  }
  return (
    <div className="pager">
      <span className="tnum">
        {noun} {offset + 1} to {offset + count}
      </span>
      <div className="row">
        <Button variant="secondary" size="sm" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))}>
          Previous
        </Button>
        <Button variant="secondary" size="sm" disabled={!hasNext} onClick={() => onChange(offset + limit)}>
          Next
        </Button>
      </div>
    </div>
  );
}

/* ---------- Keyboard hint ---------- */

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}
