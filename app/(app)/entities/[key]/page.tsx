import Link from "next/link";
import { notFound } from "next/navigation";
import { getEntityByKey, listEntities } from "@/lib/services/entity-service";
import { listFields } from "@/lib/services/field-service";
import { FieldList } from "@/components/entities/field-list";
import { Button } from "@/components/ui/button";

export default async function EntityDetailPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const entity = await getEntityByKey(key);
  if (!entity) notFound();

  const [fields, allEntities] = await Promise.all([listFields(entity.id), listEntities()]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/entities" className="text-sm text-muted-foreground hover:underline">
          &larr; Entities
        </Link>
        <div className="mt-1 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">{entity.name}</h1>
            {entity.description && <p className="text-sm text-muted-foreground">{entity.description}</p>}
          </div>
          <Button variant="outline" render={<Link href={`/entities/${entity.key}/records`}>View records</Link>} />
        </div>
      </div>

      <div>
        <h2 className="mb-2 text-sm font-medium text-muted-foreground">Parameters</h2>
        <FieldList
          entityKey={entity.key}
          entityId={entity.id}
          fields={fields}
          entities={allEntities.map((e) => ({ id: e.id, key: e.key, name: e.name }))}
        />
      </div>
    </div>
  );
}
