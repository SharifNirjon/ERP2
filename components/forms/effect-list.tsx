"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { deleteEffectAction } from "@/app/actions/forms";
import type { FieldDoc, FormEffectDoc } from "@/db/types";

function describeEffect(effect: FormEffectDoc, fieldLabel: (id: string | null) => string, keyLabel: (key?: string) => string) {
  const selector = effect.selector;
  const scope = selector.scope === "line" ? "each line" : "the form";

  if (effect.effectType === "validate") {
    const opText = { gt: ">", gte: "≥", lt: "<", lte: "≤", eq: "=" }[selector.operator ?? "gt"];
    return `Validate: on ${scope}, ${keyLabel(selector.fieldKey)} ${opText} ${selector.value}`;
  }

  const verb = effect.effectType === "increment" ? "Increment" : "Decrement";
  return `${verb}: follow ${keyLabel(selector.followRefFieldKey)} on ${scope} → ${fieldLabel(effect.targetFieldId)} by ${keyLabel(selector.sourceFieldKey)}`;
}

export function EffectList({
  effects,
  primaryFields,
  lineFields,
  canEdit,
}: {
  effects: FormEffectDoc[];
  primaryFields: FieldDoc[];
  lineFields: FieldDoc[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const allFields = [...primaryFields, ...lineFields];
  const fieldLabel = (id: string | null) => allFields.find((f) => f.id === id)?.label ?? "—";
  const keyLabel = (key?: string) => allFields.find((f) => f.key === key)?.label ?? key ?? "—";

  async function handleDelete(id: string) {
    try {
      await deleteEffectAction(id);
      toast.success("Effect removed.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove effect.");
    }
  }

  if (effects.length === 0) {
    return <p className="text-sm text-muted-foreground">No effects yet — this form won&apos;t do anything on Save until you add some.</p>;
  }

  return (
    <div className="space-y-2">
      {effects.map((effect, i) => (
        <div key={effect.id} className="flex items-center gap-3 rounded-md border bg-card px-3 py-2">
          <Badge variant="secondary">{i + 1}</Badge>
          <span className="flex-1 text-sm">{describeEffect(effect, fieldLabel, keyLabel)}</span>
          {canEdit && (
            <Button variant="ghost" size="icon" onClick={() => handleDelete(effect.id)} aria-label="Remove effect">
              <Trash2 className="size-4" />
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
