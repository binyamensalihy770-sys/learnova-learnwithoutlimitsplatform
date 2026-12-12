import { supabase } from "@/integrations/supabase/client";

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
export const LESSON_TYPES = ["application/pdf", "video/mp4", "video/webm"];
export const HOMEWORK_TYPES = [...LESSON_TYPES, "image/jpeg", "image/png"];

export function validateLearningFile(file: Pick<File, "size" | "type">, kind: "lesson" | "homework") {
  if (file.size === 0) throw new Error("Choose a non-empty file.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Each file must be 50 MB or smaller.");
  if (!(kind === "lesson" ? LESSON_TYPES : HOMEWORK_TYPES).includes(file.type)) {
    throw new Error(kind === "lesson" ? "Choose a PDF, MP4, or WebM file." : "Choose a PDF, JPG, PNG, MP4, or WebM file.");
  }
}

export async function uploadLearningFile(bucket: "lesson-files" | "homework-files", folder: string, file: File) {
  validateLearningFile(file, bucket === "lesson-files" ? "lesson" : "homework");
  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${folder}/${crypto.randomUUID()}_${cleanName}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("File upload is unavailable. Please try again later.");
  return path;
}

export async function fileUrl(bucket: string, path: string) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
  if (error) throw new Error("This file could not be opened. Please try again.");
  return data.signedUrl;
}