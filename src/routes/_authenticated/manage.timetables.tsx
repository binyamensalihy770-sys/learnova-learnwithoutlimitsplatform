import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { StaffGate } from "@/components/learnova/staff-gate";
import { TimetableEditor } from "@/components/learnova/timetable-editor";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/manage/timetables")({
  head: () => ({
    meta: [
      { title: "Timetable uploader — Learnova" },
      {
        name: "description",
        content: "Publish weekly sessions and an official timetable for every course.",
      },
      { property: "og:title", content: "Timetable uploader — Learnova" },
      {
        property: "og:description",
        content: "Publish weekly sessions and an official timetable for every course.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TimetableAdminPage,
});

function TimetableAdminPage() {
  const { userId } = Route.useRouteContext();
  return (
    <StaffGate userId={userId} need="curriculum">
      <TimetableAdmin />
    </StaffGate>
  );
}

function TimetableAdmin() {
  const [courseId, setCourseId] = useState("");
  const courses = useQuery({
    queryKey: ["mgr-timetable-courses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("id, code, title")
        .order("title");
      if (error) throw error;
      return data;
    },
  });
  const selected = courseId || courses.data?.[0]?.id || "";

  return (
    <div className="wrap py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">Staff · timetable</div>
          <h1 className="mt-3 text-6xl">
            Timetable <em className="text-accent">uploader.</em>
          </h1>
        </div>
        <Button asChild variant="outline">
          <Link to="/manage">Teaching desk</Link>
        </Button>
      </div>
      <p className="mt-3 max-w-xl text-sm text-muted-foreground">
        Add the weekly sessions for a course and, if you like, upload the official PDF. Students see
        both on their timetable page.
      </p>

      <label className="mt-8 block max-w-md text-xs font-semibold text-primary">
        Course
        <select
          value={selected}
          onChange={(event) => setCourseId(event.target.value)}
          className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
        >
          {courses.data?.map((course) => (
            <option key={course.id} value={course.id}>
              {course.code} · {course.title}
            </option>
          ))}
        </select>
      </label>

      <div className="mt-10">
        {courses.isLoading && <p className="text-sm text-muted-foreground">Loading courses…</p>}
        {courses.isError && (
          <p role="alert" className="text-sm text-destructive">
            Courses could not be loaded. Please try again later.
          </p>
        )}
        {!courses.isLoading && !courses.isError && !selected && (
          <p className="text-sm text-muted-foreground">No courses available yet.</p>
        )}
        {selected && <TimetableEditor key={selected} courseId={selected} />}
      </div>
    </div>
  );
}
