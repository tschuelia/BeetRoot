import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { getPlantCatalogItem } from "../data/catalog";
import type { Balcony, Bed, Opening, PlannerTool, PlantPlacement, Project } from "../types";
import {
  bedConflicts,
  clampOpening,
  DEFAULT_PLANTING_RADIUS_CM,
  findAvailableBedPosition,
  findAvailablePlantPosition,
  isPlantInsideBed,
} from "../utils/geometry";
import {
  createDefaultBed,
  createDefaultOpening,
  createEmptyProject,
  generateId,
  getProjectDisplayName,
} from "../utils/project";

interface PlannerState {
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

const normalizeDimension = (value: number) => Math.max(0, Math.round(value));

const getPlantRadiusCm = (catalogItemId: string) =>
  getPlantCatalogItem(catalogItemId)?.plantingRadiusCm ?? DEFAULT_PLANTING_RADIUS_CM;

const normalizeProject = (project: Project): Project => ({
  ...project,
  unplacedPlants: project.unplacedPlants ?? [],
});

const resolveSelectedPlant = (
  project: Project,
  selectedPlantBedId: string | null,
  selectedPlantId: string | null,
) => {
  if (!selectedPlantId) {
    return null;
  }

  if (selectedPlantBedId) {
    const bed = project.beds.find((entry) => entry.id === selectedPlantBedId);
    const plant = bed?.plants.find((entry) => entry.id === selectedPlantId);
    return plant ? { bedId: bed!.id, plantId: plant.id } : null;
  }

  const plant = project.unplacedPlants.find((entry) => entry.id === selectedPlantId);
  return plant ? { bedId: null, plantId: plant.id } : null;
};

const getProjectHistory = (state: PlannerState, projectId: string | null): ProjectHistory =>
  (projectId ? state.projectHistories[projectId] : undefined) ?? EMPTY_HISTORY;

const projectsMatch = (left: Project, right: Project) =>
  JSON.stringify(left) === JSON.stringify(right);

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

  const nextProjectState = updater(normalizeProject(currentProject));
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
      selectedPlantId: null,
      selectedPlantBedId: null,
      selectedPlantCatalogItemId: null,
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
            selectedPlantId: null,
            selectedPlantBedId: null,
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
            name: `${getProjectDisplayName(source)} Kopie`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            isSetupComplete: false,
            beds: [],
            unplacedPlants: [],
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
            selectedPlantId: null,
            selectedPlantBedId: null,
            tool: "select",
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
          const projectHistories = { ...state.projectHistories };
          const historyDrafts = { ...state.historyDrafts };
          delete projectHistories[projectId];
          delete historyDrafts[projectId];
          return {
            projects,
            projectHistories,
            historyDrafts,
            activeProjectId,
            selectedBedId: null,
            selectedOpeningId: null,
            selectedPlantId: null,
            selectedPlantBedId: null,
          };
        }),
      openProject: (projectId) =>
        set({
          activeProjectId: projectId,
          selectedBedId: null,
          selectedOpeningId: null,
          selectedPlantId: null,
          selectedPlantBedId: null,
          tool: "select",
          errorMessage: null,
        }),
      closeProject: () =>
        set({
          activeProjectId: null,
          selectedBedId: null,
          selectedOpeningId: null,
          selectedPlantId: null,
          selectedPlantBedId: null,
          tool: "select",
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
          set({ errorMessage: "Schließe zuerst die Balkoneinrichtung ab, bevor du Beete hinzufügst." });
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
          set({ errorMessage: "Mit dem aktuellen Balkonlayout ist kein Platz für ein weiteres Beet." });
          return false;
        }

        set((currentState) => ({
          ...updateActiveProjectState(currentState, (project) => ({
            ...project,
            beds: [...project.beds, candidate],
          })),
          selectedBedId: candidate.id,
          selectedOpeningId: null,
          selectedPlantId: null,
          selectedPlantBedId: null,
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
          set({ errorMessage: "Schließe zuerst die Balkoneinrichtung ab, bevor du Beete bearbeitest." });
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

        if (
          bedConflicts(
            candidate,
            project.beds.filter((bed) => bed.id !== bedId),
            project.balcony,
            project.openings,
          )
        ) {
          set({
            errorMessage:
              "Beete müssen innerhalb des Balkons bleiben, außer es sind 20-cm-Balkonkästen an einer Wand ohne Öffnungen.",
          });
          return false;
        }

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
          selectedPlantId: null,
          selectedPlantBedId: null,
        }),
      addUnplacedPlant: (catalogItemId, xCm, yCm) => {
        const state = get();
        const project = state.projects.find((entry) => entry.id === state.activeProjectId);

        if (!project) {
          return null;
        }

        if (!project.isSetupComplete) {
          set({ errorMessage: "Schließe zuerst die Balkoneinrichtung ab, bevor du Pflanzen platzierst." });
          return null;
        }

        const plant: PlantPlacement = {
          id: generateId(),
          catalogItemId,
          xCm,
          yCm,
        };

        set((currentState) => ({
          ...updateActiveProjectState(currentState, (currentProject) => ({
            ...currentProject,
            unplacedPlants: [...currentProject.unplacedPlants, plant],
          })),
          errorMessage: null,
        }));

        return plant.id;
      },
      updateUnplacedPlant: (plantId, xCm, yCm) => {
        const state = get();
        const project = state.projects.find((entry) => entry.id === state.activeProjectId);
        if (!project?.unplacedPlants.some((plant) => plant.id === plantId)) {
          return false;
        }

        set((currentState) => ({
          ...updateActiveProjectState(
            currentState,
            (currentProject) => ({
              ...currentProject,
              unplacedPlants: currentProject.unplacedPlants.map((plant) =>
                plant.id === plantId ? { ...plant, xCm, yCm } : plant,
              ),
            }),
            {
              recordHistory: !currentState.historyDrafts[currentState.activeProjectId ?? ""],
            },
          ),
          errorMessage: null,
        }));

        return true;
      },
      placeUnplacedPlant: (plantId, bedId, xCm, yCm) => {
        const state = get();
        const project = state.projects.find((entry) => entry.id === state.activeProjectId);
        const bed = project?.beds.find((entry) => entry.id === bedId);
        const plant = project?.unplacedPlants.find((entry) => entry.id === plantId);

        if (!project || !bed || !plant) {
          return false;
        }

        const plantRadiusCm = getPlantRadiusCm(plant.catalogItemId);
        const placement = { xCm, yCm };
        if (!isPlantInsideBed(placement, bed, plantRadiusCm)) {
          set({ errorMessage: "Pflanzen müssen innerhalb des ausgewählten Beets bleiben." });
          return false;
        }

        const resolvedPlacement = findAvailablePlantPosition(
          placement,
          bed,
          plantRadiusCm,
          bed.plants,
          getPlantRadiusCm,
        );
        if (!resolvedPlacement) {
          set({ errorMessage: "In diesem Beet ist kein Platz für eine weitere Pflanze." });
          return false;
        }

        set((currentState) => ({
          ...updateActiveProjectState(
            currentState,
            (currentProject) => ({
              ...currentProject,
              unplacedPlants: currentProject.unplacedPlants.filter((entry) => entry.id !== plantId),
              beds: currentProject.beds.map((entry) =>
                entry.id === bedId
                  ? {
                      ...entry,
                      plants: [
                        ...entry.plants,
                        {
                          ...plant,
                          ...resolvedPlacement,
                        },
                      ],
                    }
                  : entry,
              ),
            }),
            {
              recordHistory: !currentState.historyDrafts[currentState.activeProjectId ?? ""],
            },
          ),
          errorMessage: null,
        }));

        return true;
      },
      removeUnplacedPlant: (plantId) =>
        set((state) => ({
          ...updateActiveProjectState(state, (project) => ({
            ...project,
            unplacedPlants: project.unplacedPlants.filter((plant) => plant.id !== plantId),
          })),
          selectedPlantId: state.selectedPlantId === plantId ? null : state.selectedPlantId,
          selectedPlantBedId:
            state.selectedPlantId === plantId ? null : state.selectedPlantBedId,
        })),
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
          set({ errorMessage: "Schließe zuerst die Balkoneinrichtung ab, bevor du Pflanzen verschiebst." });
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
          selectedPlantId: plantId,
          selectedPlantBedId: targetBedId,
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
          selectedPlantId: state.selectedPlantId === plantId ? null : state.selectedPlantId,
          selectedPlantBedId:
            state.selectedPlantId === plantId ? null : state.selectedPlantBedId,
        })),
      selectPlant: (bedId, plantId) =>
        set({
          selectedPlantId: plantId,
          selectedPlantBedId: bedId,
          selectedBedId: bedId,
          selectedOpeningId: null,
        }),
      setSelectedPlantCatalogItemId: (catalogItemId) =>
        set({
          selectedPlantCatalogItemId: catalogItemId,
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
              ? { errorMessage: "Die Balkoneinrichtung ist für dieses Projekt gesperrt." }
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
            selectedPlantId: null,
            selectedPlantBedId: null,
            tool: "select",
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
            return { errorMessage: "Die Balkoneinrichtung ist für dieses Projekt gesperrt." };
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
          selectedPlantId: null,
          selectedPlantBedId: null,
        }),
      completeSetup: () => {
        const state = get();
        const project = state.projects.find((entry) => entry.id === state.activeProjectId);

        if (!project) {
          return false;
        }

        if (project.balcony.widthCm <= 0 || project.balcony.depthCm <= 0) {
          set({
            errorMessage: "Lege vor dem Fortfahren eine Balkonbreite und -tiefe größer als null fest.",
          });
          return false;
        }

        set((currentState) => ({
          ...updateActiveProjectState(currentState, (currentProject) => ({
            ...currentProject,
            isSetupComplete: true,
          })),
          selectedOpeningId: null,
          selectedPlantId: null,
          selectedPlantBedId: null,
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
          selectedPlantId: null,
          selectedPlantBedId: null,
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

          const selectedPlant = resolveSelectedPlant(
            previousProject,
            state.selectedPlantBedId,
            state.selectedPlantId,
          );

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
              Object.entries(state.historyDrafts).filter(
                ([entryProjectId]) => entryProjectId !== projectId,
              ),
            ),
            selectedBedId: previousProject.beds.some((bed) => bed.id === state.selectedBedId)
              ? state.selectedBedId
              : null,
            selectedOpeningId: previousProject.openings.some(
              (opening) => opening.id === state.selectedOpeningId,
            )
              ? state.selectedOpeningId
              : null,
            selectedPlantId: selectedPlant?.plantId ?? null,
            selectedPlantBedId: selectedPlant?.bedId ?? null,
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

          const selectedPlant = resolveSelectedPlant(
            nextProject,
            state.selectedPlantBedId,
            state.selectedPlantId,
          );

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
              Object.entries(state.historyDrafts).filter(
                ([entryProjectId]) => entryProjectId !== projectId,
              ),
            ),
            selectedBedId: nextProject.beds.some((bed) => bed.id === state.selectedBedId)
              ? state.selectedBedId
              : null,
            selectedOpeningId: nextProject.openings.some(
              (opening) => opening.id === state.selectedOpeningId,
            )
              ? state.selectedOpeningId
              : null,
            selectedPlantId: selectedPlant?.plantId ?? null,
            selectedPlantBedId: selectedPlant?.bedId ?? null,
            tool: nextProject.isSetupComplete ? state.tool : "select",
            errorMessage: null,
          };
        }),
      setTool: (tool) => {
        const state = get();
        const project = state.projects.find((entry) => entry.id === state.activeProjectId);

        if (!project?.isSetupComplete && tool !== "select") {
          set({
            errorMessage:
              "Beete und Pflanzen werden erst nach abgeschlossener Balkoneinrichtung freigeschaltet.",
          });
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
      merge: (persistedState, currentState) => {
        const mergedState = {
          ...currentState,
          ...(persistedState as Partial<PersistedPlannerState>),
        };

        return {
          ...mergedState,
          projects: (mergedState.projects ?? []).map(normalizeProject),
        };
      },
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
