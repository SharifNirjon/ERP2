"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { publishFormAction, unpublishFormAction } from "@/app/actions/forms";
import { Button } from "@/components/ui/button";

export function PublishFormButton({ formId, status }: { formId: string; status: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function toggle() {
    startTransition(async () => {
      try {
        if (status === "published") {
          await unpublishFormAction(formId);
          toast.success("Form unpublished — no longer usable until republished.");
        } else {
          await publishFormAction(formId);
          toast.success("Form published.");
        }
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to update form status.");
      }
    });
  }

  return (
    <Button variant={status === "published" ? "outline" : "default"} onClick={toggle} disabled={pending}>
      {pending ? "Working..." : status === "published" ? "Unpublish" : "Publish"}
    </Button>
  );
}
