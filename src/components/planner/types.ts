export interface PlannerContextMenuState {
  kind: "opening" | "bed" | "plant";
  openingId?: string;
  bedId?: string;
  plantId?: string;
  x: number;
  y: number;
}
