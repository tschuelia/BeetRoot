import { getPlantCatalogItem } from "@/data/catalog";
import type { Project } from "@/types";
import { resolvePlantBed } from "@/utils/geometry";

export const getPlantSummary = (project: Project) => {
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
