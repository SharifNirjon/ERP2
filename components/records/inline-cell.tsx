"use client";

import { useState } from "react";
import { toast } from "sonner";
import { updateRecordAction } from "@/app/actions/records";
import { getFieldType } from "@/lib/field-types";
import { RecordFieldInput } from "@/components/records/record-field-input";
import type { FieldDoc, RecordDoc } from "@/db/types";

export function InlineCell({
  entityKey,
  record,
  field,
  canEdit,
  onSaved,
}: {
  entityKey: string;
  record: RecordDoc;
  field: FieldDoc;
  canEdit: boolean;
  onSaved: (nextData: Record<string, unknown>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<unknown>((record.data as Record<string, unknown>)[field.key]);
  const [saving, setSaving] = useState(false);
  const type = getFieldType(field.dataType);
  const locked = field.dataType === "autonumber" || field.dataType === "computed";

  const data = record.data as Record<string, unknown>;
  const cell = type.gridCell(data[field.key], {
    id: field.id,
    key: field.key,
    label: field.label,
    dataType: field.dataType,
    required: field.required,
    isUnique: field.isUnique,
    defaultValue: field.defaultValue,
    options: field.options,
    refEntityId: field.refEntityId,
    refDisplayFieldId: field.refDisplayFieldId,
    numericScale: field.numericScale,
    min: field.min,
    max: field.max,
    regex: field.regex,
  });

  if (!canEdit || locked) {
    return <span className={cell.align === "right" ? "block text-right" : ""}>{cell.display || "—"}</span>;
  }

  if (!editing) {
    return (
      <button
        type="button"
        className={`block w-full rounded px-1 py-0.5 text-left hover:bg-muted ${cell.align === "right" ? "text-right" : ""}`}
        onClick={() => {
          setDraft(data[field.key]);
          setEditing(true);
        }}
      >
        {cell.display || <span className="text-muted-foreground">&mdash;</span>}
      </button>
    );
  }

  async function save() {
    setSaving(true);
    try {
      const updated = await updateRecordAction(entityKey, record.id, { [field.key]: draft });
      onSaved(updated.data as Record<string, unknown>);
      setEditing(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center gap-1" onKeyDown={(e) => e.key === "Escape" && setEditing(false)}>
      <div className="flex-1">
        <RecordFieldInput field={field} value={draft} onChange={setDraft} />
      </div>
      <button
        type="button"
        className="text-xs text-primary disabled:opacity-50"
        disabled={saving}
        onClick={save}
      >
        {saving ? "..." : "✓"}
      </button>
      <button type="button" className="text-xs text-muted-foreground" onClick={() => setEditing(false)}>
        ✕
      </button>
    </div>
  );
}
