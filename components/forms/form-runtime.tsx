"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { submitFormAction } from "@/app/actions/forms";
import { RecordFieldInput } from "@/components/records/record-field-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FieldDoc } from "@/db/types";

function editableFields(fields: FieldDoc[], excludeKeys: string[] = []) {
  return fields.filter((f) => f.dataType !== "autonumber" && f.dataType !== "computed" && !excludeKeys.includes(f.key));
}

export function FormRuntime({
  formKey,
  primaryFields,
  hasLines,
  lineFields,
  lineRefFieldKey,
}: {
  formKey: string;
  primaryFields: FieldDoc[];
  hasLines: boolean;
  lineFields: FieldDoc[];
  lineRefFieldKey: string | null;
}) {
  const headerEditable = editableFields(primaryFields);
  const lineEditable = editableFields(lineFields, lineRefFieldKey ? [lineRefFieldKey] : []);

  const [formValues, setFormValues] = useState<Record<string, unknown>>({});
  const [lines, setLines] = useState<Record<string, unknown>[]>(hasLines ? [{}] : []);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<string[] | null>(null);
  const router = useRouter();

  function addLine() {
    setLines((prev) => [...prev, {}]);
  }

  function removeLine(index: number) {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  function updateLine(index: number, key: string, value: unknown) {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, [key]: value } : line)));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await submitFormAction(formKey, { formValues, lines });
        setResult(res.effectSummary);
        toast.success("Saved.");
        setFormValues({});
        setLines(hasLines ? [{}] : []);
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to save.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardContent className="space-y-4 pt-6">
          {headerEditable.map((field) => (
            <div key={field.id} className="space-y-2">
              <Label>
                {field.label}
                {field.required && <span className="text-destructive"> *</span>}
              </Label>
              <RecordFieldInput
                field={field}
                value={formValues[field.key]}
                onChange={(v) => setFormValues((prev) => ({ ...prev, [field.key]: v }))}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {hasLines && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Line items</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={addLine}>
              <Plus className="mr-1 size-4" /> Add line
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {lines.map((line, i) => (
              <div key={i} className="grid gap-3 rounded-md border p-3 sm:grid-cols-2">
                {lineEditable.map((field) => (
                  <div key={field.id} className="space-y-2">
                    <Label>
                      {field.label}
                      {field.required && <span className="text-destructive"> *</span>}
                    </Label>
                    <RecordFieldInput field={field} value={line[field.key]} onChange={(v) => updateLine(i, field.key, v)} />
                  </div>
                ))}
                <div className="sm:col-span-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => removeLine(i)} disabled={lines.length === 1}>
                    <Trash2 className="mr-1 size-4" /> Remove line
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save"}
      </Button>

      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">What happened</CardTitle>
          </CardHeader>
          <CardContent>
            {result.length === 0 ? (
              <p className="text-sm text-muted-foreground">Saved, no other records were affected.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {result.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </form>
  );
}
