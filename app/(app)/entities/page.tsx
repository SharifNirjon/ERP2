import Link from "next/link";
import { listEntities } from "@/lib/services/entity-service";
import { getSession } from "@/lib/auth/session";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreateEntityDialog } from "@/components/entities/create-entity-dialog";

export default async function EntitiesPage() {
  const [entities, session] = await Promise.all([listEntities(), getSession()]);
  const canCreate = session?.role === "admin";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Entities</h1>
          <p className="text-sm text-muted-foreground">Data models available in this workspace.</p>
        </div>
        {canCreate && <CreateEntityDialog />}
      </div>

      {entities.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center text-sm text-muted-foreground">
          No entities yet. {canCreate ? "Create one to get started." : "Ask an admin to create one."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entities.map((entity) => (
            <Link key={entity.id} href={`/entities/${entity.key}`}>
              <Card className="h-full transition-colors hover:border-primary">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{entity.name}</CardTitle>
                    {entity.isSystem && <Badge variant="outline">system</Badge>}
                  </div>
                  {entity.description && <CardDescription>{entity.description}</CardDescription>}
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    {entity.recordCount} {entity.recordCount === 1 ? "record" : "records"}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
