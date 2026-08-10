import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormByKey, listEffects } from "@/lib/services/form-service";
import { listFields } from "@/lib/services/field-service";
import { getEntityById, listEntities } from "@/lib/services/entity-service";
import { getSession } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AddEffectDialog } from "@/components/forms/add-effect-dialog";
import { EffectList } from "@/components/forms/effect-list";
import { PublishFormButton } from "@/components/forms/publish-form-button";

export default async function FormBuilderPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const form = await getFormByKey(key);
  if (!form || !form.entityId) notFound();

  const [primaryEntity, primaryFields, allEntities, effects, session] = await Promise.all([
    getEntityById(form.entityId),
    listFields(form.entityId),
    listEntities(),
    listEffects(form.id),
    getSession(),
  ]);
  if (!primaryEntity) notFound();

  const lineEntity = form.lineItemsEntityId ? await getEntityById(form.lineItemsEntityId) : null;
  const lineFields = form.lineItemsEntityId ? await listFields(form.lineItemsEntityId) : [];
  const canEdit = session?.role === "admin";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/input" className="text-sm text-muted-foreground hover:underline">
          &larr; Input
        </Link>
        <div className="mt-1 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">{form.name}</h1>
            <p className="text-sm text-muted-foreground">
              Saves to <strong>{primaryEntity.name}</strong>
              {lineEntity && (
                <>
                  {" "}
                  + line items in <strong>{lineEntity.name}</strong>
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={form.status === "published" ? "default" : "outline"}>
              {form.status} · v{form.version}
            </Badge>
            {form.status === "published" && (
              <Button variant="outline" render={<Link href={`/f/${form.key}`}>Open form</Link>} />
            )}
          </div>
        </div>
      </div>

      {canEdit && <PublishFormButton formId={form.id} status={form.status} />}

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-medium text-muted-foreground">Effects (what Save does)</h2>
          {canEdit && (
            <AddEffectDialog
              formId={form.id}
              hasLines={!!form.lineItemsEntityId}
              primaryFields={primaryFields}
              lineFields={lineFields}
              entities={allEntities.map((e) => ({ id: e.id, key: e.key, name: e.name }))}
            />
          )}
        </div>
        <EffectList effects={effects} primaryFields={primaryFields} lineFields={lineFields} canEdit={!!canEdit} />
      </div>
    </div>
  );
}
