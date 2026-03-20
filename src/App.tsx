import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PlantLegendMarker } from "./components/PlantMarker";
import { getPlantCatalogItem } from "./data/catalog";
import { PlannerCanvas } from "./components/PlannerCanvas";
import { ProjectList } from "./components/ProjectList";
import {
  selectActiveProject,
  selectCanRedo,
  selectCanUndo,
  usePlannerStore,
} from "./state/plannerStore";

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

export default function App() {
  const projects = usePlannerStore((state) => state.projects);
  const activeProject = usePlannerStore(selectActiveProject);
  const canUndo = usePlannerStore(selectCanUndo);
  const canRedo = usePlannerStore(selectCanRedo);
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
  const movePlant = usePlannerStore((state) => state.movePlant);
  const removePlant = usePlannerStore((state) => state.removePlant);
  const setSelectedPlantCatalogItemId = usePlannerStore(
    (state) => state.setSelectedPlantCatalogItemId,
  );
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
  const setTool = usePlannerStore((state) => state.setTool);
  const clearError = usePlannerStore((state) => state.clearError);
  const [isPlantSummaryOpen, setIsPlantSummaryOpen] = useState(false);

  const plantingPlanSummary = (() => {
    if (!activeProject?.id) {
      return [];
    }

    const currentProject = projects.find((project) => project.id === activeProject.id);
    if (!currentProject) {
      return [];
    }

    return currentProject.beds
      .map((bed) => {
        const counts = new Map<string, number>();
        for (const plant of bed.plants) {
          counts.set(plant.catalogItemId, (counts.get(plant.catalogItemId) ?? 0) + 1);
        }

        const plants = Array.from(counts.entries())
          .map(([catalogItemId, count]) => ({
            item: getPlantCatalogItem(catalogItemId),
            count,
            catalogItemId,
          }))
          .sort((left, right) => {
            const leftName = left.item?.name ?? left.catalogItemId;
            const rightName = right.item?.name ?? right.catalogItemId;
            return leftName.localeCompare(rightName);
          });

        return {
          bedId: bed.id,
          bedName: bed.name,
          totalCount: bed.plants.length,
          plants,
        };
      })
      .filter((bed) => bed.totalCount > 0);
  })();

  const buySummary = (() => {
    if (!activeProject?.id) {
      return [];
    }

    const currentProject = projects.find((project) => project.id === activeProject.id);
    if (!currentProject) {
      return [];
    }

    const counts = new Map<string, number>();
    for (const bed of currentProject.beds) {
      for (const plant of bed.plants) {
        counts.set(plant.catalogItemId, (counts.get(plant.catalogItemId) ?? 0) + 1);
      }
    }

    return Array.from(counts.entries())
      .map(([catalogItemId, count]) => ({
        item: getPlantCatalogItem(catalogItemId),
        count,
        catalogItemId,
      }))
      .sort((left, right) => {
        const leftName = left.item?.name ?? left.catalogItemId;
        const rightName = right.item?.name ?? right.catalogItemId;
        return leftName.localeCompare(rightName);
      });
  })();

  const totalPlantCount = buySummary.reduce((total, entry) => total + entry.count, 0);

  useEffect(() => {
    if (!errorMessage) {
      return;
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
      if (key !== "z") {
        return;
      }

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
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeProject, canRedo, canUndo, redo, undo]);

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
                <span className="hidden sm:inline">Setup Balcony</span>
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
                <span className="hidden sm:inline">Planning Beds</span>
              </button>
            </nav>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            className="h-8 px-3"
            variant="outline"
            type="button"
            onClick={undo}
            disabled={!canUndo}
          >
            Undo
          </Button>
          <Button
            className="h-8 px-3"
            variant="outline"
            type="button"
            onClick={redo}
            disabled={!canRedo}
          >
            Redo
          </Button>
          {activeProject.isSetupComplete ? (
            <Button
              className="h-8 px-3"
              variant="outline"
              type="button"
              onClick={() => setIsPlantSummaryOpen(true)}
            >
              Plant summary
            </Button>
          ) : null}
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
          onBeginHistoryTransaction={beginHistoryTransaction}
          onCommitHistoryTransaction={commitHistoryTransaction}
          onSetTool={setTool}
          onSelectPlant={setSelectedPlantCatalogItemId}
          onCompleteSetup={completeSetup}
          onAddPlant={(bedId, xCm, yCm) =>
            selectedPlantCatalogItemId
              ? addPlantToBed(bedId, {
                  catalogItemId: selectedPlantCatalogItemId,
                  xCm,
                  yCm,
                })
              : false
          }
          onMovePlant={movePlant}
          onRemovePlant={removePlant}
        />
      </div>

      <Dialog open={isPlantSummaryOpen} onOpenChange={setIsPlantSummaryOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Plant summary</DialogTitle>
            <DialogDescription>
              {totalPlantCount} {totalPlantCount === 1 ? "plant" : "plants"} placed
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            {plantingPlanSummary.length > 0 ? (
              <>
                <section className="space-y-2">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold">What do I need to plant where</h3>
                    <p className="text-sm text-muted-foreground">
                      Counts grouped by bed, plus a total for each bed.
                    </p>
                  </div>
                  <div className="space-y-3">
                    {plantingPlanSummary.map((bed) => (
                      <div key={bed.bedId} className="rounded-lg border p-3">
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <span className="text-sm font-medium">{bed.bedName}</span>
                          <Badge variant="secondary">
                            {bed.totalCount} {bed.totalCount === 1 ? "plant" : "plants"}
                          </Badge>
                        </div>
                        <div className="space-y-2">
                          {bed.plants.map((entry) => (
                            <div
                              key={`${bed.bedId}-${entry.catalogItemId}`}
                              className="flex items-center justify-between rounded-lg border px-3 py-2"
                            >
                              <div className="flex items-center gap-2">
                                {entry.item ? <PlantLegendMarker item={entry.item} /> : null}
                                <span className="text-sm font-medium">
                                  {entry.item?.name ?? entry.catalogItemId}
                                </span>
                              </div>
                              <Badge variant="secondary">{entry.count}</Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="space-y-2">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold">What do I need to buy</h3>
                    <p className="text-sm text-muted-foreground">
                      Total counts across all beds.
                    </p>
                  </div>
                  <div className="space-y-2">
                    {buySummary.map((entry) => (
                      <div
                        key={entry.catalogItemId}
                        className="flex items-center justify-between rounded-lg border px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          {entry.item ? <PlantLegendMarker item={entry.item} /> : null}
                          <span className="text-sm font-medium">
                            {entry.item?.name ?? entry.catalogItemId}
                          </span>
                        </div>
                        <Badge variant="secondary">{entry.count}</Badge>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No plants placed yet.</p>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => setIsPlantSummaryOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
