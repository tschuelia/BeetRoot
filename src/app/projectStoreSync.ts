import { setPlantCatalog } from "@/data/catalog";
import { usePlannerStore } from "@/state/plannerStore";
import type { PlantCatalogItem, Project } from "@/types";

const LEGACY_STORAGE_KEY = "balcony-garden-planner";

export const normalizeProject = (project: Project): Project => ({
  ...project,
  unplacedPlants: project.unplacedPlants ?? [],
});

export const projectSnapshot = (project: Project) => JSON.stringify(normalizeProject(project));

export const replaceStoreProjects = (projects: Project[]) => {
  const normalizedProjects = projects.map(normalizeProject);
  const current = usePlannerStore.getState();
  const activeProjectId = normalizedProjects.some((project) => project.id === current.activeProjectId)
    ? current.activeProjectId
    : null;

  usePlannerStore.setState({
    projects: normalizedProjects,
    activeProjectId,
    projectHistories: {},
    historyDrafts: {},
    selectedBedId: null,
    selectedOpeningId: null,
    selectedPlantId: null,
    selectedPlantBedId: null,
    tool: "select",
    errorMessage: null,
  });
};

export const replaceProjectInStore = (project: Project) => {
  const current = usePlannerStore.getState();
  const normalizedProject = normalizeProject(project);
  const existing = current.projects.some((entry) => entry.id === normalizedProject.id);

  usePlannerStore.setState({
    projects: existing
      ? current.projects.map((entry) =>
          entry.id === normalizedProject.id ? normalizedProject : entry,
        )
      : [...current.projects, normalizedProject],
  });
};

export const applyCatalogToStore = (catalog: PlantCatalogItem[]) => {
  setPlantCatalog(catalog);
  const current = usePlannerStore.getState();
  const isSelectedPlantValid = catalog.some(
    (item) => item.id === current.selectedPlantCatalogItemId,
  );

  usePlannerStore.setState({
    selectedPlantCatalogItemId: isSelectedPlantValid
      ? current.selectedPlantCatalogItemId
      : (catalog[0]?.id ?? null),
  });
};

export const readLegacyProjects = (): Project[] => {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw) as { state?: { projects?: Project[] } };
    return (parsed.state?.projects ?? []).map(normalizeProject);
  } catch {
    return [];
  }
};
