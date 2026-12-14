import { createFileRoute } from "@tanstack/react-router";
import { experienceFor, primaryRoleLabel, useProfile, useRoles } from "@/lib/auth";
import { DashboardSkeleton } from "@/components/learnova/dash-ui";
import { StudentDashboard } from "@/components/learnova/dashboards/student-dashboard";
import { TeacherDashboard } from "@/components/learnova/dashboards/teacher-dashboard";
import { ControlCenter } from "@/components/learnova/dashboards/control-center";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Learnova" },
      {
        name: "description",
        content: "Your personal Learnova space: courses, progress, teaching and platform insights.",
      },
      { property: "og:title", content: "Dashboard — Learnova" },
      {
        property: "og:description",
        content: "Your personal Learnova space: courses, progress, teaching and platform insights.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { userId } = Route.useRouteContext();
  const rolesQ = useRoles(userId);
  const profileQ = useProfile(userId);
  const loading = rolesQ.isLoading || profileQ.isLoading;
  const roles = rolesQ.data ?? [];
  const firstName = profileQ.data?.firstName ?? "";
  const roleLabel = primaryRoleLabel(roles);
  const experience = experienceFor(roles);

  return (
    <div className="wrap pt-6 pb-10 sm:pt-8 lg:pt-10 lg:pb-16">
      {loading ? (
        <DashboardSkeleton />
      ) : experience === "control" ? (
        <ControlCenter firstName={firstName} roleLabel={roleLabel} roles={roles} />
      ) : experience === "teacher" ? (
        <TeacherDashboard
          userId={userId}
          firstName={firstName}
          roleLabel={roleLabel}
          roles={roles}
        />
      ) : (
        <StudentDashboard userId={userId} firstName={firstName} roleLabel={roleLabel} />
      )}
    </div>
  );
}
