export type FloorTableState = "free" | "taken" | "small";

type PlanTable = { id: string; name: string; capacity: number; area: string };

// every active table is drawn, so a guest can see why one cannot be picked
export function floorTables(tables: PlanTable[], freeIds: Set<string>, partySize: number) {
  return tables.map((table) => {
    const state: FloorTableState = table.capacity < partySize ? "small" : freeIds.has(table.id) ? "free" : "taken";
    return { ...table, state };
  });
}
