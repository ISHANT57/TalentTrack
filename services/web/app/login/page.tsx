import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";
import { Icon, LogoMark, type IconName } from "@/components/Icon";

export const metadata: Metadata = { title: "Sign in" };

const FEATURES: { icon: IconName; label: string; tint: string }[] = [
  { icon: "briefcase", label: "Jobs and a stage board for every role", tint: "tint-blue" },
  { icon: "calendar", label: "Interview slots and booking", tint: "tint-green" },
  { icon: "search", label: "Search every candidate and resume", tint: "tint-peach" },
  { icon: "note", label: "Shared notes on every application", tint: "tint-lav" },
];

export default function LoginPage() {
  return (
    <div className="auth">
      <section className="auth-art" aria-label="About TalentTrack">
        <div className="brand">
          <LogoMark size={34} />
          TalentTrack
        </div>
        <div>
          <h1>Applicant tracking for recruiting teams</h1>
          <p className="lead">Post jobs, move candidates through stages, book interviews and keep notes in one place.</p>
          <div className="features">
            {FEATURES.map((feature) => (
              <div key={feature.label} className="feature">
                <span className={`tile-icon card ${feature.tint}`} style={{ boxShadow: "none" }}>
                  <Icon name={feature.icon} size={20} />
                </span>
                {feature.label}
              </div>
            ))}
          </div>
        </div>
        <p className="small subtle" style={{ margin: 0 }}>
          © TalentTrack
        </p>
      </section>

      <main className="auth-form">
        <div className="auth-card">
          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
