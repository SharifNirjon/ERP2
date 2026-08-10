import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormByKey } from "@/lib/services/form-service";
import { listFields } from "@/lib/services/field-service";
import { getEntityById } from "@/lib/services/entity-service";
import { FormRuntime } from "@/components/forms/form-runtime";

export default async function FormRuntimePage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const form = await getFormByKey(key);
  if (!form || !form.entityId) notFound();

  const primaryEntity = await getEntityById(form.entityId);
  if (!primaryEntity) notFound();

  if (form.status !== "published") {
    return (
      <div className="mx-auto max-w-lg space-y-4 text-center">
        <h1 className="text-xl font-semibold">{form.name} isn&apos;t published yet</h1>
        <p className="text-sm text-muted-foreground">Publish it from the form builder before it can be filled out.</p>
        <Link href={`/input/${form.key}`} className="text-sm text-primary hover:underline">
          Go to form builder
        </Link>
      </div>
    );
  }

  const primaryFields = await listFields(form.entityId);
  const lineFields = form.lineItemsEntityId ? await listFields(form.lineItemsEntityId) : [];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/input" className="text-sm text-muted-foreground hover:underline">
          &larr; Input
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">{form.name}</h1>
      </div>
      <FormRuntime
        formKey={form.key}
        primaryFields={primaryFields}
        hasLines={!!form.lineItemsEntityId}
        lineFields={lineFields}
        lineRefFieldKey={form.lineItemsRefFieldKey}
      />
    </div>
  );
}
