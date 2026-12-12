import { useQuery } from "@tanstack/react-query";
import { FileText, Download } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { fileUrl } from "@/lib/learning-files";
import { Button } from "@/components/ui/button";

export function HomeworkFiles({ userId, assignmentId }: { userId: string; assignmentId: string }) {
  const folder = `${userId}/${assignmentId}`;
  const files = useQuery({
    queryKey: ["homework-files", folder],
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("homework-files").list(folder, { limit: 100 });
      if (error) throw error;
      return data.filter((f) => f.id);
    },
  });
  return <div className="mt-3 space-y-1">
    {files.isError && <p className="text-xs text-destructive">Attachments could not be loaded.</p>}
    {files.data?.map((f) => <Button key={f.name} type="button" variant="link" className="h-auto max-w-full justify-start whitespace-normal px-0 text-left text-xs" onClick={async () => {
      try { const url = await fileUrl("homework-files", `${folder}/${f.name}`); window.open(url, "_blank", "noopener,noreferrer"); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't open file."); }
    }}><FileText /><span className="min-w-0 break-all">{f.name.replace(/^[a-f0-9-]+_/, "")}</span><Download /></Button>)}
  </div>;
}