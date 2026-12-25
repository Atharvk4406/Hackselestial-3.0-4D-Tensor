// Editable class roster persisted locally for a reliable, cloud-free deployment.
import { useSyncExternalStore } from "react";
import { sampleBatches } from "@/data/batches";
import type { Batch } from "@/data/types";
import { load, save } from "./local-store";
import { api } from "./api";
import { currentUser } from "./auth-store";

const KEY = "edutrack.batches";
let batches = load<Batch[]>(KEY, sampleBatches);
const listeners = new Set<() => void>();
function commit(next: Batch[]) {
  batches = next;
  save(KEY, batches);
  listeners.forEach((listener) => listener());
}
export function upsertBatch(batch: Batch) {
  commit(
    batches.some((item) => item.id === batch.id)
      ? batches.map((item) => (item.id === batch.id ? batch : item))
      : [...batches, batch],
  );
  const token = currentUser()?.token;
  if (token) void api.put(`/batches/${batch.id}`, batch, token).catch(() => undefined);
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function useBatches(): Batch[] {
  return useSyncExternalStore(
    subscribe,
    () => batches,
    () => sampleBatches,
  );
}
