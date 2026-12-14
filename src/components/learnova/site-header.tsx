import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { isStaffRole, useRoles, useSession } from "@/lib/auth";

export function BrandMark() {
  return (
    <span className="inline-flex items-center gap-2.5 font-sans text-xl font-bold tracking-tight text-primary">
      <span className="grid h-8 w-8 place-items-center bg-primary text-lg text-primary-foreground">
        ✳
      </span>
      learnova
    </span>
  );
}

const learnerItems = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/timetables", label: "Timetable" },
  { to: "/progress", label: "Performance" },
  { to: "/homework", label: "Homework" },
] as const;

type NavTarget = (typeof learnerItems)[number]["to"] | "/catalog" | "/manage";

function NavLink({
  to,
  children,
  base,
  active,
  inactive,
}: {
  to: NavTarget;
  children: ReactNode;
  base: string;
  active: string;
  inactive: string;
}) {
  return (
    <Link
      to={to}
      className={base}
      inactiveProps={{ className: inactive }}
      activeProps={{ className: active, "aria-current": "page" }}
    >
      {children}
    </Link>
  );
}

const desktopLink = "rounded-lg px-3 py-3 text-xs hover:text-accent";
const mobileLink = "rounded-lg px-3 py-3 text-sm hover:text-accent";

export function SiteHeader() {
  const { user, ready } = useSession();
  const roles = useRoles(user?.id);
  const staff = isStaffRole(roles.data ?? []);
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const qc = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="border-b border-border">
      <div className="wrap flex h-20 items-center justify-between gap-4">
        <Link to="/" aria-label="Learnova home" className="rounded-lg">
          <BrandMark />
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          <NavLink
            to="/catalog"
            base={desktopLink}
            inactive="text-muted-foreground"
            active="font-semibold text-primary"
          >
            Course catalog
          </NavLink>
          {user &&
            learnerItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                base={desktopLink}
                inactive="text-muted-foreground"
                active="font-semibold text-primary"
              >
                {item.label}
              </NavLink>
            ))}
          {user && staff && (
            <NavLink
              to="/manage"
              base={desktopLink}
              inactive="text-muted-foreground"
              active="font-semibold text-primary"
            >
              Staff desk
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {ready && !user && (
            <>
              <Link to="/auth" className="rounded-lg px-4 py-3 text-xs font-semibold text-primary">
                Log in
              </Link>
              <Link
                to="/auth"
                search={{ mode: "register" }}
                className="rounded-lg bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Join Learnova ↗
              </Link>
            </>
          )}
          {user && (
            <button
              onClick={signOut}
              className="hidden rounded-lg px-4 py-3 text-xs font-semibold text-primary md:block"
            >
              Sign out
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid h-11 w-11 place-items-center rounded-lg border border-border text-primary md:hidden"
          >
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div id="site-menu" hidden={!open} className="border-t border-border md:hidden">
        <nav aria-label="Mobile navigation" className="wrap flex flex-col py-2">
          <NavLink
            to="/catalog"
            base={mobileLink}
            inactive="font-semibold text-primary"
            active="font-semibold text-accent"
          >
            Course catalog
          </NavLink>
          {user &&
            learnerItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                base={mobileLink}
                inactive="font-semibold text-primary"
                active="font-semibold text-accent"
              >
                {item.label}
              </NavLink>
            ))}
          {user && staff && (
            <NavLink
              to="/manage"
              base={mobileLink}
              inactive="font-semibold text-primary"
              active="font-semibold text-accent"
            >
              Staff desk
            </NavLink>
          )}
          {user && (
            <button
              onClick={signOut}
              className="rounded-lg px-3 py-3 text-left text-sm font-semibold text-primary hover:text-accent"
            >
              Sign out
            </button>
          )}
          {ready && !user && (
            <Link
              to="/auth"
              className="rounded-lg px-3 py-3 text-sm font-semibold text-primary hover:text-accent"
            >
              Log in or join
            </Link>
          )}
        </nav>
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
        <nav aria-label="Footer">
          <Link to="/verify" className="hover:text-accent">
            Verify a certificate
          </Link>
        </nav>
        <span>© 2026 Learnova</span>
      </div>
    </footer>
  );
}

export function Crumbs({
  items,
}: {
  items: { label: string; to?: string; params?: Record<string, string> }[];
}) {
  return (
    <nav aria-label="Breadcrumb" className="eyebrow flex flex-wrap gap-2 py-6">
      {items.map((i, idx) => (
        <span key={idx} className="flex gap-2">
          {i.to ? (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            <Link to={i.to as any} params={i.params as any} className="hover:text-accent">
              {i.label}
            </Link>
          ) : (
            <span
              aria-current={idx === items.length - 1 ? "page" : undefined}
              className="text-primary"
            >
              {i.label}
            </span>
          )}
          {idx < items.length - 1 && <span aria-hidden="true">/</span>}
        </span>
      ))}
    </nav>
  );
}
