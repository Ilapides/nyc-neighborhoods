import type { ProgressState } from "../learning/progress";

/**
 * Storage abstraction for player progress (ADR 0006). MVP ships a
 * localStorage-backed implementation in apps/web; a future cloud-sync
 * implementation can satisfy the same interface without touching game
 * code.
 */
export interface ProgressStore {
  load(): ProgressState;
  save(state: ProgressState): void;
}
