import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole =
  "student" | "teacher" | "administrator" | "management" | "academic_staff" | "student_support";

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return { session, user: session?.user ?? null, ready };
}

export function useRoles(userId: string | undefined) {
  return useQuery({
    queryKey: ["roles", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId ?? "");
      if (error) throw error;
      return data.map((r) => r.role as AppRole);
    },
  });
}

export function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const [{ data: profile }, { data: auth }] = await Promise.all([
        supabase
          .from("profiles")
          .select("given_name, family_name, display_name")
          .eq("id", userId ?? "")
          .maybeSingle(),
        supabase.auth.getUser(),
      ]);
      const email = auth.user?.email ?? "";
      const firstName =
        profile?.given_name?.trim() || profile?.display_name?.trim() || email.split("@")[0] || "";
      const fullName =
        [profile?.given_name, profile?.family_name].filter(Boolean).join(" ").trim() || firstName;
      return { firstName, fullName, email };
    },
  });
}

export const isStaffRole = (roles: AppRole[]) => roles.some((r) => r !== "student");
export const canManageCurriculum = (roles: AppRole[]) =>
  roles.includes("academic_staff") || roles.includes("administrator");

/** Which dashboard a user lands on. Administrators and management share one control center. */
export type Experience = "student" | "teacher" | "control";
export function experienceFor(roles: AppRole[]): Experience {
  if (roles.includes("administrator") || roles.includes("management")) return "control";
  if (isStaffRole(roles)) return "teacher";
  return "student";
}

const roleLabels: Record<AppRole, string> = {
  student: "Student",
  teacher: "Teacher",
  administrator: "Administrator",
  management: "Management",
  academic_staff: "Academic staff",
  student_support: "Student support",
};
const rolePriority: AppRole[] = [
  "administrator",
  "management",
  "academic_staff",
  "teacher",
  "student_support",
  "student",
];
export function primaryRoleLabel(roles: AppRole[]) {
  const top = rolePriority.find((r) => roles.includes(r));
  return top ? roleLabels[top] : "Student";
}

export function greetingFor(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return "Good evening";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "L";
