import type { Prisma } from '@prisma/client';

// MySQL has no native String[]/Int[] columns, so list-valued fields are stored
// as JSON arrays. These helpers convert them back and build "array contains"
// filters (the Postgres `{ has: x }` equivalent).

export function jsonStrings(v: Prisma.JsonValue | null | undefined): string[] {
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === 'string')
    : [];
}

export function jsonNumbers(v: Prisma.JsonValue | null | undefined): number[] {
  return Array.isArray(v)
    ? v.filter((x): x is number => typeof x === 'number')
    : [];
}

/** Filter for a JSON-array column that contains `value` (was `{ has: value }`). */
export function jsonHas(value: string | number) {
  return { path: '$', array_contains: [value] } as Prisma.JsonNullableFilter;
}
