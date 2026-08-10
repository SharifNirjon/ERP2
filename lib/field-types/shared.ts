import Decimal from "decimal.js";
import type { FieldMeta } from "./types";

export function isEmptyValue(value: unknown): boolean {
  return value === null || value === undefined || value === "";
}

export function formatDecimal(value: unknown, scale: number): string {
  if (isEmptyValue(value)) return "";
  try {
    return new Decimal(value as Decimal.Value).toFixed(scale);
  } catch {
    return String(value);
  }
}

export function formatWithThousands(value: unknown, scale: number): string {
  const fixed = formatDecimal(value, scale);
  if (fixed === "") return "";
  const negative = fixed.startsWith("-");
  const abs = negative ? fixed.slice(1) : fixed;
  const [whole, frac] = abs.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (negative ? "-" : "") + grouped + (frac ? "." + frac : "");
}

export function scaleOf(field: FieldMeta, fallback = 2): number {
  return field.numericScale ?? fallback;
}

export function optionList(field: FieldMeta): string[] {
  if (Array.isArray(field.options)) return field.options.map(String);
  return [];
}
