import { useState } from "react";
import { Play, FileText } from "lucide-react";
import { toast } from "sonner";
import { fileUrl } from "@/lib/learning-files";
import { Button } from "@/components/ui/button";

export function LessonFile({ path, title, type }: { path: string; title: string; type: string }) {
  const [url, setUrl] = useState<string>();
  const [busy, setBusy] = useState(false);
  return <div className="mt-2">
    <Button variant="link" className="h-auto max-w-full whitespace-normal px-0 text-left" disabled={busy} onClick={async () => {
      setBusy(true);
      try {
        const next = await fileUrl("lesson-files", path);
        if (type === "video") setUrl(next); else window.open(next, "_blank", "noopener,noreferrer");
      } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't open file."); }
      finally { setBusy(false); }
    }}>{type === "video" ? <Play /> : <FileText />}{busy ? "Opening…" : title}</Button>
    {url && <video controls playsInline preload="metadata" src={url} aria-label={title} className="mt-3 aspect-video w-full rounded-lg bg-secondary" onError={() => toast.error("Video could not be played.")} />}
  </div>;
}