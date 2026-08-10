"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createReportAction } from "@/app/actions/reports";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import type { SimpleFilter } from "@/components/shared/filter-bar";

export function SaveReportDialog({
  sourceType,
  sourceEntityId,
  search,
  filters,
}: {
  sourceType: "transactions" | "entity";
  sourceEntityId?: string;
  search: string;
  filters: SimpleFilter[];
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        await createReportAction({
          name,
          sourceType,
          sourceEntityId: sourceEntityId ?? null,
          search: search || null,
          filters,
        });
        toast.success(`Report "${name}" saved.`);
        setName("");
        setOpen(false);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to save report.");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline">Save as report</Button>} />
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Save as report</DialogTitle>
            <DialogDescription>
              Saves the current search{filters.length > 0 ? ` and ${filters.length} filter${filters.length === 1 ? "" : "s"}` : ""} under a name on the Reports page.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="report-name">Name</Label>
            <Input id="report-name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus placeholder="e.g. This month's sales" />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending || !name.trim()}>
              {pending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
