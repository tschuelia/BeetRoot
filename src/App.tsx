import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Toaster, toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import {
  applyCatalogToStore,
  projectSnapshot,
  readLegacyProjects,
  replaceProjectInStore,
  replaceStoreProjects,
} from "@/app/projectStoreSync";
import { useAppPathname } from "@/hooks/useAppPathname";
import { usePlantClipboard } from "@/hooks/usePlantClipboard";
import { useProjectAutosave } from "@/hooks/useProjectAutosave";
import { PlannerCanvas } from "./components/PlannerCanvas";
import { PlantSummaryDialog } from "./components/PlantSummaryDialog";
import { ProjectList } from "./components/ProjectList";
import { api } from "./lib/api";
import { getProjectPath, OVERVIEW_PATH, parseAppRoute } from "./lib/routing";
import { exportProjectToPdf } from "./lib/pdfExport";
import {
  cloneImportedProject,
  exportProjectsToJson,
  getProjectExportFileName,
  getProjectsExportFileName,
  parseProjectsImport,
} from "./lib/projectTransfer";
import {
  selectActiveProject,
  selectCanRedo,
  selectCanUndo,
  usePlannerStore,
} from "./state/plannerStore";
import {FolderUp, Import, Plus} from "lucide-react";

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
  const renameProject = usePlannerStore((state) => state.renameProject);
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

  const [isPlantSummaryOpen, setIsPlantSummaryOpen] = useState(false);
  const lastToastedErrorRef = useRef<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const { pathname, navigate } = useAppPathname();
  const {
    appStatus,
    importableProjects,
    saveStatus,
    setAppStatus,
    setImportableProjects,
    setSaveStatus,
    persistProject,
    loadData,
    syncedSnapshotsRef,
  } = useProjectAutosave({ activeProject });

  const selectedPlant = activeProject
    ? selectedPlantBedId
      ? activeProject.beds
          .find((bed) => bed.id === selectedPlantBedId)
          ?.plants.find((plant) => plant.id === selectedPlantId) ?? null
      : activeProject.unplacedPlants.find((plant) => plant.id === selectedPlantId) ?? null
    : null;

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      try {
        const { catalog } = await loadData();
        applyCatalogToStore(catalog);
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
  }, [loadData, setAppStatus, setSaveStatus]);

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

  usePlantClipboard({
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
  });

  useEffect(() => {
    if (saveStatus !== "error") {
      return;
    }

    toast.error("Speichern fehlgeschlagen", {
      description: "Projekt konnte nicht gespeichert werden.",
    });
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

  const handleOpenProject = (projectId: string) => {
    openProject(projectId);
    navigate(getProjectPath(projectId));
  };

  const handleCloseProject = () => {
    closeProject();
    navigate(OVERVIEW_PATH);
  };

  const handleExportPdf = () => {
    if (!activeProject) {
      return;
    }

    const didOpen = exportProjectToPdf(activeProject);
    if (!didOpen) {
      toast.error("PDF-Export fehlgeschlagen", {
        description: "Das Exportfenster konnte nicht geöffnet werden. Bitte Pop-ups erlauben.",
      });
    }
  };

  const handleExportProject = () => {
    if (!activeProject) {
      return;
    }

    const didExport = exportProjectsToJson([activeProject], getProjectExportFileName(activeProject));
    if (!didExport) {
      toast.error("Export fehlgeschlagen", {
        description: "Die Projektdatei konnte nicht erzeugt werden.",
      });
    }
  };

  const handleExportAllProjects = () => {
    if (projects.length === 0) {
      return;
    }

    const didExport = exportProjectsToJson(projects, getProjectsExportFileName());
    if (!didExport) {
      toast.error("Export fehlgeschlagen", {
        description: "Die Projektdatei konnte nicht erzeugt werden.",
      });
    }
  };

  const handleImportProjects = () => {
    importInputRef.current?.click();
  };

  const handleImportProjectsFromFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    setSaveStatus("saving");

    try {
      const importedProjects = parseProjectsImport(await file.text());

      for (const project of importedProjects) {
        const importedCopy = cloneImportedProject(project);
        const savedProject = await api.createProject(importedCopy);
        replaceProjectInStore(savedProject);
        syncedSnapshotsRef.current[savedProject.id] = projectSnapshot(savedProject);
      }

      setImportableProjects([]);
      setSaveStatus("saved");
      toast.success("Projekte importiert", {
        description: `${importedProjects.length} Projekt(e) wurden importiert.`,
      });
    } catch (error) {
      setSaveStatus("error");
      toast.error("Import fehlgeschlagen", {
        description:
          error instanceof Error ? error.message : "Die Projektdatei konnte nicht importiert werden.",
      });
    }
  };

  if (appStatus === "booting") {
    return (
      <main className="flex min-h-screen flex-col">
        <input
          ref={importInputRef}
          type="file"
          accept="application/json,.json,.beetroot.json"
          className="hidden"
          aria-label="Projektdatei importieren"
          onChange={(event) => void handleImportProjectsFromFile(event)}
        />
        <AppHeader
          activeProject={null}
          onHomeClick={handleCloseProject}
          onCompleteSetup={completeSetup}
          onRenameProject={() => {}}
          onReopenSetup={reopenSetup}
          saveStatus={saveStatus}
        />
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
        <input
          ref={importInputRef}
          type="file"
          accept="application/json,.json,.beetroot.json"
          className="hidden"
          aria-label="Projektdatei importieren"
          onChange={(event) => void handleImportProjectsFromFile(event)}
        />
        <AppHeader
          activeProject={null}
          onHomeClick={handleCloseProject}
          onCompleteSetup={completeSetup}
          onRenameProject={() => {}}
          onReopenSetup={reopenSetup}
          saveStatus={saveStatus}
        />
        <section className="flex-1 p-6">
          <div className="mx-auto mb-6 flex max-w-6xl justify-end gap-2">
            {importableProjects.length > 0 ? (
              <Button variant="outline" type="button" onClick={handleImportLegacyProjects}>
                {importableProjects.length} lokale Projekte importieren
              </Button>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" type="button" onClick={handleImportProjects}>
                <Import />
              </Button>
              <Button
                variant="outline"
                type="button"
                onClick={handleExportAllProjects}
                disabled={projects.length === 0}
              >
                <FolderUp />
              </Button>
              <Button type="button" onClick={() => void handleCreateProject()}>
                <Plus />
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
      <AppHeader
        activeProject={activeProject}
        onHomeClick={handleCloseProject}
        onCompleteSetup={completeSetup}
        onRenameProject={(name) => renameProject(activeProject.id, name)}
        onReopenSetup={reopenSetup}
        saveStatus={saveStatus}
      />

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
          onExportPdf={handleExportPdf}
          onExportProject={handleExportProject}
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
