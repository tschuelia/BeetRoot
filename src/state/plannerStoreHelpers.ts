import type { Project } from "@/types";
import type { PlannerState, ProjectHistory } from "@/state/plannerStore.types";

export const MAX_HISTORY_ENTRIES = 100;

export const timestampProject = (project: Project): Project => ({
  ...project,
  updatedAt: new Date().toISOString(),
});

export const EMPTY_HISTORY: ProjectHistory = {
  past: [],
  future: [],
};

export const normalizeDimension = (value: number) => Math.max(0, Math.round(value));

export const normalizeProject = (project: Project): Project => ({
  ...project,
  unplacedPlants: project.unplacedPlants ?? [],
});

export const resolveSelectedPlant = (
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
    return plant && bed ? { bedId: bed.id, plantId: plant.id } : null;
  }

  const plant = project.unplacedPlants.find((entry) => entry.id === selectedPlantId);
  return plant ? { bedId: null, plantId: plant.id } : null;
};

export const getProjectHistory = (
  state: PlannerState,
  projectId: string | null,
): ProjectHistory => (projectId ? state.projectHistories[projectId] : undefined) ?? EMPTY_HISTORY;

export const projectsMatch = (left: Project, right: Project) =>
  JSON.stringify(left) === JSON.stringify(right);

export const withProjectSnapshot = (
  state: PlannerState,
  project: Project,
): PlannerState["projects"] => state.projects.map((entry) => (entry.id === project.id ? project : entry));

export const clearProjectDraft = (
  historyDrafts: PlannerState["historyDrafts"],
  projectId: string,
) => Object.fromEntries(Object.entries(historyDrafts).filter(([entryProjectId]) => entryProjectId !== projectId));

export const updateActiveProjectState = (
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
    historyDrafts: clearProjectDraft(state.historyDrafts, currentProject.id),
  };
};
