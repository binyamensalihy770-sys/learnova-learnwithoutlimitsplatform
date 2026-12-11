import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/verify")({
  head: () => ({
    meta: [
      { title: "Verify a certificate — Learnova" },
      { name: "description", content: "Check that a Learnova completion certificate is genuine." },
      { property: "og:title", content: "Verify a certificate — Learnova" },
      { property: "og:description", content: "Check that a Learnova completion certificate is genuine." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Verify,
});

type Result = { certificate_code: string; course_title: string; student_name: string; issued_at: string } | null;

function Verify() {
  const [result, setResult] = useState<Result | "none" | undefined>();
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "");
    const { data } = await supabase.rpc("verify_certificate", { _code: code });
    setResult(data?.[0] ?? "none");
  }
  return (
    <div className="wrap max-w-xl py-16">
      <h1 className="text-5xl">Verify a <em className="text-accent">certificate.</em></h1>
      <form onSubmit={onSubmit} className="mt-8 flex gap-2">
        <input name="code" required placeholder="LNV-XXXXXXXXXX" aria-label="Certificate code" className="w-full rounded-xl border border-border bg-card px-4 py-3 font-mono text-sm" />
        <button className="rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground">Check</button>
      </form>
      {result === "none" && <p className="mt-6 text-sm text-destructive">No certificate matches that code.</p>}
      {result && result !== "none" && (
        <div className="mt-6 rounded-xl border border-accent bg-card p-6">
          <div className="eyebrow text-accent">Verified</div>
          <p className="mt-2 font-serif text-3xl text-primary">{result.student_name}</p>
          <p className="text-sm">completed <b>{result.course_title}</b> on {new Date(result.issued_at).toLocaleDateString()}.</p>
        </div>
      )}
    </div>
  );
}
