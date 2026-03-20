import { Button } from "@/components/ui/button";
import { RotateCcw, RotateCw } from "lucide-react";
import { PlantPicker } from "@/components/planner/PlantPicker";
import type { Project } from "@/types";

interface PlannerToolbarProps {
  project: Project;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onCompleteSetup: () => void;
  onOpenPlantSummary: () => void;
  onExportPdf: () => void;
  onExportProject: () => void;
  onAddPlant: (catalogItemId: string) => void;
}

export function PlannerToolbar({
  canRedo,
  canUndo,
  onAddPlant,
  onCompleteSetup,
  onOpenPlantSummary,
  onRedo,
  onUndo,
  project,
  onExportPdf,
  onExportProject,
}: PlannerToolbarProps) {
  if (!project.isSetupComplete) {
    return (
      <>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Planungsfläche</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Balkon {project.balcony.widthCm} x {project.balcony.depthCm} cm
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              className="h-8 w-8"
              variant="outline"
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Rückgängig"
              title="Rückgängig"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
            <Button
              className="h-8 w-8"
              variant="outline"
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Wiederholen"
              title="Wiederholen"
            >
              <RotateCw className="h-4 w-4" />
            </Button>
            <Button type="button" onClick={onCompleteSetup}>
              Planung starten
            </Button>
          </div>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Nutze die kleinen Tür-Symbole an jeder Balkonkante, um Türen oder Fenster hinzuzufügen.
          Ziehe ein Element zum Verschieben und öffne per Rechtsklick Typ- oder Löschoptionen.
        </p>
      </>
    );
  }

  return (
    <div className="mt-3 grid gap-3 md:grid-cols-[180px_auto] md:items-end md:justify-between">
      <div className="grid gap-2">
        <PlantPicker onAddPlant={onAddPlant} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button className="h-8 px-3" variant="outline" type="button" onClick={onOpenPlantSummary}>
            Pflanzenübersicht
          </Button>
          <Button className="h-8 px-3" variant="outline" type="button" onClick={onExportProject}>
            Export JSON
          </Button>
          <Button className="h-8 px-3" variant="outline" type="button" onClick={onExportPdf}>
            Export PDF
          </Button>
        </div>
        <Button
          className="h-8 w-8"
          variant="outline"
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Rückgängig"
          title="Rückgängig"
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button
          className="h-8 w-8"
          variant="outline"
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Wiederholen"
          title="Wiederholen"
        >
          <RotateCw className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
