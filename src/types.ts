export type WallSide = "top" | "right" | "bottom" | "left";
export type OpeningKind = "door" | "window";
export type PlannerTool = "select" | "bed" | "plant";

export interface Balcony {
  widthCm: number;
  depthCm: number;
}

export interface PlantCatalogItem {
  id: string;
  name: string;
  category: "fruit" | "vegetable" | "herb";
  emoji: string | null;
  color: string;
  plantingRadiusCm: number;
  goodPartners?: string[];
  badPartners?: string[];
}

export interface PlantPlacement {
  id: string;
  catalogItemId: string;
  xCm: number;
  yCm: number;
}

export interface Bed {
  id: string;
  name: string;
  xCm: number;
  yCm: number;
  widthCm: number;
  depthCm: number;
  plants: PlantPlacement[];
}

export interface Opening {
  id: string;
  kind: OpeningKind;
  wall: WallSide;
  offsetCm: number;
  widthCm: number;
  clearanceDepthCm: number;
}

export interface Project {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  isSetupComplete: boolean;
  balcony: Balcony;
  beds: Bed[];
  unplacedPlants: PlantPlacement[];
  openings: Opening[];
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
