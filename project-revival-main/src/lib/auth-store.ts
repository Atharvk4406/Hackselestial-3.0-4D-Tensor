// Lightweight local demo authentication. No credentials leave the browser.
import { useSyncExternalStore } from "react";
import { load, save } from "./local-store";

export type User = { name: string; email: string; role: string; centre: string; token?: string };
const KEY = "edutrack.auth";
const fallback: User | null = null;
let user = load<User | null>(KEY, fallback);
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export const MEERA: User = {
  name: "Meera Joshi",
  email: "meera.joshi@saraswaticoaching.in",
  role: "Admin",
  centre: "Saraswati Coaching Classes",
};

export function signIn(next: User): void {
  user = next;
  save(KEY, user);
  notify();
}
export function signOut(): void {
  user = null;
  save(KEY, user);
  notify();
}
export function currentUser(): User | null {
  return user;
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function useAuth() {
  return useSyncExternalStore(
    subscribe,
    () => user,
    () => fallback,
  );
}
