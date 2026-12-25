// Sessions recorded by the Live Monitor, saved in this browser without storing any video.
import { useSyncExternalStore } from "react";

import type { SessionReport } from "@/data/types";
import { load, save } from "./local-store";
import { api } from "./api";
import { currentUser } from "./auth-store";

const KEY = "edutrack.sessions";
let liveSessions: SessionReport[] = load<SessionReport[]>(KEY, []);
const noSessions: SessionReport[] = [];
const listeners = new Set<() => void>();

export function addLiveSession(session: SessionReport): void {
  liveSessions = [session, ...liveSessions];
  save(KEY, liveSessions);
  const token = currentUser()?.token;
  if (token)
    void api
      .put(
        `/reports/${session.id}`,
        {
          id: session.id,
          batchId: session.batchId,
          date: session.date,
          startMinute: session.startMinute,
          intervalSeconds: session.intervalSeconds,
          attention: session.attention,
        },
        token,
      )
      .catch(() => undefined);
  listeners.forEach((listener) => listener());
}

/** Removes every session recorded in this tab and says how many were removed. */
export function clearLiveSessions(): number {
  const removed = liveSessions.length;
  liveSessions = [];
  save(KEY, liveSessions);
  listeners.forEach((listener) => listener());
  return removed;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The sessions recorded in this tab, newest first. */
export function useLiveSessions(): SessionReport[] {
  return useSyncExternalStore(
    subscribe,
    () => liveSessions,
    () => noSessions,
  );
}
