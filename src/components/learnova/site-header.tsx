import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Menu, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { canManageCurriculum, isStaffRole, useRoles, useSession } from "@/lib/auth";
import { MobileNav } from "./mobile-nav";

export function BrandMark() {
  return (
    <span className="inline-flex items-center gap-2.5 font-sans text-xl font-bold tracking-tight text-primary">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-lg text-primary-foreground">✳</span>
      learnova
    </span>
  );
}

export function SiteHeader() {
  const { user, ready } = useSession();
  const roles = useRoles(user?.id);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const staff = isStaffRole(roles.data ?? []);
  const curriculum = canManageCurriculum(roles.data ?? []);

  const links = [
    { to: "/catalog", label: "Course catalog" },
    user && { to: "/dashboard", label: "Dashboard" },
    user && { to: "/homework", label: "Homework" },
    user && staff && { to: "/manage", label: "Staff" },
  ].filter(Boolean) as { to: string; label: string }[];

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    setOpen(false);
    navigate({ to: "/auth", replace: true });
  }

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="wrap flex h-16 items-center justify-between gap-4 md:h-20">
          <Link to="/" aria-label="Learnova home" onClick={() => setOpen(false)}><BrandMark /></Link>
          <nav aria-label="Main navigation" className="hidden gap-8 text-xs text-muted-foreground md:flex">
            {links.map((l) => (
              <Link key={l.to} to={l.to} className="transition-colors hover:text-accent" activeProps={{ className: "text-accent" }}>{l.label}</Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {ready && !user && (
              <>
                <Link to="/auth" className="px-3 py-2.5 text-xs font-semibold text-primary sm:px-4">Log in</Link>
                <Link to="/auth" search={{ mode: "register" }} className="hidden rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 sm:inline-flex">
                  Join Learnova
                </Link>
              </>
            )}
            {user && (
              <button onClick={signOut} className="hidden rounded-lg border border-border px-4 py-2.5 text-xs font-semibold text-primary hover:border-primary md:inline-flex">Sign out</button>
            )}
            <button className="grid h-10 w-10 place-items-center rounded-lg text-primary md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open && (
          <div className="animate-fade-in border-t border-border bg-card md:hidden">
            <nav aria-label="Mobile menu" className="wrap flex flex-col py-3">
              {links.map((l) => (
                <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className="rounded-lg px-2 py-3 text-sm font-medium text-foreground hover:bg-secondary">{l.label}</Link>
              ))}
              {user && curriculum && (
                <Link to="/manage/lessons" onClick={() => setOpen(false)} className="rounded-lg px-2 py-3 text-sm font-medium text-foreground hover:bg-secondary">Lessons &amp; resources</Link>
              )}
              {user && <button onClick={signOut} className="rounded-lg px-2 py-3 text-left text-sm font-medium text-destructive">Sign out</button>}
              {ready && !user && (
                <Link to="/auth" search={{ mode: "register" }} onClick={() => setOpen(false)} className="mt-2 rounded-lg bg-primary px-4 py-3 text-center text-xs font-semibold text-primary-foreground">Join Learnova</Link>
              )}
            </nav>
          </div>
        )}
      </header>
      <MobileNav />
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border pb-20 md:pb-0">
      <div className="wrap flex flex-wrap items-center justify-between gap-4 py-10 text-xs text-muted-foreground">
        <BrandMark />
        <span>Learning, with intention.</span>
        <Link to="/verify" className="hover:text-accent">Verify a certificate</Link>
        <span>© 2026 Learnova</span>
      </div>
    </footer>
  );
}

export function Crumbs({ items }: { items: { label: string; to?: string; params?: Record<string, string> }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="eyebrow flex flex-wrap gap-2 py-6">
      {items.map((i, idx) => (
        <span key={idx} className="flex gap-2">
          {i.to ? (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            <Link to={i.to as any} params={i.params as any} className="hover:text-accent">{i.label}</Link>
          ) : (
            <span className="text-primary">{i.label}</span>
          )}
          {idx < items.length - 1 && <span>/</span>}
        </span>
      ))}
    </nav>
  );
}
