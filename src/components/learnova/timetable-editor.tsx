import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Save, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  TIMETABLE_DAYS,
  TIMETABLE_TITLE,
  TIMETABLE_TYPE,
  loadCourseTimetable,
  parseTimetable,
  serializeTimetable,
  slotProblem,
  uploadTimetableFile,
  type TimetableSlot,
} from "@/lib/timetable";

const field = "mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";
const label = "block text-xs font-semibold text-primary";

const emptySlot = (): TimetableSlot => ({ day: 0, start: "09:00", end: "10:00" });

export function TimetableEditor({ courseId }: { courseId: string }) {
  const qc = useQueryClient();
  const timetable = useQuery({
    queryKey: ["timetable-editor", courseId],
    queryFn: () => loadCourseTimetable(courseId),
  });
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSlots(parseTimetable(timetable.data?.row?.description ?? null));
    setFile(null);
    setRemoveFile(false);
  }, [timetable.data]);

  const update = (index: number, patch: Partial<TimetableSlot>) =>
    setSlots((current) => current.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)));

  async function save() {
    if (!timetable.data) return;
    const problem = slotProblem(slots);
    if (problem) {
      toast.error(problem);
      return;
    }
    setBusy(true);
    let uploaded: string | undefined;
    try {
      const lessonId = timetable.data.row?.lesson_id ?? timetable.data.lessonId;
      if (!lessonId)
        throw new Error("Publish at least one lesson in this course before adding a timetable.");
      if (file) uploaded = await uploadTimetableFile(courseId, file);
      const previous = timetable.data.row?.storage_key ?? null;
      const storageKey = uploaded ?? (removeFile ? null : previous);
      const payload = {
        title: TIMETABLE_TITLE,
        description: serializeTimetable(slots),
        storage_key: storageKey,
      };
      if (timetable.data.row) {
        const { error } = await supabase
          .from("learning_resources")
          .update(payload)
          .eq("id", timetable.data.row.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("learning_resources").insert({
          ...payload,
          lesson_id: lessonId,
          position: 0,
          resource_type: TIMETABLE_TYPE,
        });
        if (error) throw error;
      }
      if (previous && previous !== storageKey) {
        await supabase.storage.from("lesson-files").remove([previous]);
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["timetable-editor", courseId] }),
        qc.invalidateQueries({ queryKey: ["timetables"] }),
        qc.invalidateQueries({ queryKey: ["course-timetable"] }),
      ]);
      toast.success("Timetable saved.");
    } catch (error) {
      if (uploaded) await supabase.storage.from("lesson-files").remove([uploaded]);
      toast.error(error instanceof Error ? error.message : "The timetable didn't save.");
    } finally {
      setBusy(false);
    }
  }

  async function removeTimetable() {
    const row = timetable.data?.row;
    if (!row) return;
    if (!confirm("Remove this course timetable? Students will no longer see it.")) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("learning_resources").delete().eq("id", row.id);
      if (error) throw error;
      if (row.storage_key) await supabase.storage.from("lesson-files").remove([row.storage_key]);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["timetable-editor", courseId] }),
        qc.invalidateQueries({ queryKey: ["timetables"] }),
        qc.invalidateQueries({ queryKey: ["course-timetable"] }),
      ]);
      toast.success("Timetable removed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The timetable couldn't be removed.");
    } finally {
      setBusy(false);
    }
  }

  if (timetable.isLoading)
    return <p className="text-sm text-muted-foreground">Loading this timetable…</p>;
  if (timetable.isError)
    return (
      <p role="alert" className="text-sm text-destructive">
        This timetable could not be loaded. Please try again.
      </p>
    );

  const needsLesson = !timetable.data?.row && !timetable.data?.lessonId;

  return (
    <div className="space-y-6">
      {needsLesson && (
        <p role="status" className="rounded-xl border border-border bg-secondary p-4 text-sm">
          This course has no published lesson yet. Publish one lesson first, then add its timetable.
        </p>
      )}

      <section aria-labelledby="weekly-sessions">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="weekly-sessions" className="text-3xl">
            Weekly sessions
          </h2>
          <Button
            type="button"
            variant="outline"
            onClick={() => setSlots((current) => [...current, emptySlot()])}
          >
            <Plus /> Add session
          </Button>
        </div>
        {slots.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No sessions yet. Add the days and times this course meets.
          </p>
        ) : (
          <ul className="mt-4 space-y-4">
            {slots.map((slot, index) => (
              <li key={index} className="rounded-xl border border-border bg-card p-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <label className={label}>
                    Day
                    <select
                      value={slot.day}
                      onChange={(event) => update(index, { day: Number(event.target.value) })}
                      className={field}
                    >
                      {TIMETABLE_DAYS.map((day, value) => (
                        <option key={day} value={value}>
                          {day}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={label}>
                    Starts
                    <input
                      type="time"
                      value={slot.start}
                      onChange={(event) => update(index, { start: event.target.value })}
                      className={field}
                    />
                  </label>
                  <label className={label}>
                    Ends
                    <input
                      type="time"
                      value={slot.end}
                      onChange={(event) => update(index, { end: event.target.value })}
                      className={field}
                    />
                  </label>
                  <label className={label}>
                    Room
                    <input
                      value={slot.room ?? ""}
                      onChange={(event) => update(index, { room: event.target.value })}
                      placeholder="Room or location"
                      className={field}
                    />
                  </label>
                  <label className={label}>
                    Join link
                    <input
                      type="url"
                      value={slot.link ?? ""}
                      onChange={(event) => update(index, { link: event.target.value })}
                      placeholder="https://"
                      className={field}
                    />
                  </label>
                  <label className={label}>
                    Note
                    <input
                      value={slot.note ?? ""}
                      onChange={(event) => update(index, { note: event.target.value })}
                      placeholder="Optional note"
                      className={field}
                    />
                  </label>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove ${TIMETABLE_DAYS[slot.day]} session`}
                    onClick={() => setSlots((current) => current.filter((_, i) => i !== index))}
                  >
                    <Trash2 /> Remove session
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="official-file"
        className="rounded-xl border border-border bg-card p-4"
      >
        <h2 id="official-file" className="text-2xl">
          Official timetable file
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Optional PDF students can open alongside the weekly grid. Up to 50 MB, stored privately.
        </p>
        {timetable.data?.row?.storage_key && (
          <p className="mt-3 text-sm">
            A PDF is attached.{" "}
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-destructive">
              <input
                type="checkbox"
                checked={removeFile}
                onChange={(event) => setRemoveFile(event.target.checked)}
              />
              Remove it when saving
            </label>
          </p>
        )}
        <label className={`${label} mt-3`}>
          {timetable.data?.row?.storage_key ? "Replace with a new PDF" : "Upload a PDF"}
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            className="mt-1 block w-full min-w-0 text-sm"
          />
        </label>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={save} disabled={busy || needsLesson}>
          {file ? <Upload /> : <Save />}
          {busy ? "Saving…" : "Save timetable"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Students see the weekly grid and the PDF on their timetable page.
        </p>
        {timetable.data?.row && (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive"
            onClick={removeTimetable}
            disabled={busy}
          >
            <Trash2 /> Remove timetable
          </Button>
        )}
      </div>
    </div>
  );
}
