"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import { Alert, Button } from "@/components/ui";
import { ThemeToggle } from "@/components/ThemeToggle";

const DEMO = { email: "admin@northwind.test", password: "password123" };

// Only allow a return path inside this app, never a full URL.
function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const emailInvalid = touched && email.trim().length === 0;
  const passwordInvalid = touched && password.length === 0;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (email.trim().length === 0 || password.length === 0) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api("/api/auth/login", { method: "POST", json: { email: email.trim(), password } });
      router.replace(safeNext(params.get("next")));
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 28 }}>
      <div className="row between">
        <span className="eyebrow" style={{ margin: 0 }}>
          Recruiter sign in
        </span>
        <ThemeToggle />
      </div>

      <div>
        <h2>Welcome back</h2>
        <p className="muted">Sign in to pick up where your pipeline left off.</p>
      </div>

      {params.get("next") && !error ? <Alert kind="info">Please sign in to continue.</Alert> : null}
      {error ? <Alert>{error}</Alert> : null}

      <form className="stack" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="email">Work email</label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="username"
            placeholder="you@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={emailInvalid || undefined}
            aria-describedby={emailInvalid ? "email-error" : undefined}
            autoFocus
          />
          {emailInvalid ? (
            <p id="email-error" className="field-error">
              Enter your email address.
            </p>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={passwordInvalid || undefined}
            aria-describedby={passwordInvalid ? "password-error" : undefined}
          />
          {passwordInvalid ? (
            <p id="password-error" className="field-error">
              Enter your password.
            </p>
          ) : null}
        </div>

        <Button type="submit" loading={submitting} disabled={submitting} style={{ height: 44 }}>
          {submitting ? "Signing in" : "Sign in"}
        </Button>
      </form>

      <div className="card pad stack tight" style={{ background: "var(--bg-sunken)", boxShadow: "none" }}>
        <p className="label">Trying it out?</p>
        <p className="small muted">
          Use the demo account for Northwind Talent. Sign in as <strong>{DEMO.email}</strong>.
        </p>
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEmail(DEMO.email);
              setPassword(DEMO.password);
              setError(null);
            }}
          >
            Fill in the demo account
          </Button>
        </div>
      </div>

      <p className="small muted">
        Looking for a job instead? <Link href="/careers">Browse open roles</Link>.
      </p>
    </div>
  );
}
