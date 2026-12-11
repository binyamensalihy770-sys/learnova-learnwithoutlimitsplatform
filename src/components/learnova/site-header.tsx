import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isStaffRole, useRoles, useSession } from "@/lib/auth";

export function BrandMark() {
  return (
    <span className="inline-flex items-center gap-2.5 font-sans text-xl font-bold tracking-tight text-primary">
      <span className="grid h-8 w-8 place-items-center bg-primary text-lg text-primary-foreground">✳</span>
      learnova
    </span>
  );
}

export function SiteHeader() {
  const { user, ready } = useSession();
  const roles = useRoles(user?.id);
  const qc = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="border-b border-border">
      <div className="wrap flex h-20 items-center justify-between gap-4">
        <Link to="/" aria-label="Learnova home"><BrandMark /></Link>
        <nav aria-label="Main navigation" className="hidden gap-8 text-xs text-muted-foreground md:flex">
          <Link to="/catalog" className="hover:text-accent">Course catalog</Link>
          {user && <Link to="/dashboard" className="hover:text-accent">Dashboard</Link>}
          {user && <Link to="/homework" className="hover:text-accent">Homework</Link>}
          {user && isStaffRole(roles.data ?? []) && <Link to="/manage" className="hover:text-accent">Staff</Link>}
        </nav>
        <div className="flex items-center gap-2">
          {ready && !user && (
            <>
              <Link to="/auth" className="px-4 py-3 text-xs font-semibold text-primary">Log in</Link>
              <Link to="/auth" search={{ mode: "register" }} className="rounded-lg bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90">
                Join Learnova ↗
              </Link>
            </>
          )}
          {user && (
            <button onClick={signOut} className="px-4 py-3 text-xs font-semibold text-primary">Sign out</button>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border">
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
