import type { ReactNode } from "react";
import { canManageCurriculum, isStaffRole, useRoles } from "@/lib/auth";

export function StaffGate({ userId, need, children }: { userId: string; need: "staff" | "curriculum"; children: ReactNode }) {
  const roles = useRoles(userId);
  if (roles.isLoading) return <div className="wrap py-14 text-sm text-muted-foreground">Checking access…</div>;
  const r = roles.data ?? [];
  const ok = need === "staff" ? isStaffRole(r) : canManageCurriculum(r);
  if (!ok)
    return (
      <div className="wrap py-14">
        <h1 className="text-4xl">Staff access only</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {need === "curriculum" ? "Editing lessons needs the academic staff or administrator role." : "This area is for Learnova staff."}
        </p>
      </div>
    );
  return <>{children}</>;
}
