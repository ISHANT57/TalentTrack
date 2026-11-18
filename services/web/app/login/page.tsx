import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";
import { LogoMark } from "@/components/Icon";

export const metadata: Metadata = { title: "Sign in" };

const TRACK = ["Applied", "Screening", "Interview", "Offer", "Hired"];

export default function LoginPage() {
  return (
    <div className="auth">
      <section className="auth-art" aria-hidden="true">
        <div className="brand">
          <LogoMark size={36} />
          TalentTrack
        </div>
        <div>
          <h1>Every candidate, one clear track.</h1>
          <p>
            See who applied, who is interviewing and who is about to start, without a single spreadsheet.
          </p>
          <div className="track">
            {TRACK.map((label, index) => (
              <div key={label} style={{ display: "contents" }}>
                <div className={`node ${index < 2 ? "done" : index === 2 ? "now" : ""}`}>
                  <i />
                  {label}
                </div>
                {index < TRACK.length - 1 ? <span className="bar" /> : null}
              </div>
            ))}
          </div>
        </div>
        <p style={{ fontSize: 13, margin: 0 }}>Built for recruiting teams who like their days calm.</p>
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
