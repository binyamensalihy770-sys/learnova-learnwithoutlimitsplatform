import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  House,
  LayoutGrid,
  LineChart,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  initialsOf,
  isStaffRole,
  primaryRoleLabel,
  useProfile,
  useRoles,
  useSession,
} from "@/lib/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-foreground">
      <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-primary font-display text-lg font-bold text-primary-foreground shadow-sm">
        L
        <span
          aria-hidden="true"
          className="absolute -right-1 -bottom-1 h-3 w-3 rounded-full border-2 border-background bg-highlight"
        />
      </span>
      {!compact && <span>learnova</span>}
    </span>
  );
}

type NavTarget = "/dashboard" | "/catalog" | "/timetables" | "/progress" | "/homework" | "/manage";
type NavItem = {
  to: NavTarget;
  label: string;
  short: string;
  icon: ComponentType<{ className?: string }>;
};

const items = {
  home: { to: "/dashboard", label: "Dashboard", short: "Home", icon: House },
  catalog: { to: "/catalog", label: "Courses", short: "Courses", icon: BookOpen },
  timetable: { to: "/timetables", label: "Timetable", short: "Schedule", icon: CalendarDays },
  progress: { to: "/progress", label: "Performance", short: "Progress", icon: LineChart },
  homework: { to: "/homework", label: "Homework", short: "Homework", icon: ClipboardList },
  manage: { to: "/manage", label: "Staff desk", short: "Desk", icon: ShieldCheck },
} satisfies Record<string, NavItem>;

function useNavModel() {
  const { user, ready } = useSession();
  const roles = useRoles(user?.id).data ?? [];
  const profile = useProfile(user?.id).data;
  const staff = isStaffRole(roles);
  const desktop: NavItem[] = user
    ? [
        items.home,
        items.catalog,
        items.timetable,
        items.progress,
        items.homework,
        ...(staff ? [items.manage] : []),
      ]
    : [items.catalog];
  const tabs: NavItem[] = staff
    ? [items.home, items.manage, items.timetable, items.progress, items.catalog]
    : [items.home, items.catalog, items.timetable, items.homework, items.progress];
  return { user, ready, roles, profile, staff, desktop, tabs };
}

function useSignOut() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
}

function TopLink({ item }: { item: NavItem }) {
  return (
    <Link
      to={item.to}
      className="rounded-full px-3.5 py-2 text-sm font-medium"
      inactiveProps={{
        className: "text-muted-foreground hover:bg-secondary hover:text-foreground",
      }}
      activeProps={{ className: "bg-secondary text-secondary-foreground", "aria-current": "page" }}
      activeOptions={{ exact: item.to === "/dashboard" }}
    >
      {item.label}
    </Link>
  );
}

function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink font-display text-sm font-semibold text-ink-foreground",
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

function UserMenu({
  name,
  email,
  role,
  staff,
}: {
  name: string;
  email: string;
  role: string;
  staff: boolean;
}) {
  const signOut = useSignOut();
  const itemClass = "cursor-pointer rounded-lg py-2 focus:bg-secondary focus:text-foreground";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex items-center gap-2 rounded-full border border-border bg-card py-1 pr-2 pl-1 text-left hover:border-primary/40"
        aria-label="Account menu"
      >
        <Avatar name={name} className="h-8 w-8" />
        <span className="hidden min-w-0 flex-col leading-tight lg:flex">
          <span className="max-w-32 truncate text-sm font-semibold text-foreground">{name}</span>
          <span className="text-xs text-muted-foreground">{role}</span>
        </span>
        <ChevronDown className="hidden h-4 w-4 text-muted-foreground md:block" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 rounded-2xl p-2">
        <DropdownMenuLabel className="flex items-center gap-3 p-2">
          <Avatar name={name} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-foreground">{name}</span>
            <span className="block truncate text-xs font-normal text-muted-foreground">
              {email}
            </span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className={itemClass}>
          <Link to="/dashboard">
            <House className="h-4 w-4" aria-hidden="true" />
            My dashboard
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={itemClass}>
          <Link to="/homework">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            Homework
          </Link>
        </DropdownMenuItem>
        {staff && (
          <DropdownMenuItem asChild className={itemClass}>
            <Link to="/manage">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Staff desk
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild className={itemClass}>
          <Link to="/verify">
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            Verify a certificate
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={signOut}
          className={cn(itemClass, "text-destructive focus:text-destructive")}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SiteHeader() {
  const { user, ready, roles, profile, staff, desktop } = useNavModel();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const name = profile?.fullName || user?.email?.split("@")[0] || "";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/40 shadow-[inset_0_-1px_0_oklch(1_0_0/0.06)] backdrop-blur-xl backdrop-saturate-150">
      <div className="wrap flex h-16 items-center justify-between gap-4 md:h-[4.5rem]">
        <Link to={user ? "/dashboard" : "/"} aria-label="Learnova home" className="rounded-xl">
          <BrandMark />
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {desktop.map((item) => (
            <TopLink key={item.to} item={item} />
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {ready && !user && (
            <>
              <Link
                to="/auth"
                className="hidden rounded-full px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary sm:block"
              >
                Log in
              </Link>
              <Link
                to="/auth"
                search={{ mode: "register" }}
                className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
              >
                Join Learnova
              </Link>
              <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                aria-controls="site-menu"
                aria-label={open ? "Close menu" : "Open menu"}
                className="grid h-10 w-10 place-items-center rounded-full border border-border text-foreground md:hidden"
              >
                {open ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </>
          )}
          {user && (
            <UserMenu
              name={name}
              email={profile?.email ?? user.email ?? ""}
              role={primaryRoleLabel(roles)}
              staff={staff}
            />
          )}
        </div>
      </div>

      {!user && (
        <div
          id="site-menu"
          hidden={!open}
          className="border-t border-border bg-background/80 backdrop-blur-xl md:hidden"
        >
          <nav aria-label="Mobile navigation" className="wrap flex flex-col gap-1 py-3">
            <Link
              to="/catalog"
              className="rounded-xl px-3 py-3 text-base font-semibold text-foreground hover:bg-secondary"
            >
              Course catalog
            </Link>
            <Link
              to="/verify"
              className="rounded-xl px-3 py-3 text-base font-semibold text-foreground hover:bg-secondary"
            >
              Verify a certificate
            </Link>
            <Link
              to="/auth"
              className="rounded-xl px-3 py-3 text-base font-semibold text-foreground hover:bg-secondary"
            >
              Log in
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}

/** App-style bottom tab bar shown to signed-in users on small screens. */
export function MobileTabBar() {
  const { user, tabs } = useNavModel();
  if (!user) return null;
  return (
    <>
      <div aria-hidden="true" className="pb-tabbar md:hidden" />
      <nav
        aria-label="App navigation"
        className="glass fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md !rounded-[1.75rem] md:hidden"
      >
        <ul className="grid grid-cols-5 gap-1 p-1.5">
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  activeOptions={{ exact: item.to === "/dashboard" }}
                  className="group flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[1.25rem] py-1.5 text-[11px] font-semibold"
                  inactiveProps={{ className: "text-muted-foreground" }}
                  activeProps={{
                    className:
                      "bg-white/15 text-foreground shadow-[inset_1px_1px_0_oklch(1_0_0/0.4),0_6px_16px_-8px_oklch(0.6_0.2_265/0.8)]",
                    "aria-current": "page",
                  }}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {item.short}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

export function SiteFooter() {
  const { user } = useSession();
  return (
    <footer className={cn("mt-24 border-t border-border bg-card", user && "hidden md:block")}>
      <div className="wrap flex flex-col gap-6 py-10 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2">
          <BrandMark />
          <span>Learn without limits.</span>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          <Link to="/catalog" className="hover:text-primary">
            Course catalog
          </Link>
          <Link to="/verify" className="hover:text-primary">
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
            <Link to={i.to as any} params={i.params as any} className="hover:text-primary">
              {i.label}
            </Link>
          ) : (
            <span
              aria-current={idx === items.length - 1 ? "page" : undefined}
              className="text-foreground"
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

export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("wrap py-8 md:py-12", className)}>{children}</div>;
}
