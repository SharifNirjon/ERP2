import Link from "next/link";
import { notFound } from "next/navigation";
import { getEntityByKey } from "@/lib/services/entity-service";
import { listFields } from "@/lib/services/field-service";
import { listRecords } from "@/lib/services/record-service";
import { getSession } from "@/lib/auth/session";
import { RecordsGrid } from "@/components/records/records-grid";

export default async function EntityRecordsPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const entity = await getEntityByKey(key);
  if (!entity) notFound();

  const [fields, session] = await Promise.all([listFields(entity.id), getSession()]);
  const result = await listRecords(entity.id, { page: 1, pageSize: 50 });
  const canEdit = session?.role === "admin" || session?.role === "operator";

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <Link href={`/entities/${entity.key}`} className="text-sm text-muted-foreground hover:underline">
          &larr; {entity.name}
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">{entity.name} records</h1>
      </div>

      {fields.length === 0 ? (
        <p className="text-sm text-muted-foreground">This entity has no parameters yet. Add some from the entity page first.</p>
      ) : (
        <RecordsGrid
          entityKey={entity.key}
          entityId={entity.id}
          fields={fields}
          initialRows={result.rows}
          initialTotal={result.total}
          canEdit={canEdit}
        />
      )}
    </div>
  );
}
