"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { reorderFieldsAction, deleteFieldAction } from "@/app/actions/fields";
import { getFieldType } from "@/lib/field-types";
import { FieldFormSheet } from "@/components/entities/field-form-sheet";
import type { FieldDoc } from "@/db/types";

interface EntityOption {
  id: string;
  key: string;
  name: string;
}

function SortableRow({
  field,
  onEdit,
  onDelete,
}: {
  field: FieldDoc;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 rounded-md border bg-card px-3 py-2"
    >
      <button type="button" className="cursor-grab touch-none text-muted-foreground" {...attributes} {...listeners}>
        <GripVertical className="size-4" />
      </button>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="font-medium">{field.label}</span>
          <code className="text-xs text-muted-foreground">{field.key}</code>
        </div>
        <div className="mt-1 flex flex-wrap gap-1">
          <Badge variant="secondary">{getFieldType(field.dataType).label}</Badge>
          {field.required && <Badge variant="outline">required</Badge>}
          {field.isUnique && <Badge variant="outline">unique</Badge>}
          {field.isSystem && <Badge variant="outline">system</Badge>}
        </div>
      </div>
      <Button variant="ghost" size="icon" onClick={onEdit} aria-label="Edit">
        <Pencil className="size-4" />
      </Button>
      {!field.isSystem && (
        <Button variant="ghost" size="icon" onClick={onDelete} aria-label="Delete">
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}

export function FieldList({
  entityKey,
  entityId,
  fields,
  entities,
}: {
  entityKey: string;
  entityId: string;
  fields: FieldDoc[];
  entities: EntityOption[];
}) {
  const [items, setItems] = useState(fields);
  const [editing, setEditing] = useState<FieldDoc | null | undefined>(undefined);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FieldDoc | null>(null);
  const router = useRouter();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((f) => f.id === active.id);
    const newIndex = items.findIndex((f) => f.id === over.id);
    const next = arrayMove(items, oldIndex, newIndex);
    setItems(next);
    reorderFieldsAction(
      entityKey,
      entityId,
      next.map((f) => f.id)
    ).catch(() => {
      toast.error("Failed to save order.");
      setItems(fields);
    });
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteFieldAction(entityKey, deleteTarget.id);
      toast.success(`"${deleteTarget.label}" removed.`);
      setItems((prev) => prev.filter((f) => f.id !== deleteTarget.id));
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete parameter.");
    } finally {
      setDeleteTarget(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button
          onClick={() => {
            setEditing(null);
            setSheetOpen(true);
          }}
        >
          + Add Parameter
        </Button>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map((f) => f.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {items.map((field) => (
              <SortableRow
                key={field.id}
                field={field}
                onEdit={() => {
                  setEditing(field);
                  setSheetOpen(true);
                }}
                onDelete={() => setDeleteTarget(field)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <FieldFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        entityKey={entityKey}
        entityId={entityId}
        entities={entities}
        field={editing}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove &quot;{deleteTarget?.label}&quot;?</AlertDialogTitle>
            <AlertDialogDescription>
              Existing data for this field is kept but hidden. This can be reversed by an admin directly in the database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
