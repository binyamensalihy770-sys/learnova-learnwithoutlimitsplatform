import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — Learnova" },
      { name: "description", content: "Set a new password for your Learnova account." },
      { property: "og:title", content: "Choose a new password — Learnova" },
      { property: "og:description", content: "Set a new password for your Learnova account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password updated.");
    navigate({ to: "/dashboard" });
  }
  return (
    <div className="wrap grid min-h-[60vh] place-items-center py-14">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-xl border border-border bg-card p-8">
        <h1 className="text-4xl">Choose a new password</h1>
        <label className="mt-6 block text-xs font-semibold text-primary">New password
          <input name="password" type="password" minLength={8} required autoComplete="new-password" className="mt-1 w-full rounded-xl border border-border bg-card px-4 py-3 text-sm" />
        </label>
        <button disabled={busy} className="mt-4 w-full bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground">Save password</button>
      </form>
    </div>
  );
}
