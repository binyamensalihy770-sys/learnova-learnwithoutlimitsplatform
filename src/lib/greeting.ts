export function greetingFor(date: Date = new Date()): string {
  const h = date.getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function dashboardPathForRole(roles: string[]): string {
  if (roles.includes("teacher")) return "/dashboard/teaching";
  if (roles.includes("administrator") || roles.includes("management")) return "/dashboard/control";
  return "/dashboard";
}
