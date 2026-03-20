import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle, LoaderCircle, OctagonX } from "lucide-react";
import { Toaster, toast } from "sonner";
import { PlannerCanvas } from "./components/PlannerCanvas";
import { PlantSummaryDialog } from "./components/PlantSummaryDialog";
import { ProjectList } from "./components/ProjectList";
import { setPlantCatalog } from "./data/catalog";
import { api } from "./lib/api";
import { getProjectPath, OVERVIEW_PATH, parseAppRoute } from "./lib/routing";
import {
  selectActiveProject,
  selectCanRedo,
  selectCanUndo,
  usePlannerStore,
} from "./state/plannerStore";
import type { PlantCatalogItem, Project } from "./types";
import { getProjectDisplayName } from "./utils/project";

const LEGACY_STORAGE_KEY = "balcony-garden-planner";

const isEditableTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
};

const normalizeProject = (project: Project): Project => ({
  ...project,
  unplacedPlants: project.unplacedPlants ?? [],
});

const projectSnapshot = (project: Project) => JSON.stringify(normalizeProject(project));

const replaceStoreProjects = (projects: Project[]) => {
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

const replaceProjectInStore = (project: Project) => {
  const current = usePlannerStore.getState();
  const normalized = normalizeProject(project);
  const existing = current.projects.some((entry) => entry.id === normalized.id);
  usePlannerStore.setState({
    projects: existing
      ? current.projects.map((entry) => (entry.id === normalized.id ? normalized : entry))
      : [...current.projects, normalized],
  });
};

const ensureSelectedPlant = (catalog: PlantCatalogItem[]) => {
  const current = usePlannerStore.getState();
  const isValid = catalog.some((item) => item.id === current.selectedPlantCatalogItemId);
  usePlannerStore.setState({
    selectedPlantCatalogItemId: isValid ? current.selectedPlantCatalogItemId : (catalog[0]?.id ?? null),
  });
};

const readLegacyProjects = (): Project[] => {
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

type AppStatus = "booting" | "ready";
type SaveStatus = "idle" | "saving" | "saved" | "error";

export default function App() {
  const projects = usePlannerStore((state) => state.projects);
  const activeProject = usePlannerStore(selectActiveProject);
  const canUndo = usePlannerStore(selectCanUndo);
  const canRedo = usePlannerStore(selectCanRedo);
  const selectedBedId = usePlannerStore((state) => state.selectedBedId);
  const selectedOpeningId = usePlannerStore((state) => state.selectedOpeningId);
  const selectedPlantId = usePlannerStore((state) => state.selectedPlantId);
  const selectedPlantBedId = usePlannerStore((state) => state.selectedPlantBedId);
  const errorMessage = usePlannerStore((state) => state.errorMessage);
  const createProjectLocal = usePlannerStore((state) => state.createProject);
  const openProject = usePlannerStore((state) => state.openProject);
  const duplicateProjectLocal = usePlannerStore((state) => state.duplicateProject);
  const deleteProjectLocal = usePlannerStore((state) => state.deleteProject);
  const closeProject = usePlannerStore((state) => state.closeProject);
  const updateBalcony = usePlannerStore((state) => state.updateBalcony);
  const addBed = usePlannerStore((state) => state.addBed);
  const updateBed = usePlannerStore((state) => state.updateBed);
  const removeBed = usePlannerStore((state) => state.removeBed);
  const selectBed = usePlannerStore((state) => state.selectBed);
  const addUnplacedPlant = usePlannerStore((state) => state.addUnplacedPlant);
  const updateUnplacedPlant = usePlannerStore((state) => state.updateUnplacedPlant);
  const placeUnplacedPlant = usePlannerStore((state) => state.placeUnplacedPlant);
  const removeUnplacedPlant = usePlannerStore((state) => state.removeUnplacedPlant);
  const movePlant = usePlannerStore((state) => state.movePlant);
  const removePlant = usePlannerStore((state) => state.removePlant);
  const selectPlant = usePlannerStore((state) => state.selectPlant);
  const addOpening = usePlannerStore((state) => state.addOpening);
  const updateOpening = usePlannerStore((state) => state.updateOpening);
  const removeOpening = usePlannerStore((state) => state.removeOpening);
  const selectOpening = usePlannerStore((state) => state.selectOpening);
  const completeSetup = usePlannerStore((state) => state.completeSetup);
  const reopenSetup = usePlannerStore((state) => state.reopenSetup);
  const beginHistoryTransaction = usePlannerStore((state) => state.beginHistoryTransaction);
  const commitHistoryTransaction = usePlannerStore((state) => state.commitHistoryTransaction);
  const undo = usePlannerStore((state) => state.undo);
  const redo = usePlannerStore((state) => state.redo);
  const clearError = usePlannerStore((state) => state.clearError);

  const [appStatus, setAppStatus] = useState<AppStatus>("booting");
  const [isPlantSummaryOpen, setIsPlantSummaryOpen] = useState(false);
  const [importableProjects, setImportableProjects] = useState<Project[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [pathname, setPathname] = useState(() =>
    typeof window === "undefined" ? OVERVIEW_PATH : window.location.pathname,
  );
  const lastToastedErrorRef = useRef<string | null>(null);
  const syncedSnapshotsRef = useRef<Record<string, string>>({});
  const autosaveTimeoutRef = useRef<number | null>(null);
  const bootstrappedRef = useRef(false);
  const plantClipboardRef = useRef<{ catalogItemId: string; xCm: number; yCm: number } | null>(null);

  const selectedPlant = activeProject
    ? selectedPlantBedId
      ? activeProject.beds
          .find((bed) => bed.id === selectedPlantBedId)
          ?.plants.find((plant) => plant.id === selectedPlantId) ?? null
      : activeProject.unplacedPlants.find((plant) => plant.id === selectedPlantId) ?? null
    : null;

  const navigate = useCallback((nextPath: string, options?: { replace?: boolean }) => {
    if (typeof window === "undefined") {
      return;
    }

    if (window.location.pathname === nextPath) {
      setPathname(nextPath);
      return;
    }

    if (options?.replace) {
      window.history.replaceState(null, "", nextPath);
    } else {
      window.history.pushState(null, "", nextPath);
    }

    setPathname(nextPath);
  }, []);

  const persistProject = useCallback(async (project: Project) => {
    const currentSnapshot = projectSnapshot(project);
    if (syncedSnapshotsRef.current[project.id] === currentSnapshot) {
      return project;
    }

    setSaveStatus("saving");
    const savedProject =
      syncedSnapshotsRef.current[project.id] === undefined
        ? await api.createProject(project)
        : await api.updateProject(project);
    replaceProjectInStore(savedProject);
    syncedSnapshotsRef.current[savedProject.id] = projectSnapshot(savedProject);
    setSaveStatus("saved");
    return savedProject;
  }, []);

  const loadData = useCallback(async () => {
    const [catalog, projectSummaries] = await Promise.all([api.getCatalog(), api.listProjects()]);
    const fullProjects = await Promise.all(projectSummaries.map((project) => api.getProject(project.id)));
    setPlantCatalog(catalog);
    ensureSelectedPlant(catalog);
    syncedSnapshotsRef.current = Object.fromEntries(
      fullProjects.map((project) => [project.id, projectSnapshot(project)]),
    );
    replaceStoreProjects(fullProjects);
    setImportableProjects(fullProjects.length === 0 ? readLegacyProjects() : []);
    setSaveStatus("idle");
    setAppStatus("ready");
    bootstrappedRef.current = true;
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      try {
        await loadData();
      } catch (error) {
        if (cancelled) {
          return;
        }
        setAppStatus("ready");
        setSaveStatus("error");
        toast.error("Daten konnten nicht geladen werden", {
          description:
            error instanceof Error ? error.message : "Katalog und Projekte konnten nicht geladen werden.",
        });
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [loadData]);

  useEffect(() => {
    if (appStatus !== "ready") {
      return;
    }

    const route = parseAppRoute(pathname);
    if (!route) {
      navigate(OVERVIEW_PATH, { replace: true });
      closeProject();
      return;
    }

    if (route.kind === "overview") {
      if (activeProject) {
        closeProject();
      }
      return;
    }

    const projectExists = projects.some((project) => project.id === route.projectId);
    if (!projectExists) {
      navigate(OVERVIEW_PATH, { replace: true });
      closeProject();
      return;
    }

    if (activeProject?.id !== route.projectId) {
      openProject(route.projectId);
    }
  }, [activeProject, appStatus, closeProject, navigate, openProject, pathname, projects]);

  useEffect(() => {
    if (!errorMessage) {
      lastToastedErrorRef.current = null;
      return;
    }

    if (lastToastedErrorRef.current !== errorMessage) {
      toast.error("Planerfehler", {
        id: "planner-error",
        description: errorMessage,
        duration: 3200,
      });
      lastToastedErrorRef.current = errorMessage;
    }

    const timeout = window.setTimeout(clearError, 3200);
    return () => window.clearTimeout(timeout);
  }, [clearError, errorMessage]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!activeProject || isEditableTarget(event.target) || !(event.metaKey || event.ctrlKey)) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === "z") {
        if (event.shiftKey) {
          if (!canRedo) {
            return;
          }
          event.preventDefault();
          redo();
          return;
        }

        if (!canUndo) {
          return;
        }

        event.preventDefault();
        undo();
        return;
      }

      if (key === "c") {
        if (!selectedPlant) {
          return;
        }

        event.preventDefault();
        plantClipboardRef.current = {
          catalogItemId: selectedPlant.catalogItemId,
          xCm: selectedPlant.xCm,
          yCm: selectedPlant.yCm,
        };
        return;
      }

      if (key === "x") {
        if (!selectedPlant || !selectedPlantId) {
          return;
        }

        event.preventDefault();
        plantClipboardRef.current = {
          catalogItemId: selectedPlant.catalogItemId,
          xCm: selectedPlant.xCm,
          yCm: selectedPlant.yCm,
        };
        if (selectedPlantBedId) {
          removePlant(selectedPlantBedId, selectedPlantId);
        } else {
          removeUnplacedPlant(selectedPlantId);
        }
        return;
      }

      if (key === "v") {
        if (!plantClipboardRef.current) {
          return;
        }

        event.preventDefault();
        const nextPlantId = addUnplacedPlant(
          plantClipboardRef.current.catalogItemId,
          plantClipboardRef.current.xCm + 8,
          plantClipboardRef.current.yCm + 8,
        );
        if (nextPlantId) {
          selectPlant(null, nextPlantId);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    activeProject,
    addUnplacedPlant,
    canRedo,
    canUndo,
    redo,
    removePlant,
    removeUnplacedPlant,
    selectPlant,
    selectedPlant,
    selectedPlantBedId,
    selectedPlantId,
    undo,
  ]);

  useEffect(() => {
    if (!activeProject || !bootstrappedRef.current) {
      return;
    }

    if (autosaveTimeoutRef.current) {
      window.clearTimeout(autosaveTimeoutRef.current);
    }

    autosaveTimeoutRef.current = window.setTimeout(() => {
      void persistProject(activeProject).catch((error: unknown) => {
        setSaveStatus("error");
        const message =
          error instanceof Error ? error.message : "Projekt konnte nicht gespeichert werden.";
        toast.error("Speichern fehlgeschlagen", { description: message });
      });
    }, 700);

    return () => {
      if (autosaveTimeoutRef.current) {
        window.clearTimeout(autosaveTimeoutRef.current);
      }
    };
  }, [activeProject, persistProject]);

  useEffect(() => {
    if (saveStatus !== "saved") {
      return;
    }

    const timeout = window.setTimeout(() => setSaveStatus("idle"), 1600);
    return () => window.clearTimeout(timeout);
  }, [saveStatus]);

  const handleCreateProject = async (name?: string) => {
    createProjectLocal(name);
    const createdProject = selectActiveProject(usePlannerStore.getState());
    if (!createdProject) {
      return;
    }

    navigate(getProjectPath(createdProject.id));

    try {
      const savedProject = await persistProject(createdProject);
      navigate(getProjectPath(savedProject.id), { replace: true });
    } catch (error) {
      toast.error("Projekt konnte nicht erstellt werden", {
        description:
          error instanceof Error ? error.message : "Das neue Projekt wurde nicht gespeichert.",
      });
    }
  };

  const handleDuplicateProject = async (projectId: string) => {
    duplicateProjectLocal(projectId);
    const duplicatedProject = selectActiveProject(usePlannerStore.getState());
    if (!duplicatedProject) {
      return;
    }

    navigate(getProjectPath(duplicatedProject.id));

    try {
      const savedProject = await persistProject(duplicatedProject);
      navigate(getProjectPath(savedProject.id), { replace: true });
    } catch (error) {
      toast.error("Projekt konnte nicht dupliziert werden", {
        description: error instanceof Error ? error.message : "Die Kopie wurde nicht gespeichert.",
      });
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    const isActiveProject = activeProject?.id === projectId;
    deleteProjectLocal(projectId);
    if (isActiveProject) {
      closeProject();
      navigate(OVERVIEW_PATH);
    }
    delete syncedSnapshotsRef.current[projectId];
    try {
      await api.deleteProject(projectId);
    } catch (error) {
      toast.error("Projekt konnte nicht geloescht werden", {
        description:
          error instanceof Error ? error.message : "Das Projekt wurde lokal entfernt, aber nicht auf dem Server.",
      });
    }
  };

  const handleImportLegacyProjects = async () => {
    const localProjects = readLegacyProjects();
    if (localProjects.length === 0) {
      setImportableProjects([]);
      return;
    }

    setSaveStatus("saving");
    try {
      for (const project of localProjects) {
        const savedProject = await api.createProject(project);
        syncedSnapshotsRef.current[savedProject.id] = projectSnapshot(savedProject);
      }
      replaceStoreProjects(localProjects);
      setImportableProjects([]);
      setSaveStatus("saved");
      toast.success("Lokale Projekte importiert", {
        description: `${localProjects.length} Projekt(e) wurden importiert.`,
      });
    } catch (error) {
      setSaveStatus("error");
      toast.error("Import fehlgeschlagen", {
        description: error instanceof Error ? error.message : "Die lokalen Projekte konnten nicht importiert werden.",
      });
    }
  };

  const isOverview = !activeProject;
  const handleOpenProject = (projectId: string) => {
    openProject(projectId);
    navigate(getProjectPath(projectId));
  };

  const handleCloseProject = () => {
    closeProject();
    navigate(OVERVIEW_PATH);
  };

  const sharedHeader = (
    <header className="border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6">
        <h1 className="text-xl font-semibold tracking-tight cursor-pointer" onClick={handleCloseProject}>🫜 BeetRoot</h1>
      </div>
    </header>
  );

  if (appStatus === "booting") {
    return (
      <main className="flex min-h-screen flex-col">
        {sharedHeader}
        <div className="flex flex-1 items-center justify-center p-6">
          <Card className="w-full max-w-md">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              Katalog und Projekte werden geladen...
            </CardContent>
          </Card>
        </div>
        <Toaster position="top-right" richColors />
      </main>
    );
  }

  if (!activeProject) {
    return (
      <main className="flex min-h-screen flex-col">
        {sharedHeader}
        <section className="flex-1 p-6">
          <div className="mx-auto mb-6 flex max-w-6xl justify-end gap-2">
            {importableProjects.length > 0 ? (
              <Button variant="outline" type="button" onClick={handleImportLegacyProjects}>
                {importableProjects.length} lokale Projekte importieren
              </Button>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => void handleCreateProject()}>
                Hinzufügen
              </Button>
            </div>
          </div>
          <ProjectList
            projects={projects}
            onOpen={handleOpenProject}
            onDuplicate={(projectId) => void handleDuplicateProject(projectId)}
            onDelete={(projectId) => void handleDeleteProject(projectId)}
          />
        </section>
        <Toaster position="top-right" richColors />
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col">
      <header className="border-b bg-card/95 backdrop-blur">
        <div className="flex flex-col gap-4 px-4 py-3 md:px-6">
          <div className="flex items-center justify-between gap-4">
            <h1
              className="cursor-pointer text-xl font-semibold tracking-tight"
              onClick={handleCloseProject}
            >
              🫜 BeetRoot
            </h1>
          </div>
          <div className="flex flex-col gap-2 border-t pt-3">
            <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex min-w-0 items-center gap-2">
                <h2 className="truncate text-3xl font-semibold tracking-tight">
                  {getProjectDisplayName(activeProject)}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {saveStatus === "saving" ? (
                    <LoaderCircle size={12} className="animate-spin" />
                  ) : saveStatus === "saved" ? (
                    <CheckCircle size={12} />
                  ) : saveStatus === "error" ? (
                    <OctagonX size={12} />
                  ) : (
                    <CheckCircle size={12} />
                  )}
                </p>
              </div>
              <nav
                aria-label="Projektschritte"
                className="flex flex-wrap items-center gap-2 text-sm xl:justify-end"
              >
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-md border bg-background px-2.5 py-1 text-left"
                  onClick={reopenSetup}
                >
                  <Badge
                    className="px-1.5 py-0"
                    variant={activeProject.isSetupComplete ? "outline" : "default"}
                  >
                    1
                  </Badge>
                  <span className="hidden sm:inline">Balkon einrichten</span>
                </button>
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-md border bg-background px-2.5 py-1 text-left"
                  onClick={() => {
                    if (!activeProject.isSetupComplete) {
                      completeSetup();
                    }
                  }}
                >
                  <Badge
                    className="px-1.5 py-0"
                    variant={activeProject.isSetupComplete ? "default" : "outline"}
                  >
                    2
                  </Badge>
                  <span className="hidden sm:inline">Beete planen</span>
                </button>
              </nav>
            </div>
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1">
        <PlannerCanvas
          project={activeProject}
          selectedBedId={selectedBedId}
          selectedOpeningId={selectedOpeningId}
          selectedPlantId={selectedPlantId}
          selectedPlantBedId={selectedPlantBedId}
          onSelectBed={selectBed}
          onSelectOpening={selectOpening}
          onSelectPlant={selectPlant}
          onAddBed={addBed}
          onRemoveBed={removeBed}
          onUpdateBed={updateBed}
          onUpdateBalcony={updateBalcony}
          onAddOpening={addOpening}
          onRemoveOpening={removeOpening}
          onUpdateOpening={updateOpening}
          onBeginHistoryTransaction={beginHistoryTransaction}
          onCommitHistoryTransaction={commitHistoryTransaction}
          onCompleteSetup={completeSetup}
          onOpenPlantSummary={() => setIsPlantSummaryOpen(true)}
          onUndo={undo}
          onRedo={redo}
          canUndo={canUndo}
          canRedo={canRedo}
          onAddUnplacedPlant={addUnplacedPlant}
          onUpdateUnplacedPlant={updateUnplacedPlant}
          onPlaceUnplacedPlant={placeUnplacedPlant}
          onRemoveUnplacedPlant={removeUnplacedPlant}
          onMovePlant={movePlant}
          onRemovePlant={removePlant}
        />
      </div>

      {activeProject ? (
        <PlantSummaryDialog
          open={isPlantSummaryOpen}
          onOpenChange={setIsPlantSummaryOpen}
          project={activeProject}
        />
      ) : null}
      <Toaster position="top-right" richColors />
    </main>
  );
}
