import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";
import { LogoMark } from "@/components/Icon";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="auth">
      <section className="auth-art" aria-label="About TalentTrack">
        <div className="brand">
          <LogoMark size={40} />
          TalentTrack
        </div>

        <div>
          <h1>Track every hire from application to offer.</h1>
          <p className="lead">Jobs, candidates, interviews and notes in one friendly place.</p>
        </div>

        <div className="collage" aria-hidden="true">
          <div className="col block-sky" style={{ left: 0, height: 150 }}>
            Applied
          </div>
          <div className="col block-lilac" style={{ left: 118, height: 190 }}>
            Interview
          </div>
          <div className="col block-mint" style={{ left: 236, height: 230 }}>
            Hired
          </div>
          <div className="card-demo" style={{ left: 6, bottom: 56 }}>
            <span className="avatar av-2">MR</span>
            Maya R.
          </div>
          <div className="card-demo" style={{ left: 124, bottom: 96, transform: "rotate(-3deg)" }}>
            <span className="avatar av-3">AK</span>
            Arjun K.
          </div>
          <div className="card-demo" style={{ left: 244, bottom: 138, transform: "rotate(2deg)" }}>
            <span className="avatar av-5">ZT</span>
            Zoe T.
          </div>
        </div>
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
