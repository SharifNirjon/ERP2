"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { deleteReportAction } from "@/app/actions/reports";
import { Button } from "@/components/ui/button";

export function DeleteReportButton({ reportId, name }: { reportId: string; name: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleDelete() {
    if (!window.confirm(`Delete the report "${name}"? This only removes the saved filter, not the underlying data.`)) return;
    startTransition(async () => {
      try {
        await deleteReportAction(reportId);
        toast.success("Report deleted.");
        router.push("/reports");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to delete report.");
      }
    });
  }

  return (
    <Button variant="outline" onClick={handleDelete} disabled={pending}>
      <Trash2 className="mr-1 size-4" /> Delete report
    </Button>
  );
}
