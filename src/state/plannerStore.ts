import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { getPlantCatalogItem, plantCatalog } from "../data/catalog";
import type { Balcony, Bed, Opening, PlannerTool, PlantPlacement, Project } from "../types";
import {
  bedConflicts,
  clampOpening,
  DEFAULT_PLANTING_RADIUS_CM,
  findAvailableBedPosition,
  isPlantInsideBalcony,
  isPlantInsideBed,
} from "../utils/geometry";
import {
  createDefaultBed,
  createDefaultOpening,
  createEmptyProject,
  generateId,
} from "../utils/project";

interface PlannerState {
  projects: Project[];
  activeProjectId: string | null;
  projectHistories: Record<string, ProjectHistory>;
  historyDrafts: Record<string, Project>;
  selectedBedId: string | null;
  selectedOpeningId: string | null;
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
  addPlantToBed: (bedId: string, placement: Omit<PlantPlacement, "id">) => boolean;
  movePlant: (
    sourceBedId: string,
    plantId: string,
    targetBedId: string,
    xCm: number,
    yCm: number,
  ) => boolean;
  removePlant: (bedId: string, plantId: string) => void;
  setSelectedPlantCatalogItemId: (catalogId: string | null) => void;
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

type PersistedPlannerState = Pick<
  PlannerState,
  "projects" | "activeProjectId" | "selectedPlantCatalogItemId"
>;

const STORAGE_KEY = "balcony-garden-planner";
const MAX_HISTORY_ENTRIES = 100;

interface ProjectHistory {
  past: Project[];
  future: Project[];
}

const timestampProject = (project: Project): Project => ({
  ...project,
  updatedAt: new Date().toISOString(),
});

const EMPTY_HISTORY: ProjectHistory = {
  past: [],
  future: [],
};

const storage =
  typeof window === "undefined"
    ? undefined
    : createJSONStorage<PersistedPlannerState>(() => localStorage);

const updateProject = (
  state: PlannerState,
  updater: (project: Project) => Project,
): Partial<PlannerState> => {
  if (!state.activeProjectId) {
    return {};
  }

  return {
    projects: state.projects.map((project) =>
      project.id === state.activeProjectId ? timestampProject(updater(project)) : project,
    ),
  };
};

const normalizeDimension = (value: number) => Math.max(0, Math.round(value));

const getPlantRadiusCm = (catalogItemId: string) =>
  getPlantCatalogItem(catalogItemId)?.plantingRadiusCm ?? DEFAULT_PLANTING_RADIUS_CM;

const getProjectHistory = (state: PlannerState, projectId: string | null): ProjectHistory =>
  (projectId ? state.projectHistories[projectId] : undefined) ?? EMPTY_HISTORY;

const projectsMatch = (left: Project, right: Project) => JSON.stringify(left) === JSON.stringify(right);

const withProjectSnapshot = (state: PlannerState, project: Project): PlannerState["projects"] =>
  state.projects.map((entry) => (entry.id === project.id ? project : entry));

const updateActiveProjectState = (
  state: PlannerState,
  updater: (project: Project) => Project,
  options?: { recordHistory?: boolean },
): Partial<PlannerState> => {
  if (!state.activeProjectId) {
    return {};
  }

  const currentProject = state.projects.find((project) => project.id === state.activeProjectId);
  if (!currentProject) {
    return {};
  }

  const nextProjectState = updater(currentProject);
  if (projectsMatch(nextProjectState, currentProject)) {
    return {};
  }

  const nextProject = timestampProject(nextProjectState);
  const recordHistory = options?.recordHistory ?? true;
  if (!recordHistory) {
    return {
      projects: withProjectSnapshot(state, nextProject),
    };
  }

  const history = getProjectHistory(state, currentProject.id);
  return {
    projects: withProjectSnapshot(state, nextProject),
    projectHistories: {
      ...state.projectHistories,
      [currentProject.id]: {
        past: [...history.past, currentProject].slice(-MAX_HISTORY_ENTRIES),
        future: [],
      },
    },
    historyDrafts: Object.fromEntries(
      Object.entries(state.historyDrafts).filter(([projectId]) => projectId !== currentProject.id),
    ),
  };
};

export const usePlannerStore = create<PlannerState>()(
  persist(
    (set, get) => ({
      projects: [],
      activeProjectId: null,
      projectHistories: {},
      historyDrafts: {},
      selectedBedId: null,
      selectedOpeningId: null,
      selectedPlantCatalogItemId: plantCatalog[0]?.id ?? null,
      tool: "select",
      errorMessage: null,
      createProject: (name) =>
        set((state) => {
          const project = createEmptyProject(name);
          return {
            projects: [...state.projects, project],
            projectHistories: {
              ...state.projectHistories,
              [project.id]: EMPTY_HISTORY,
            },
            activeProjectId: project.id,
            selectedBedId: null,
            selectedOpeningId: null,
            tool: "select",
            errorMessage: null,
          };
        }),
      duplicateProject: (projectId) =>
        set((state) => {
          const source = state.projects.find((project) => project.id === projectId);
          if (!source) {
            return state;
          }

          const duplicate: Project = {
            ...source,
            id: generateId(),
            name: `${source.name} Copy`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            isSetupComplete: false,
            beds: [],
          };

          return {
            projects: [...state.projects, duplicate],
            projectHistories: {
              ...state.projectHistories,
              [duplicate.id]: EMPTY_HISTORY,
            },
            activeProjectId: duplicate.id,
            selectedBedId: null,
            selectedOpeningId: null,
          };
        }),
      renameProject: (projectId, name) =>
        set((state) => ({
          projects: state.projects.map((project) =>
            project.id === projectId
              ? {
                  ...project,
                  name: name.trim() || project.name,
                  updatedAt: new Date().toISOString(),
                }
              : project,
          ),
        })),
      deleteProject: (projectId) =>
        set((state) => {
          const projects = state.projects.filter((project) => project.id !== projectId);
          const activeProjectId =
            state.activeProjectId === projectId ? (projects[0]?.id ?? null) : state.activeProjectId;
          const { [projectId]: _removedHistory, ...projectHistories } = state.projectHistories;
          const { [projectId]: _removedDraft, ...historyDrafts } = state.historyDrafts;
          return {
            projects,
            projectHistories,
            historyDrafts,
            activeProjectId,
            selectedBedId: null,
            selectedOpeningId: null,
          };
        }),
      openProject: (projectId) =>
        set({
          activeProjectId: projectId,
          selectedBedId: null,
          selectedOpeningId: null,
          errorMessage: null,
        }),
      closeProject: () =>
        set({
          activeProjectId: null,
          selectedBedId: null,
          selectedOpeningId: null,
          errorMessage: null,
        }),
      updateBalcony: (updates) =>
        set((state) =>
          updateActiveProjectState(
            state,
            (project) => {
            if (project.isSetupComplete) {
              return project;
            }
            const balcony = {
              widthCm: normalizeDimension(updates.widthCm ?? project.balcony.widthCm),
              depthCm: normalizeDimension(updates.depthCm ?? project.balcony.depthCm),
            };

            return {
              ...project,
              balcony,
              beds: project.beds.filter(
                (bed) =>
                  !bedConflicts(
                    bed,
                    project.beds.filter((entry) => entry.id !== bed.id),
                    balcony,
                    project.openings,
                  ),
              ),
              openings: project.openings.map((opening) => clampOpening(opening, balcony)),
            };
            },
            {
              recordHistory: !state.historyDrafts[state.activeProjectId ?? ""],
            },
          ),
        ),
      addBed: (updates) => {
        const state = get();
        if (!state.activeProjectId) {
          return false;
        }

        const activeProject = state.projects.find(
          (project) => project.id === state.activeProjectId,
        );
        if (!activeProject) {
          return false;
        }

        if (!activeProject.isSetupComplete) {
          set({ errorMessage: "Finish balcony setup before adding beds." });
          return false;
        }

        const defaultBed = createDefaultBed(activeProject.beds.length);
        let candidate: Bed = {
          ...defaultBed,
          ...updates,
          xCm: Math.round(updates?.xCm ?? defaultBed.xCm),
          yCm: Math.round(updates?.yCm ?? defaultBed.yCm),
          widthCm: Math.round(updates?.widthCm ?? defaultBed.widthCm),
          depthCm: Math.round(updates?.depthCm ?? defaultBed.depthCm),
          plants: updates?.plants ?? defaultBed.plants,
        };

        if (
          !updates &&
          bedConflicts(candidate, activeProject.beds, activeProject.balcony, activeProject.openings)
        ) {
          const availablePosition = findAvailableBedPosition(
            candidate,
            activeProject.beds,
            activeProject.balcony,
            activeProject.openings,
          );

          if (availablePosition) {
            candidate = {
              ...candidate,
              ...availablePosition,
            };
          }
        }

        if (
          bedConflicts(candidate, activeProject.beds, activeProject.balcony, activeProject.openings)
        ) {
          set({ errorMessage: "No room for another bed with the current balcony layout." });
          return false;
        }

        set((currentState) => ({
          ...updateActiveProjectState(currentState, (project) => ({
            ...project,
            beds: [...project.beds, candidate],
          })),
          selectedBedId: candidate.id,
          selectedOpeningId: null,
          tool: "select",
          errorMessage: null,
        }));

        return true;
      },
      updateBed: (bedId, updates) => {
        const state = get();
        const project = state.projects.find((entry) => entry.id === state.activeProjectId);
        const existingBed = project?.beds.find((bed) => bed.id === bedId);
        if (!project || !existingBed) {
          return false;
        }

        if (!project.isSetupComplete) {
          set({ errorMessage: "Finish balcony setup before editing beds." });
          return false;
        }

        const candidate: Bed = {
          ...existingBed,
          ...updates,
          xCm: Math.round(updates.xCm ?? existingBed.xCm),
          yCm: Math.round(updates.yCm ?? existingBed.yCm),
          widthCm: Math.round(updates.widthCm ?? existingBed.widthCm),
          depthCm: Math.round(updates.depthCm ?? existingBed.depthCm),
        };

        set((currentState) => ({
          ...updateActiveProjectState(
            currentState,
            (currentProject) => ({
            ...currentProject,
            beds: currentProject.beds.map((bed) => (bed.id === bedId ? candidate : bed)),
            }),
            {
              recordHistory: !currentState.historyDrafts[currentState.activeProjectId ?? ""],
            },
          ),
          errorMessage: null,
        }));

        return true;
      },
      removeBed: (bedId) =>
        set((state) => ({
          ...updateActiveProjectState(state, (project) => ({
            ...project,
            beds: project.beds.filter((bed) => bed.id !== bedId),
          })),
          selectedBedId: state.selectedBedId === bedId ? null : state.selectedBedId,
          errorMessage: null,
        })),
      selectBed: (bedId) =>
        set({
          selectedBedId: bedId,
          selectedOpeningId: null,
        }),
      addPlantToBed: (bedId, placement) => {
        const state = get();
        const project = state.projects.find((entry) => entry.id === state.activeProjectId);
        const bed = project?.beds.find((entry) => entry.id === bedId);

        if (!project || !bed) {
          return false;
        }

        if (!project.isSetupComplete) {
          set({ errorMessage: "Finish balcony setup before placing plants." });
          return false;
        }

        const catalogItem = getPlantCatalogItem(placement.catalogItemId);
        const plantRadiusCm = catalogItem?.plantingRadiusCm ?? DEFAULT_PLANTING_RADIUS_CM;
        if (!isPlantInsideBed(placement, bed, plantRadiusCm)) {
          set({ errorMessage: "Plants must stay inside the selected bed." });
          return false;
        }

        set((currentState) => ({
          ...updateActiveProjectState(currentState, (currentProject) => ({
            ...currentProject,
            beds: currentProject.beds.map((entry) =>
              entry.id === bedId
                ? {
                    ...entry,
                    plants: [...entry.plants, { ...placement, id: generateId() }],
                  }
                : entry,
            ),
          })),
          errorMessage: null,
        }));

        return true;
      },
      movePlant: (sourceBedId, plantId, targetBedId, xCm, yCm) => {
        const state = get();
        const project = state.projects.find((entry) => entry.id === state.activeProjectId);
        const sourceBed = project?.beds.find((entry) => entry.id === sourceBedId);
        const targetBed = project?.beds.find((entry) => entry.id === targetBedId);
        const plant = sourceBed?.plants.find((entry) => entry.id === plantId);

        if (!project || !sourceBed || !targetBed || !plant) {
          return false;
        }

        if (!project.isSetupComplete) {
          set({ errorMessage: "Finish balcony setup before moving plants." });
          return false;
        }

        const catalogItem = getPlantCatalogItem(plant.catalogItemId);
        const plantRadiusCm = catalogItem?.plantingRadiusCm ?? DEFAULT_PLANTING_RADIUS_CM;
        if (!isPlantInsideBalcony({ xCm, yCm }, project.balcony, plantRadiusCm)) {
          set({ errorMessage: "Plants must stay inside the balcony." });
          return false;
        }

        set((currentState) => ({
          ...updateActiveProjectState(
            currentState,
            (currentProject) => ({
            ...currentProject,
            beds: currentProject.beds.map((bed) => {
              if (sourceBedId === targetBedId && bed.id === sourceBedId) {
                return {
                  ...bed,
                  plants: bed.plants.map((entry) =>
                    entry.id === plantId ? { ...entry, xCm, yCm } : entry,
                  ),
                };
              }

              if (bed.id === sourceBedId) {
                return {
                  ...bed,
                  plants: bed.plants.filter((entry) => entry.id !== plantId),
                };
              }

              if (bed.id === targetBedId) {
                return {
                  ...bed,
                  plants: [...bed.plants, { ...plant, xCm, yCm }],
                };
              }

              return bed;
            }),
            }),
            {
              recordHistory: !currentState.historyDrafts[currentState.activeProjectId ?? ""],
            },
          ),
          selectedBedId: targetBedId,
          errorMessage: null,
        }));

        return true;
      },
      removePlant: (bedId, plantId) =>
        set((state) => ({
          ...updateActiveProjectState(state, (project) => ({
            ...project,
            beds: project.beds.map((bed) =>
              bed.id === bedId
                ? {
                    ...bed,
                    plants: bed.plants.filter((plant) => plant.id !== plantId),
                  }
                : bed,
            ),
          })),
        })),
      setSelectedPlantCatalogItemId: (catalogId) =>
        set({
          selectedPlantCatalogItemId: catalogId,
        }),
      addOpening: (updates) =>
        set((state) => {
          if (!state.activeProjectId) {
            return state;
          }

          const activeProject = state.projects.find(
            (project) => project.id === state.activeProjectId,
          );
          if (!activeProject || activeProject.isSetupComplete) {
            return activeProject
              ? { errorMessage: "Balcony setup is locked for this project." }
              : state;
          }

          const opening = {
            ...createDefaultOpening(),
            ...updates,
          };
          return {
            ...updateActiveProjectState(state, (project) => ({
              ...project,
              openings: [...project.openings, clampOpening(opening, project.balcony)],
            })),
            selectedOpeningId: opening.id,
            selectedBedId: null,
            errorMessage: null,
          };
        }),
      updateOpening: (openingId, updates) =>
        set((state) => ({
          ...updateActiveProjectState(
            state,
            (project) => {
            if (project.isSetupComplete) {
              return project;
            }
            const openings = project.openings.map((opening) =>
              opening.id === openingId
                ? clampOpening(
                    {
                      ...opening,
                      ...updates,
                    },
                    project.balcony,
                  )
                : opening,
            );
            return {
              ...project,
              openings,
            };
            },
            {
              recordHistory: !state.historyDrafts[state.activeProjectId ?? ""],
            },
          ),
          errorMessage: null,
        })),
      removeOpening: (openingId) =>
        set((state) => {
          const activeProject = state.projects.find(
            (project) => project.id === state.activeProjectId,
          );
          if (activeProject?.isSetupComplete) {
            return { errorMessage: "Balcony setup is locked for this project." };
          }

          return {
            ...updateActiveProjectState(state, (project) => ({
              ...project,
              openings: project.openings.filter((opening) => opening.id !== openingId),
            })),
            selectedOpeningId:
              state.selectedOpeningId === openingId ? null : state.selectedOpeningId,
          };
        }),
      selectOpening: (openingId) =>
        set({
          selectedOpeningId: openingId,
          selectedBedId: null,
        }),
      completeSetup: () => {
        const state = get();
        const project = state.projects.find((entry) => entry.id === state.activeProjectId);

        if (!project) {
          return false;
        }

        if (project.balcony.widthCm <= 0 || project.balcony.depthCm <= 0) {
          set({
            errorMessage: "Set a balcony width and depth greater than zero before continuing.",
          });
          return false;
        }

        set((currentState) => ({
          ...updateActiveProjectState(currentState, (currentProject) => ({
            ...currentProject,
            isSetupComplete: true,
          })),
          selectedOpeningId: null,
          tool: "select",
          errorMessage: null,
        }));

        return true;
      },
      reopenSetup: () =>
        set((state) => ({
          ...updateActiveProjectState(state, (project) => ({
            ...project,
            isSetupComplete: false,
          })),
          selectedBedId: null,
          selectedOpeningId: null,
          tool: "select",
          errorMessage: null,
        })),
      beginHistoryTransaction: () =>
        set((state) => {
          if (!state.activeProjectId || state.historyDrafts[state.activeProjectId]) {
            return {};
          }

          const project = state.projects.find((entry) => entry.id === state.activeProjectId);
          if (!project) {
            return {};
          }

          return {
            historyDrafts: {
              ...state.historyDrafts,
              [project.id]: project,
            },
          };
        }),
      commitHistoryTransaction: () =>
        set((state) => {
          if (!state.activeProjectId) {
            return {};
          }

          const projectId = state.activeProjectId;
          const draft = state.historyDrafts[projectId];
          const currentProject = state.projects.find((entry) => entry.id === projectId);
          if (!draft || !currentProject) {
            return {};
          }

          const { [projectId]: _draft, ...historyDrafts } = state.historyDrafts;
          if (projectsMatch(draft, currentProject)) {
            return { historyDrafts };
          }

          const history = getProjectHistory(state, projectId);
          return {
            projectHistories: {
              ...state.projectHistories,
              [projectId]: {
                past: [...history.past, draft].slice(-MAX_HISTORY_ENTRIES),
                future: [],
              },
            },
            historyDrafts,
          };
        }),
      undo: () =>
        set((state) => {
          if (!state.activeProjectId) {
            return {};
          }

          const projectId = state.activeProjectId;
          const history = getProjectHistory(state, projectId);
          const previousProject = history.past.at(-1);
          const currentProject = state.projects.find((entry) => entry.id === projectId);
          if (!previousProject || !currentProject) {
            return {};
          }

          return {
            projects: withProjectSnapshot(state, previousProject),
            projectHistories: {
              ...state.projectHistories,
              [projectId]: {
                past: history.past.slice(0, -1),
                future: [currentProject, ...history.future].slice(0, MAX_HISTORY_ENTRIES),
              },
            },
            historyDrafts: Object.fromEntries(
              Object.entries(state.historyDrafts).filter(([entryProjectId]) => entryProjectId !== projectId),
            ),
            selectedBedId:
              previousProject.beds.some((bed) => bed.id === state.selectedBedId)
                ? state.selectedBedId
                : null,
            selectedOpeningId:
              previousProject.openings.some((opening) => opening.id === state.selectedOpeningId)
                ? state.selectedOpeningId
                : null,
            tool: previousProject.isSetupComplete ? state.tool : "select",
            errorMessage: null,
          };
        }),
      redo: () =>
        set((state) => {
          if (!state.activeProjectId) {
            return {};
          }

          const projectId = state.activeProjectId;
          const history = getProjectHistory(state, projectId);
          const nextProject = history.future[0];
          const currentProject = state.projects.find((entry) => entry.id === projectId);
          if (!nextProject || !currentProject) {
            return {};
          }

          return {
            projects: withProjectSnapshot(state, nextProject),
            projectHistories: {
              ...state.projectHistories,
              [projectId]: {
                past: [...history.past, currentProject].slice(-MAX_HISTORY_ENTRIES),
                future: history.future.slice(1),
              },
            },
            historyDrafts: Object.fromEntries(
              Object.entries(state.historyDrafts).filter(([entryProjectId]) => entryProjectId !== projectId),
            ),
            selectedBedId:
              nextProject.beds.some((bed) => bed.id === state.selectedBedId) ? state.selectedBedId : null,
            selectedOpeningId:
              nextProject.openings.some((opening) => opening.id === state.selectedOpeningId)
                ? state.selectedOpeningId
                : null,
            errorMessage: null,
          };
        }),
      setTool: (tool) => {
        const state = get();
        const project = state.projects.find((entry) => entry.id === state.activeProjectId);

        if (!project?.isSetupComplete && tool !== "select") {
          set({ errorMessage: "Beds and plants unlock after balcony setup is complete." });
          return;
        }

        set({
          tool,
          errorMessage: null,
        });
      },
      clearError: () => set({ errorMessage: null }),
    }),
    {
      name: STORAGE_KEY,
      storage,
      partialize: (state) => ({
        projects: state.projects,
        activeProjectId: state.activeProjectId,
        selectedPlantCatalogItemId: state.selectedPlantCatalogItemId,
      }),
    },
  ),
);

export const selectActiveProject = (state: PlannerState) =>
  state.projects.find((project) => project.id === state.activeProjectId) ?? null;

export const selectCanUndo = (state: PlannerState) =>
  getProjectHistory(state, state.activeProjectId).past.length > 0;

export const selectCanRedo = (state: PlannerState) =>
  getProjectHistory(state, state.activeProjectId).future.length > 0;
