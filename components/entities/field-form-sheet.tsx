"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createFieldAction, updateFieldAction } from "@/app/actions/fields";
import { listFieldTypes } from "@/lib/field-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet";
import type { FieldDoc } from "@/db/types";

interface EntityOption {
  id: string;
  key: string;
  name: string;
}

interface FieldOption {
  id: string;
  key: string;
  label: string;
}

export function FieldFormSheet({
  open,
  onOpenChange,
  entityKey,
  entityId,
  entities,
  field,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entityKey: string;
  entityId: string;
  entities: EntityOption[];
  field?: FieldDoc | null;
}) {
  const isEdit = !!field;
  const fieldTypes = listFieldTypes();

  const [label, setLabel] = useState(field?.label ?? "");
  const [dataType, setDataType] = useState(field?.dataType ?? "text");
  const [required, setRequired] = useState(field?.required ?? false);
  const [isUnique, setIsUnique] = useState(field?.isUnique ?? false);
  const [numericScale, setNumericScale] = useState(field?.numericScale?.toString() ?? "2");
  const [min, setMin] = useState(field?.min ?? "");
  const [max, setMax] = useState(field?.max ?? "");
  const [regex, setRegex] = useState(field?.regex ?? "");
  const [optionsText, setOptionsText] = useState(Array.isArray(field?.options) ? (field.options as string[]).join("\n") : "");
  const [refEntityId, setRefEntityId] = useState(field?.refEntityId ?? "");
  const [refDisplayFieldId, setRefDisplayFieldId] = useState(field?.refDisplayFieldId ?? "");
  const [refFields, setRefFields] = useState<FieldOption[]>([]);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const typeDef = useMemo(() => fieldTypes.find((t) => t.key === dataType), [fieldTypes, dataType]);

  function loadRefFields(targetEntityId: string) {
    setRefEntityId(targetEntityId);
    setRefDisplayFieldId("");
    if (!targetEntityId) {
      setRefFields([]);
      return;
    }
    const target = entities.find((e) => e.id === targetEntityId);
    if (!target) return;
    fetch(`/api/entities/${target.key}/fields`)
      .then((r) => r.json())
      .then((data: { fields: FieldDoc[] }) => setRefFields(data.fields.map((f) => ({ id: f.id, key: f.key, label: f.label }))))
      .catch(() => setRefFields([]));
  }

  function reset() {
    setLabel("");
    setDataType("text");
    setRequired(false);
    setIsUnique(false);
    setNumericScale("2");
    setMin("");
    setMax("");
    setRegex("");
    setOptionsText("");
    setRefEntityId("");
    setRefDisplayFieldId("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (isEdit && field && field.dataType !== dataType) {
      const confirmed = window.confirm(
        `Changing "${field.label}" from ${field.dataType} to ${dataType} can corrupt existing values if this entity has records. Continue?`
      );
      if (!confirmed) return;
    }

    const input = {
      label,
      dataType,
      required,
      isUnique,
      numericScale: ["decimal", "money"].includes(dataType) ? Number(numericScale) : null,
      min: min || null,
      max: max || null,
      regex: regex || null,
      options: typeDef?.needsOptions
        ? optionsText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean)
        : null,
      refEntityId: typeDef?.needsReference ? refEntityId || null : null,
      refDisplayFieldId: typeDef?.needsReference ? refDisplayFieldId || null : null,
    };

    startTransition(async () => {
      try {
        if (isEdit && field) {
          await updateFieldAction(entityKey, field.id, input);
          toast.success(`"${label}" updated.`);
        } else {
          await createFieldAction(entityKey, entityId, input);
          toast.success(`"${label}" added.`);
          reset();
        }
        onOpenChange(false);
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to save parameter.");
      }
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto sm:max-w-md">
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <SheetHeader>
            <SheetTitle>{isEdit ? `Edit "${field?.label}"` : "Add Parameter"}</SheetTitle>
            <SheetDescription>Configure this field&apos;s type and validation rules.</SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-4">
            <div className="space-y-2">
              <Label htmlFor="field-label">Label</Label>
              <Input id="field-label" value={label} onChange={(e) => setLabel(e.target.value)} required autoFocus />
            </div>

            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={dataType} onValueChange={(v) => setDataType(v ?? "text")} disabled={isEdit && field?.isSystem}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {fieldTypes.map((t) => (
                    <SelectItem key={t.key} value={t.key}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox id="field-required" checked={required} onCheckedChange={(v) => setRequired(!!v)} />
              <Label htmlFor="field-required">Required</Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox id="field-unique" checked={isUnique} onCheckedChange={(v) => setIsUnique(!!v)} />
              <Label htmlFor="field-unique">Unique</Label>
            </div>
            {["decimal", "money"].includes(dataType) && (
              <div className="space-y-2">
                <Label htmlFor="field-scale">Decimal places</Label>
                <Input id="field-scale" type="number" min={0} max={8} value={numericScale} onChange={(e) => setNumericScale(e.target.value)} />
              </div>
            )}

            {["integer", "decimal", "money", "text", "textarea"].includes(dataType) && (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <Label htmlFor="field-min">Min</Label>
                  <Input id="field-min" value={min ?? ""} onChange={(e) => setMin(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="field-max">Max</Label>
                  <Input id="field-max" value={max ?? ""} onChange={(e) => setMax(e.target.value)} />
                </div>
              </div>
            )}

            {dataType === "text" && (
              <div className="space-y-2">
                <Label htmlFor="field-regex">Regex (optional)</Label>
                <Input id="field-regex" value={regex ?? ""} onChange={(e) => setRegex(e.target.value)} />
              </div>
            )}

            {typeDef?.needsOptions && (
              <div className="space-y-2">
                <Label htmlFor="field-options">Options (one per line)</Label>
                <Textarea id="field-options" rows={5} value={optionsText} onChange={(e) => setOptionsText(e.target.value)} />
              </div>
            )}

            {typeDef?.needsReference && (
              <>
                <div className="space-y-2">
                  <Label>Reference entity</Label>
                  <Select value={refEntityId} onValueChange={(v) => loadRefFields(v ?? "")}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choose entity" />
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
                  <Label>Display field</Label>
                  <Select value={refDisplayFieldId} onValueChange={(v) => setRefDisplayFieldId(v ?? "")} disabled={!refEntityId}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choose field" />
                    </SelectTrigger>
                    <SelectContent>
                      {refFields.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {f.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </div>

          <SheetFooter>
            <Button type="submit" disabled={pending || !label.trim()}>
              {pending ? "Saving..." : isEdit ? "Save changes" : "Add Parameter"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
