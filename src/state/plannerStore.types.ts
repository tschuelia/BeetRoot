import type { Balcony, Bed, Opening, PlannerTool, Project } from "@/types";

export interface ProjectHistory {
  past: Project[];
  future: Project[];
}

export interface PlannerState {
  projects: Project[];
  activeProjectId: string | null;
  projectHistories: Record<string, ProjectHistory>;
  historyDrafts: Record<string, Project>;
  selectedBedId: string | null;
  selectedOpeningId: string | null;
  selectedPlantId: string | null;
  selectedPlantBedId: string | null;
  selectedPlantCatalogItemId: string | null;
  tool: PlannerTool;
  errorMessage: string | null;
  createProject: (name?: string) => void;
  duplicateProject: (projectId: string) => void;
  renameProject: (projectId: string, name: string) => void;
  deleteProject: (projectId: string) => void;
  openProject: (projectId: string) => void;
  closeProject: () => void;
  updateBalcony: (updates: Partial<Balcony>) => void;
  addBed: (updates?: Partial<Bed>) => boolean;
  updateBed: (bedId: string, updates: Partial<Bed>) => boolean;
  removeBed: (bedId: string) => void;
  selectBed: (bedId: string | null) => void;
  addUnplacedPlant: (catalogItemId: string, xCm: number, yCm: number) => string | null;
  updateUnplacedPlant: (plantId: string, xCm: number, yCm: number) => boolean;
  placeUnplacedPlant: (plantId: string, bedId: string, xCm: number, yCm: number) => boolean;
  removeUnplacedPlant: (plantId: string) => void;
  movePlant: (
    sourceBedId: string,
    plantId: string,
    targetBedId: string,
    xCm: number,
    yCm: number,
  ) => boolean;
  removePlant: (bedId: string, plantId: string) => void;
  selectPlant: (bedId: string | null, plantId: string | null) => void;
  setSelectedPlantCatalogItemId: (catalogItemId: string | null) => void;
  addOpening: (updates?: Partial<Opening>) => void;
  updateOpening: (openingId: string, updates: Partial<Opening>) => void;
  removeOpening: (openingId: string) => void;
  selectOpening: (openingId: string | null) => void;
  completeSetup: () => boolean;
  reopenSetup: () => void;
  beginHistoryTransaction: () => void;
  commitHistoryTransaction: () => void;
  undo: () => void;
  redo: () => void;
  setTool: (tool: PlannerTool) => void;
  clearError: () => void;
}

export type PersistedPlannerState = Pick<
  PlannerState,
  "projects" | "activeProjectId" | "selectedPlantCatalogItemId"
>;
