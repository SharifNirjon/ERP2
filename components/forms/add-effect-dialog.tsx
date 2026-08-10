"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createEffectAction } from "@/app/actions/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

const NUMERIC_TYPES = ["integer", "decimal", "money"];

export function AddEffectDialog({
  formId,
  hasLines,
  primaryFields,
  lineFields,
  entities,
}: {
  formId: string;
  hasLines: boolean;
  primaryFields: FieldDoc[];
  lineFields: FieldDoc[];
  entities: EntityOption[];
}) {
  const [open, setOpen] = useState(false);
  const [effectType, setEffectType] = useState<"increment" | "decrement" | "validate">("increment");
  const [scope, setScope] = useState<"line" | "form">(hasLines ? "line" : "form");
  const [followRefFieldKey, setFollowRefFieldKey] = useState("");
  const [targetFieldId, setTargetFieldId] = useState("");
  const [targetFields, setTargetFields] = useState<FieldDoc[]>([]);
  const [sourceFieldKey, setSourceFieldKey] = useState("");
  const [validateFieldKey, setValidateFieldKey] = useState("");
  const [operator, setOperator] = useState<"gt" | "gte" | "lt" | "lte" | "eq">("gt");
  const [value, setValue] = useState("0");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const scopeFields = scope === "line" ? lineFields : primaryFields;
  const refFields = scopeFields.filter((f) => f.dataType === "reference");
  const numericFields = scopeFields.filter((f) => NUMERIC_TYPES.includes(f.dataType));

  function handleFollowFieldChange(key: string) {
    setFollowRefFieldKey(key);
    setTargetFieldId("");
    const field = refFields.find((f) => f.key === key);
    if (!field?.refEntityId) {
      setTargetFields([]);
      return;
    }
    const target = entities.find((e) => e.id === field.refEntityId);
    if (!target) return;
    fetch(`/api/entities/${target.key}/fields`)
      .then((r) => r.json())
      .then((data: { fields: FieldDoc[] }) => setTargetFields(data.fields.filter((f) => NUMERIC_TYPES.includes(f.dataType))))
      .catch(() => setTargetFields([]));
  }

  function reset() {
    setFollowRefFieldKey("");
    setTargetFieldId("");
    setTargetFields([]);
    setSourceFieldKey("");
    setValidateFieldKey("");
    setValue("0");
    setMessage("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const followField = refFields.find((f) => f.key === followRefFieldKey);

    startTransition(async () => {
      try {
        if (effectType === "validate") {
          await createEffectAction(formId, {
            effectType: "validate",
            selector: { scope, fieldKey: validateFieldKey, operator, value: Number(value), message: message || undefined },
          });
        } else {
          await createEffectAction(formId, {
            effectType,
            targetEntityId: followField?.refEntityId ?? null,
            targetFieldId,
            selector: { scope, followRefFieldKey, sourceFieldKey },
          });
        }
        toast.success("Effect added.");
        setOpen(false);
        reset();
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to add effect.");
      }
    });
  }

  const canSubmit =
    effectType === "validate"
      ? !!validateFieldKey
      : !!followRefFieldKey && !!targetFieldId && !!sourceFieldKey;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline">+ Effect</Button>} />
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Add effect</DialogTitle>
            <DialogDescription>What happens on Save, in order.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Effect type</Label>
              <Select value={effectType} onValueChange={(v) => setEffectType((v as typeof effectType) ?? "increment")}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="increment">Increment a target field</SelectItem>
                  <SelectItem value="decrement">Decrement a target field</SelectItem>
                  <SelectItem value="validate">Validate a condition</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {hasLines && (
              <div className="space-y-2">
                <Label>Applies to</Label>
                <Select value={scope} onValueChange={(v) => setScope((v as typeof scope) ?? "line")}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="line">Each line item</SelectItem>
                    <SelectItem value="form">The form (once)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {effectType !== "validate" ? (
              <>
                <div className="space-y-2">
                  <Label>Follow reference field</Label>
                  <Select value={followRefFieldKey} onValueChange={(v) => handleFollowFieldChange(v ?? "")}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="e.g. Product" />
                    </SelectTrigger>
                    <SelectContent>
                      {refFields.map((f) => (
                        <SelectItem key={f.id} value={f.key}>
                          {f.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Target field to adjust</Label>
                  <Select value={targetFieldId} onValueChange={(v) => setTargetFieldId(v ?? "")} disabled={!followRefFieldKey}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="e.g. Cur. Stock" />
                    </SelectTrigger>
                    <SelectContent>
                      {targetFields.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {f.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Amount from field</Label>
                  <Select value={sourceFieldKey} onValueChange={(v) => setSourceFieldKey(v ?? "")}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="e.g. Quantity" />
                    </SelectTrigger>
                    <SelectContent>
                      {numericFields.map((f) => (
                        <SelectItem key={f.id} value={f.key}>
                          {f.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <Label>Field</Label>
                  <Select value={validateFieldKey} onValueChange={(v) => setValidateFieldKey(v ?? "")}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="e.g. Quantity" />
                    </SelectTrigger>
                    <SelectContent>
                      {numericFields.map((f) => (
                        <SelectItem key={f.id} value={f.key}>
                          {f.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-2">
                    <Label>Operator</Label>
                    <Select value={operator} onValueChange={(v) => setOperator((v as typeof operator) ?? "gt")}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gt">&gt;</SelectItem>
                        <SelectItem value="gte">&ge;</SelectItem>
                        <SelectItem value="lt">&lt;</SelectItem>
                        <SelectItem value="lte">&le;</SelectItem>
                        <SelectItem value="eq">=</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Value</Label>
                    <Input type="number" value={value} onChange={(e) => setValue(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Error message (optional)</Label>
                  <Input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Quantity must be greater than 0" />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending || !canSubmit}>
              {pending ? "Adding..." : "Add Effect"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
