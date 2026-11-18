"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError } from "@/lib/client-api";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("admin@company.com");
  const [password, setPassword] = useState("password");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      const next = searchParams.get("next") || "/dashboard";
      router.replace(next);
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiRequestError
          ? err.message
          : "Unable to sign in right now.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,#d7ebe4_0%,transparent_42%),radial-gradient(circle_at_80%_20%,#f3e7d5_0%,transparent_36%),linear-gradient(135deg,#f7faf8_0%,#eef3f1_48%,#f6f1ea_100%)]" />
      <div className="absolute -left-24 top-24 h-72 w-72 rounded-full bg-teal-800/10 blur-3xl" />
      <div className="absolute -right-16 bottom-10 h-80 w-80 rounded-full bg-amber-700/10 blur-3xl" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-4 py-10 md:px-8">
        <div className="grid items-center gap-10 md:grid-cols-[1.1fr_0.9fr]">
          <section className="animate-fade-up">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-teal-800">
              Northstar
            </p>
            <h1 className="mt-4 max-w-xl text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl">
              People operations, without the clutter.
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-600 md:text-lg">
              Sign in to a Keka-inspired HR workspace with employee directory,
              leave, attendance, and payroll summaries — powered by sample data
              for demos and walkthroughs.
            </p>
            <dl className="mt-8 grid max-w-lg gap-4 text-sm text-slate-700 sm:grid-cols-3">
              <div>
                <dt className="font-semibold text-slate-900">Directory</dt>
                <dd className="mt-1 text-slate-600">Team roster and roles</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900">Time off</dt>
                <dd className="mt-1 text-slate-600">Balances and requests</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900">Payroll</dt>
                <dd className="mt-1 text-slate-600">Read-only payslips</dd>
              </div>
            </dl>
          </section>

          <section className="animate-fade-up [animation-delay:120ms]">
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-soft backdrop-blur md:p-8">
              <h2 className="text-xl font-semibold text-slate-900">
                Sign in to People Hub
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Demo password for every account:{" "}
                <span className="font-medium text-slate-800">password</span>
              </p>

              <form className="mt-6 space-y-4" onSubmit={onSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="email">Work email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@company.com"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                </div>

                {error ? (
                  <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                    {error}
                  </p>
                ) : null}

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Signing in…" : "Continue"}
                </Button>
              </form>

              <div className="mt-6 border-t border-slate-200 pt-5">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
                  Demo users
                </p>
                <ul className="mt-3 space-y-2 text-sm text-slate-700">
                  <li>
                    <button
                      type="button"
                      className="text-left hover:text-teal-900"
                      onClick={() => setEmail("admin@company.com")}
                    >
                      admin@company.com — HR admin
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      className="text-left hover:text-teal-900"
                      onClick={() => setEmail("rahul@company.com")}
                    >
                      rahul@company.com — manager
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      className="text-left hover:text-teal-900"
                      onClick={() => setEmail("priya@company.com")}
                    >
                      priya@company.com — employee
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-600">
          Loading sign-in…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}