// Privacy settings, consent figures and audit trail shared by the application and persisted locally.
import { useSyncExternalStore } from "react";

import { sampleConsent } from "@/data/consent";
import type { ConsentRecord } from "@/data/types";
import { DEFAULT_PRIVACY_SETTINGS, type AuditEvent, type PrivacySettings } from "./privacy";
import { load, save } from "./local-store";
import { api } from "./api";
import { currentUser } from "./auth-store";

type PrivacyState = {
  settings: PrivacySettings;
  consent: ConsentRecord[];
  events: AuditEvent[]; // newest first
};

const initialState: PrivacyState = {
  settings: DEFAULT_PRIVACY_SETTINGS,
  consent: sampleConsent,
  events: [],
};
const KEY = "edutrack.privacy";
let state = load<PrivacyState>(KEY, initialState);
const listeners = new Set<() => void>();

function update(next: Partial<PrivacyState>, action: string, detail: string) {
  const event: AuditEvent = { at: new Date().toISOString(), action, detail };
  state = { ...state, ...next, events: [event, ...state.events] };
  save(KEY, state);
  listeners.forEach((listener) => listener());
}

/** Adds a line to the audit trail without changing anything else. */
export function recordAudit(action: string, detail: string): void {
  update({}, action, detail);
}

export function setPrivacySetting(key: keyof PrivacySettings, value: boolean): void {
  const name = key === "blurFaces" ? "Face blurring" : "Per-student tracking disabled";
  update(
    { settings: { ...state.settings, [key]: value } },
    "Safeguard changed",
    `${name}: ${value ? "on" : "off"}`,
  );
}

export function logConsent(
  batchId: string,
  className: string,
  consents: number,
  noticeSent: boolean,
): void {
  const found = state.consent.some((record) => record.batchId === batchId);
  const consent = (
    found
      ? state.consent
      : [
          ...state.consent,
          { batchId, students: Math.max(0, Math.round(consents)), consents: 0, noticeSent: false },
        ]
  ).map((record) =>
    record.batchId === batchId
      ? {
          ...record,
          consents: Math.min(Math.max(0, Math.round(consents)), record.students),
          noticeSent,
        }
      : record,
  );
  const saved = consent.find((record) => record.batchId === batchId);
  update(
    { consent },
    "Consent logged",
    `${className}: ${saved?.consents ?? 0} of ${saved?.students ?? 0}, notice ${noticeSent ? "sent" : "not sent"}`,
  );
  const token = currentUser()?.token;
  if (saved && token) {
    void api
      .put(
        `/consents/${batchId}`,
        {
          students: saved.students,
          consents: saved.consents,
          noticeSent: saved.noticeSent,
        },
        token,
      )
      .catch(() => undefined);
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePrivacyState(): PrivacyState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => initialState,
  );
}
