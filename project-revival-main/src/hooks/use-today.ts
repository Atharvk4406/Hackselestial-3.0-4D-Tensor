// Today's date as "2026-12-22", read in the browser. Null while the page is still being prepared
// on the server, which does not know the visitor's time zone.
import { useHydrated } from "@tanstack/react-router";

export function useToday(): string | null {
  const hydrated = useHydrated();
  if (!hydrated) return null;
  return localIsoDate(new Date());
}

export function localIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
