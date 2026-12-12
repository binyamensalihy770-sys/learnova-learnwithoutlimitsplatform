import { useState } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { uploadLearningFile } from "@/lib/learning-files";
import { Button } from "@/components/ui/button";

export function LessonUpload({ lessonId, position, onSaved }: { lessonId: string; position: number; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  return <form className="mt-4 space-y-3 border-t border-border pt-4" onSubmit={async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    const file = values.get("file");
    if (!(file instanceof File) || !file.size) return;
    setBusy(true);
    let path: string | undefined;
    try {
      path = await uploadLearningFile("lesson-files", lessonId, file);
      const { error } = await supabase.from("learning_resources").insert({ lesson_id: lessonId, position, title: String(values.get("title") || file.name), resource_type: file.type === "application/pdf" ? "pdf" : "video", storage_key: path });
      if (error) throw error;
      form.reset(); onSaved(); toast.success("Lesson file uploaded.");
    } catch (error) {
      if (path) await supabase.storage.from("lesson-files").remove([path]);
      toast.error(error instanceof Error ? error.message : "Upload didn't save.");
    } finally { setBusy(false); }
  }}>
    <label className="block text-sm font-semibold text-primary">Video or PDF</label>
    <input name="title" aria-label="Upload title" placeholder="File title" className="w-full border border-border bg-background px-3 py-2 text-sm" disabled={busy} />
    <input name="file" type="file" aria-label="Lesson video or PDF" required accept="application/pdf,video/mp4,video/webm" className="block w-full min-w-0 text-sm" disabled={busy} />
    <p className="text-xs text-muted-foreground">PDF, MP4, WebM · up to 50 MB</p>
    <Button type="submit" disabled={busy}><Upload />{busy ? "Uploading…" : "Upload lesson file"}</Button>
  </form>;
}