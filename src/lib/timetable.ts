import { supabase } from "@/integrations/supabase/client";

/**
 * Course timetables are stored in the existing document store
 * (`learning_resources`) as one row per course with
 * `resource_type = "timetable"`. The weekly sessions live as JSON in
 * `description`; the optional official PDF lives in `storage_key`, which is
 * what the lesson-files storage policies use to grant enrolled students read
 * access. The row is attached to the course's first published lesson so the
 * existing read policies (published lesson + enrolment) keep working.
 */
export const TIMETABLE_TYPE = "timetable";
export const TIMETABLE_TITLE = "Weekly timetable";

export const TIMETABLE_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export type TimetableSlot = {
  /** 0 = Monday … 6 = Sunday */
  day: number;
  /** "HH:MM" */
  start: string;
  /** "HH:MM" */
  end: string;
  room?: string | undefined;
  link?: string | undefined;
  note?: string | undefined;
};

export type TimetableRow = {
  id: string;
  lesson_id: string;
  title: string;
  description: string | null;
  storage_key: string | null;
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function sortSlots(slots: TimetableSlot[]) {
  return [...slots].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
}

export function parseTimetable(description: string | null | undefined): TimetableSlot[] {
  if (!description) return [];
  let value: unknown;
  try {
    value = JSON.parse(description);
  } catch {
    return [];
  }
  const raw = (value as { slots?: unknown })?.slots;
  if (!Array.isArray(raw)) return [];
  const slots = raw.flatMap((slot): TimetableSlot[] => {
    if (!slot || typeof slot !== "object") return [];
    const s = slot as Record<string, unknown>;
    const day = Number(s["day"]);
    const start = typeof s["start"] === "string" ? s["start"] : "";
    const end = typeof s["end"] === "string" ? s["end"] : "";
    const room = typeof s["room"] === "string" ? s["room"].trim() : "";
    const link = typeof s["link"] === "string" ? s["link"] : "";
    const note = typeof s["note"] === "string" ? s["note"].trim() : "";
    if (!Number.isInteger(day) || day < 0 || day > 6 || !TIME.test(start) || !TIME.test(end))
      return [];
    return [
      {
        day,
        start,
        end,
        room: room || undefined,
        link: /^https?:\/\//i.test(link) ? link : undefined,
        note: note || undefined,
      },
    ];
  });
  return sortSlots(slots);
}

export function serializeTimetable(slots: TimetableSlot[]) {
  return JSON.stringify({
    slots: sortSlots(slots).map((s) => ({
      day: s.day,
      start: s.start,
      end: s.end,
      ...(s.room ? { room: s.room } : {}),
      ...(s.link ? { link: s.link } : {}),
      ...(s.note ? { note: s.note } : {}),
    })),
  });
}

export function slotProblem(slots: TimetableSlot[]): string | null {
  for (const slot of slots) {
    if (!TIME.test(slot.start) || !TIME.test(slot.end))
      return "Every session needs a start and end time.";
    if (slot.end <= slot.start) return "A session has to end after it starts.";
  }
  return null;
}

export const MAX_TIMETABLE_BYTES = 50 * 1024 * 1024;
/** The private lesson-files bucket only accepts these types. */
export const TIMETABLE_FILE_TYPES = ["application/pdf"];

export function validateTimetableFile(file: Pick<File, "size" | "type">) {
  if (file.size === 0) throw new Error("Choose a non-empty file.");
  if (file.size > MAX_TIMETABLE_BYTES)
    throw new Error("The timetable file must be 50 MB or smaller.");
  if (!TIMETABLE_FILE_TYPES.includes(file.type))
    throw new Error("Upload the official timetable as a PDF.");
}

export async function uploadTimetableFile(courseId: string, file: File) {
  validateTimetableFile(file);
  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `timetables/${courseId}/${crypto.randomUUID()}_${cleanName}`;
  const { error } = await supabase.storage
    .from("lesson-files")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("The timetable file could not be uploaded. Please try again.");
  return path;
}

export async function fetchTimetableRows(lessonIds: string[]): Promise<TimetableRow[]> {
  if (lessonIds.length === 0) return [];
  const { data, error } = await supabase
    .from("learning_resources")
    .select("id, lesson_id, title, description, storage_key")
    .eq("resource_type", TIMETABLE_TYPE)
    .in("lesson_id", lessonIds);
  if (error) throw error;
  return data ?? [];
}

export type CourseTimetable = {
  /** First published lesson — where the timetable row is anchored. */
  lessonId: string | null;
  lessonCount: number;
  row: TimetableRow | null;
};

export async function loadCourseTimetable(courseId: string): Promise<CourseTimetable> {
  const { data, error } = await supabase
    .from("units")
    .select("id, position, topics(id, position, lessons(id, position, status))")
    .eq("course_id", courseId)
    .order("position");
  if (error) throw error;
  const lessons = (data ?? [])
    .flatMap((unit) => unit.topics)
    .sort((a, b) => a.position - b.position)
    .flatMap((topic) => [...topic.lessons].sort((a, b) => a.position - b.position));
  const rows = await fetchTimetableRows(lessons.map((lesson) => lesson.id));
  return {
    lessonId: lessons.find((lesson) => lesson.status === "published")?.id ?? null,
    lessonCount: lessons.length,
    row: rows[0] ?? null,
  };
}

export const isTimetableResource = (resourceType: string) => resourceType === TIMETABLE_TYPE;
