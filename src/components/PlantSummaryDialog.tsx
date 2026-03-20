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
import { PlantLegendMarker } from "./PlantMarker";
import { getPlantCatalogItem } from "../data/catalog";
import type { Project } from "../types";
import { resolvePlantBed } from "../utils/geometry";

interface PlantSummaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
}

const getPlantSummary = (project: Project) => {
  const countsByBedId = new Map<string, Map<string, number>>();

  for (const sourceBed of project.beds) {
    for (const plant of sourceBed.plants) {
      const resolvedBed = resolvePlantBed(plant, project.beds) ?? sourceBed;
      const bedCounts =
        countsByBedId.get(resolvedBed.id) ??
        (() => {
          const nextCounts = new Map<string, number>();
          countsByBedId.set(resolvedBed.id, nextCounts);
          return nextCounts;
        })();

      bedCounts.set(plant.catalogItemId, (bedCounts.get(plant.catalogItemId) ?? 0) + 1);
    }
  }

  const plantingPlanSummary = project.beds
    .map((bed) => {
      const counts = countsByBedId.get(bed.id) ?? new Map<string, number>();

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
        totalCount: Array.from(counts.values()).reduce((total, count) => total + count, 0),
        plants,
      };
    })
    .filter((bed) => bed.totalCount > 0);

  const counts = new Map<string, number>();
  for (const bed of project.beds) {
    for (const plant of bed.plants) {
      counts.set(plant.catalogItemId, (counts.get(plant.catalogItemId) ?? 0) + 1);
    }
  }

  const buySummary = Array.from(counts.entries())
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
    plantingPlanSummary,
    buySummary,
    totalPlantCount: buySummary.reduce((total, entry) => total + entry.count, 0),
  };
};

export function PlantSummaryDialog({
  open,
  onOpenChange,
  project,
}: PlantSummaryDialogProps) {
  const { plantingPlanSummary, buySummary, totalPlantCount } = getPlantSummary(project);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Pflanzenübersicht</DialogTitle>
          <DialogDescription>
            {totalPlantCount} {totalPlantCount === 1 ? "Pflanze" : "Pflanzen"} platziert
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {plantingPlanSummary.length > 0 ? (
            <>
              <section className="space-y-2">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold">Pflanzplan</h3>
                  <p className="text-sm text-muted-foreground">
                    Mengen pro Beet, inklusive Gesamtsumme je Beet.
                  </p>
                </div>
                <div className="space-y-3">
                  {plantingPlanSummary.map((bed) => (
                    <div key={bed.bedId} className="rounded-lg border p-3">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{bed.bedName}</span>
                        <Badge variant="secondary">
                          {bed.totalCount} {bed.totalCount === 1 ? "Pflanze" : "Pflanzen"}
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
                  <h3 className="text-sm font-semibold">Einkaufsliste</h3>
                  <p className="text-sm text-muted-foreground">
                    Gesamtmengen über alle Beete hinweg.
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
            <p className="text-sm text-muted-foreground">Noch keine Pflanzen platziert.</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
            Schließen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
