import { beforeEach, describe, expect, it } from "vitest";
import {
  ASSET_CLASSES,
  STORAGE_KEY,
  clearStateFromStorage,
  createDemoState,
  createEmptyState,
  loadStateFromStorage,
  saveStateToStorage,
} from "@/lib/store";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe("Pakka localStorage store", () => {
  let storage: Storage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  it("creates an empty state with defaults", () => {
    const empty = createEmptyState();
    expect(empty.profile).toBeNull();
    expect(empty.goals).toEqual([]);
    expect(empty.planVersions).toEqual([]);
    expect(empty.activityLog).toEqual([]);
    expect(empty.language).toBe("en");
    expect(empty.currentMonth).toMatch(/^\d{4}-\d{2}$/);
  });

  it("creates a valid demo state with allowed asset classes summing to 100%", () => {
    const demo = createDemoState();
    expect(demo.profile).not.toBeNull();
    expect(demo.goals.length).toBeGreaterThan(0);
    expect(demo.planVersions.length).toBeGreaterThan(0);
    expect(demo.activityLog.length).toBeGreaterThan(0);

    for (const goal of demo.goals) {
      expect(goal.horizonMonths).toBeGreaterThanOrEqual(6);
      expect(goal.horizonMonths).toBeLessThanOrEqual(36);
      const keys = Object.keys(goal.allocation).sort();
      expect(keys).toEqual([...ASSET_CLASSES].sort());
      const total = ASSET_CLASSES.reduce((sum, k) => sum + goal.allocation[k], 0);
      expect(total).toBe(100);
    }
  });

  it("persists, reloads, and clears state cleanly", () => {
    const demo = createDemoState();
    saveStateToStorage(demo, storage);
    const loaded = loadStateFromStorage(storage);
    expect(loaded).toEqual(demo);

    clearStateFromStorage(storage);
    const afterClear = loadStateFromStorage(storage);
    expect(afterClear.profile).toBeNull();
    expect(afterClear.goals).toEqual([]);
  });

  it("falls back to empty state on corrupt JSON", () => {
    storage.setItem(STORAGE_KEY, "{not-json");
    const loaded = loadStateFromStorage(storage);
    expect(loaded).toEqual(createEmptyState());
  });
});
