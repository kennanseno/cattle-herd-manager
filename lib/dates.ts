import { parseISO, isValid, format } from "date-fns";

export function parseStrictISODate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) return null;
  const parsed = parseISO(value);
  if (!isValid(parsed) || format(parsed, "yyyy-MM-dd") !== value) return null;
  return parsed;
}

export function isStrictISODate(value: string): boolean {
  return parseStrictISODate(value) !== null;
}

export function compareISODate(a: string, b: string): number {
  const parsedA = parseStrictISODate(a);
  const parsedB = parseStrictISODate(b);
  if (!parsedA || !parsedB) throw new Error("Both values must be valid ISO dates.");
  return parsedA.getTime() - parsedB.getTime();
}
