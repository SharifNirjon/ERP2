"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import type { FilterOperator } from "@/lib/field-types";

export interface FilterableField {
  key: string;
  label: string;
  filterOperators: FilterOperator[];
  inputType?: "text" | "date";
}

export interface SimpleFilter {
  key: string;
  operator: FilterOperator;
  value?: string;
}

const OPERATOR_LABELS: Record<FilterOperator, string> = {
  eq: "=",
  neq: "≠",
  contains: "contains",
  gt: ">",
  gte: "≥",
  lt: "<",
  lte: "≤",
  isEmpty: "is empty",
  isNotEmpty: "is not empty",
};

const NO_VALUE_OPS: FilterOperator[] = ["isEmpty", "isNotEmpty"];

export function FilterBar({
  fields,
  filters,
  onChange,
}: {
  fields: FilterableField[];
  filters: SimpleFilter[];
  onChange: (filters: SimpleFilter[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [fieldKey, setFieldKey] = useState("");
  const [operator, setOperator] = useState<FilterOperator | "">("");
  const [value, setValue] = useState("");

  const selectedField = fields.find((f) => f.key === fieldKey);

  function reset() {
    setFieldKey("");
    setOperator("");
    setValue("");
  }

  function addFilter() {
    if (!fieldKey || !operator) return;
    if (!NO_VALUE_OPS.includes(operator) && !value) return;
    onChange([...filters, { key: fieldKey, operator, value: NO_VALUE_OPS.includes(operator) ? undefined : value }]);
    reset();
    setOpen(false);
  }

  function removeFilter(index: number) {
    onChange(filters.filter((_, i) => i !== index));
  }

  const fieldLabel = (key: string) => fields.find((f) => f.key === key)?.label ?? key;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {filters.map((f, i) => (
        <Badge key={i} variant="secondary" className="gap-1 py-1 pr-1">
          {fieldLabel(f.key)} {OPERATOR_LABELS[f.operator]} {f.value ?? ""}
          <button type="button" onClick={() => removeFilter(i)} aria-label="Remove filter" className="ml-1 rounded hover:bg-muted-foreground/20">
            <X className="size-3" />
          </button>
        </Badge>
      ))}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button variant="outline" size="sm">+ Filter</Button>} />
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add filter</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <Select
              value={fieldKey}
              onValueChange={(v) => {
                setFieldKey(v ?? "");
                setOperator("");
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Field" />
              </SelectTrigger>
              <SelectContent>
                {fields.map((f) => (
                  <SelectItem key={f.key} value={f.key}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={operator} onValueChange={(v) => setOperator((v as FilterOperator) ?? "")} disabled={!selectedField}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Operator" />
              </SelectTrigger>
              <SelectContent>
                {selectedField?.filterOperators.map((op) => (
                  <SelectItem key={op} value={op}>
                    {OPERATOR_LABELS[op]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {operator && !NO_VALUE_OPS.includes(operator) && (
              <Input
                type={selectedField?.inputType === "date" ? "date" : "text"}
                placeholder="Value"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            )}
          </div>
          <DialogFooter>
            <Button onClick={addFilter} disabled={!fieldKey || !operator || (!NO_VALUE_OPS.includes(operator) && !value)}>
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
