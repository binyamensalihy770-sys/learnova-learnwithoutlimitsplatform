import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/auth";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ mode: z.string().optional(), redirect: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Sign in — Learnova" },
      { name: "description", content: "Sign in or create your Learnova student account." },
      { property: "og:title", content: "Sign in — Learnova" },
      { property: "og:description", content: "Sign in or create your Learnova student account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const mode =
    search.mode === "register" ? "register" : search.mode === "forgot" ? "forgot" : "login";
  const navigate = useNavigate();
  const { user, ready } = useSession();
  // Only same-origin paths are honoured, so a crafted link cannot send users elsewhere.
  const target =
    search.redirect && search.redirect.startsWith("/") && !search.redirect.startsWith("//")
      ? search.redirect
      : "/dashboard";

  // A signed-in visitor never needs the form: send them to where they were going.
  useEffect(() => {
    if (ready && user) navigate({ href: target, replace: true });
  }, [ready, user, target, navigate]);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setBusy(true);
    try {
      if (mode === "register") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}${target}`,
            data: {
              given_name: String(f.get("given_name") ?? "").trim(),
              family_name: String(f.get("family_name") ?? "").trim(),
            },
          },
        });
        if (error) throw error;
        setSent(true);
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent(true);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ href: target, replace: true });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const res = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}${target}`,
    });
    if (res.error) toast.error("Google sign-in didn't complete.");
  }

  const title =
    mode === "register"
      ? "Create your account"
      : mode === "forgot"
        ? "Reset your password"
        : "Welcome back";
  const input = "mt-1 w-full rounded-xl px-4 py-3 text-base sm:text-sm";
  return (
    <div className="wrap grid min-h-[78dvh] place-items-center py-10">
      <div className="glass w-full max-w-md animate-rise p-6 sm:p-8">
        <div className="eyebrow">Learnova</div>
        <h1 className="mt-3 text-4xl">{title}</h1>
        {sent ? (
          <p className="mt-6 text-sm text-muted-foreground">
            {mode === "forgot"
              ? "If an account exists for that email, a reset link is on its way."
              : "Check your email to confirm your address, then sign in."}
          </p>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            {mode === "register" && (
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-primary">
                  Given name
                  <input name="given_name" required className={input} />
                </label>
                <label className="text-xs font-semibold text-primary">
                  Family name
                  <input name="family_name" required className={input} />
                </label>
              </div>
            )}
            <label className="block text-xs font-semibold text-primary">
              Email
              <input name="email" type="email" required autoComplete="email" className={input} />
            </label>
            {mode !== "forgot" && (
              <label className="block text-xs font-semibold text-primary">
                Password
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  className={input}
                />
              </label>
            )}
            <button
              disabled={busy}
              className="rounded-lg w-full bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {mode === "register"
                ? "Create account"
                : mode === "forgot"
                  ? "Send reset link"
                  : "Log in"}
            </button>
          </form>
        )}
        {mode !== "forgot" && !sent && (
          <button
            onClick={google}
            className="mt-3 w-full rounded-xl border border-border px-4 py-3 text-xs font-semibold text-primary hover:border-primary"
          >
            Continue with Google
          </button>
        )}
        <div className="mt-6 flex flex-wrap justify-between gap-2 text-xs">
          {mode !== "login" && (
            <Link to="/auth" className="text-primary hover:text-accent">
              Log in
            </Link>
          )}
          {mode !== "register" && (
            <Link
              to="/auth"
              search={{ mode: "register" }}
              className="text-primary hover:text-accent"
            >
              Create an account
            </Link>
          )}
          {mode === "login" && (
            <Link to="/auth" search={{ mode: "forgot" }} className="text-primary hover:text-accent">
              Forgot password?
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
