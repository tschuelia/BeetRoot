import { useEffect } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PlannerCanvas } from "./components/PlannerCanvas";
import { ProjectList } from "./components/ProjectList";
import { usePlannerStore, selectActiveProject } from "./state/plannerStore";

export default function App() {
  const projects = usePlannerStore((state) => state.projects);
  const activeProject = usePlannerStore(selectActiveProject);
  const selectedBedId = usePlannerStore((state) => state.selectedBedId);
  const selectedOpeningId = usePlannerStore((state) => state.selectedOpeningId);
  const selectedPlantCatalogItemId = usePlannerStore((state) => state.selectedPlantCatalogItemId);
  const tool = usePlannerStore((state) => state.tool);
  const errorMessage = usePlannerStore((state) => state.errorMessage);
  const createProject = usePlannerStore((state) => state.createProject);
  const openProject = usePlannerStore((state) => state.openProject);
  const duplicateProject = usePlannerStore((state) => state.duplicateProject);
  const renameProject = usePlannerStore((state) => state.renameProject);
  const deleteProject = usePlannerStore((state) => state.deleteProject);
  const closeProject = usePlannerStore((state) => state.closeProject);
  const updateBalcony = usePlannerStore((state) => state.updateBalcony);
  const addBed = usePlannerStore((state) => state.addBed);
  const updateBed = usePlannerStore((state) => state.updateBed);
  const removeBed = usePlannerStore((state) => state.removeBed);
  const selectBed = usePlannerStore((state) => state.selectBed);
  const addPlantToBed = usePlannerStore((state) => state.addPlantToBed);
  const removePlant = usePlannerStore((state) => state.removePlant);
  const setSelectedPlantCatalogItemId = usePlannerStore((state) => state.setSelectedPlantCatalogItemId);
  const addOpening = usePlannerStore((state) => state.addOpening);
  const updateOpening = usePlannerStore((state) => state.updateOpening);
  const removeOpening = usePlannerStore((state) => state.removeOpening);
  const selectOpening = usePlannerStore((state) => state.selectOpening);
  const completeSetup = usePlannerStore((state) => state.completeSetup);
  const reopenSetup = usePlannerStore((state) => state.reopenSetup);
  const setTool = usePlannerStore((state) => state.setTool);
  const clearError = usePlannerStore((state) => state.clearError);

  useEffect(() => {
    if (!errorMessage) {
      return;
    }
    const timeout = window.setTimeout(clearError, 3200);
    return () => window.clearTimeout(timeout);
  }, [clearError, errorMessage]);

  if (!activeProject) {
    return (
      <main className="min-h-screen p-6">
        <ProjectList
          projects={projects}
          onCreate={createProject}
          onOpen={openProject}
          onDuplicate={duplicateProject}
          onDelete={deleteProject}
          onRename={renameProject}
        />
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col">
      <header className="flex flex-col gap-3 border-b bg-card px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="truncate text-xl font-semibold tracking-tight">{activeProject.name}</h1>
            <nav aria-label="Project steps" className="flex flex-wrap items-center gap-2 text-sm">
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-md border bg-background px-2.5 py-1 text-left"
                onClick={reopenSetup}
              >
                <Badge
                  className="px-1.5 py-0 text-[11px]"
                  variant={activeProject.isSetupComplete ? "outline" : "default"}
                >
                  1
                </Badge>
                <span className="hidden sm:inline">Balcony</span>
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
                  className="px-1.5 py-0 text-[11px]"
                  variant={activeProject.isSetupComplete ? "default" : "outline"}
                >
                  2
                </Badge>
                <span className="hidden sm:inline">Planning</span>
              </button>
            </nav>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button className="h-8 px-3" variant="outline" type="button" onClick={closeProject}>
            Projects
          </Button>
        </div>
      </header>

      {errorMessage && (
        <div className="border-b px-4 py-3 md:px-6">
          <Alert variant="destructive">
            <AlertTitle>Planner error</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        </div>
      )}

      <div className="min-h-0 flex-1">
        <PlannerCanvas
          project={activeProject}
          selectedBedId={selectedBedId}
          selectedOpeningId={selectedOpeningId}
          selectedPlantCatalogItemId={selectedPlantCatalogItemId}
          tool={tool}
          onSelectBed={selectBed}
          onSelectOpening={selectOpening}
          onAddBed={addBed}
          onRemoveBed={removeBed}
          onUpdateBed={updateBed}
          onUpdateBalcony={updateBalcony}
          onAddOpening={addOpening}
          onRemoveOpening={removeOpening}
          onUpdateOpening={updateOpening}
          onSetTool={setTool}
          onSelectPlant={setSelectedPlantCatalogItemId}
          onCompleteSetup={completeSetup}
          onReopenSetup={reopenSetup}
          onAddPlant={(bedId, xCm, yCm) =>
            selectedPlantCatalogItemId
              ? addPlantToBed(bedId, {
                  catalogItemId: selectedPlantCatalogItemId,
                  xCm,
                  yCm,
                })
              : false
          }
          onRemovePlant={removePlant}
        />
      </div>
    </main>
  );
}
