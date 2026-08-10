"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createFormAction } from "@/app/actions/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { FieldDoc } from "@/db/types";

interface EntityOption {
  id: string;
  key: string;
  name: string;
}

export function CreateFormDialog({ entities }: { entities: EntityOption[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [entityId, setEntityId] = useState("");
  const [hasLines, setHasLines] = useState(false);
  const [lineEntityId, setLineEntityId] = useState("");
  const [lineRefFieldKey, setLineRefFieldKey] = useState("");
  const [lineRefOptions, setLineRefOptions] = useState<FieldDoc[]>([]);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleLineEntityChange(id: string) {
    setLineEntityId(id);
    setLineRefFieldKey("");
    if (!id) {
      setLineRefOptions([]);
      return;
    }
    const target = entities.find((e) => e.id === id);
    if (!target) return;
    fetch(`/api/entities/${target.key}/fields`)
      .then((r) => r.json())
      .then((data: { fields: FieldDoc[] }) => setLineRefOptions(data.fields.filter((f) => f.dataType === "reference")))
      .catch(() => setLineRefOptions([]));
  }

  function reset() {
    setName("");
    setEntityId("");
    setHasLines(false);
    setLineEntityId("");
    setLineRefFieldKey("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const created = await createFormAction({
          name,
          entityId,
          lineItemsEntityId: hasLines ? lineEntityId || null : null,
          lineItemsRefFieldKey: hasLines ? lineRefFieldKey || null : null,
        });
        toast.success(`Form "${name}" created.`);
        setOpen(false);
        reset();
        router.push(`/forms/${created.key}`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to create form.");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>+ Form</Button>} />
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Create form</DialogTitle>
            <DialogDescription>A form saves one record, optionally with repeating line items.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="form-name">Name</Label>
              <Input id="form-name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus placeholder="Purchase Invoice" />
            </div>
            <div className="space-y-2">
              <Label>Entity</Label>
              <Select value={entityId} onValueChange={(v) => setEntityId(v ?? "")}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="What does Save create?" />
                </SelectTrigger>
                <SelectContent>
                  {entities.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox id="has-lines" checked={hasLines} onCheckedChange={(v) => setHasLines(!!v)} />
              <Label htmlFor="has-lines">Has repeating line items</Label>
            </div>
            {hasLines && (
              <>
                <div className="space-y-2">
                  <Label>Line item entity</Label>
                  <Select value={lineEntityId} onValueChange={(v) => handleLineEntityChange(v ?? "")}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="e.g. Purchase Invoice Line" />
                    </SelectTrigger>
                    <SelectContent>
                      {entities.map((e) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Which field on that entity points back to this form&apos;s record?</Label>
                  <Select value={lineRefFieldKey} onValueChange={(v) => setLineRefFieldKey(v ?? "")} disabled={!lineEntityId}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choose reference field" />
                    </SelectTrigger>
                    <SelectContent>
                      {lineRefOptions.map((f) => (
                        <SelectItem key={f.id} value={f.key}>
                          {f.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {lineEntityId && lineRefOptions.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      That entity has no reference fields yet — add one (pointing at &quot;{entities.find((e) => e.id === entityId)?.name ?? "this entity"}&quot;) first.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending || !name.trim() || !entityId || (hasLines && (!lineEntityId || !lineRefFieldKey))}>
              {pending ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
