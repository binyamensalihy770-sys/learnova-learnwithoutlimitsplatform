import { Link, useLocation } from "@tanstack/react-router";
import { BookOpen, ClipboardList, Home, LayoutDashboard, Users } from "lucide-react";
import { isStaffRole, useRoles, useSession } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function MobileNav() {
  const { user } = useSession();
  const roles = useRoles(user?.id).data ?? [];
  const staff = isStaffRole(roles);
  const pathname = useLocation({ select: (s) => s.pathname });

  const items = [
    { to: "/", label: "Home", icon: Home },
    { to: "/catalog", label: "Courses", icon: BookOpen },
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    user && { to: "/homework", label: "Homework", icon: ClipboardList },
    user && staff && { to: "/manage", label: "Staff", icon: Users },
  ].filter(Boolean) as { to: string; label: string; icon: typeof Home }[];

  return (
    <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-md md:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <ul className="grid auto-cols-fr grid-flow-col">
        {items.map(({ to, label, icon: Icon }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
          return (
            <li key={to}>
              <Link to={to} aria-current={active ? "page" : undefined}
                className={cn("flex flex-col items-center gap-1 px-1 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-2.5 text-[10px] font-semibold transition-colors",
                  active ? "text-accent" : "text-muted-foreground hover:text-primary")}>
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
                {label}
                <span className={cn("h-0.5 w-6 rounded-full transition-colors", active ? "bg-accent" : "bg-transparent")} aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
