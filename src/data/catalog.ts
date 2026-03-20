import type { PlantCatalogItem } from "../types";

export let plantCatalog: PlantCatalogItem[] = [];

export const setPlantCatalog = (items: PlantCatalogItem[]) => {
  plantCatalog = [...items];
};

export const clearPlantCatalog = () => {
  plantCatalog = [];
};

export const getPlantCatalog = () => plantCatalog;

export const getPlantCatalogItem = (catalogItemId: string | null) =>
  plantCatalog.find((item) => item.id === catalogItemId) ?? null;

const isListedPartner = (partners: string[] | undefined, catalogItemId: string) =>
  partners?.includes(catalogItemId) ?? false;

export const arePlantsBadPartners = (leftId: string, rightId: string) => {
  const left = getPlantCatalogItem(leftId);
  const right = getPlantCatalogItem(rightId);

  if (!left || !right) {
    return false;
  }

  return (
    isListedPartner(left.badPartners, rightId) || isListedPartner(right.badPartners, leftId)
  );
};

export const arePlantsGoodPartners = (leftId: string, rightId: string) => {
  const left = getPlantCatalogItem(leftId);
  const right = getPlantCatalogItem(rightId);

  if (!left || !right) {
    return false;
  }

  return (
    isListedPartner(left.goodPartners, rightId) || isListedPartner(right.goodPartners, leftId)
  );
};

export interface BedPartnerConflict {
  leftId: string;
  rightId: string;
  label: string;
}

export interface BedPartnerMatch {
  leftId: string;
  rightId: string;
  label: string;
}

export const getPlantPartnerConflictInBed = (
  catalogItemId: string,
  existingCatalogItemIds: string[],
) => {
  const incomingPlant = getPlantCatalogItem(catalogItemId);
  if (!incomingPlant) {
    return null;
  }

  for (const existingCatalogItemId of existingCatalogItemIds) {
    if (existingCatalogItemId === catalogItemId) {
      continue;
    }

    if (!arePlantsBadPartners(catalogItemId, existingCatalogItemId)) {
      continue;
    }

    const existingPlant = getPlantCatalogItem(existingCatalogItemId);
    if (!existingPlant) {
      continue;
    }

    return {
      leftId: catalogItemId,
      rightId: existingCatalogItemId,
      label: `${incomingPlant.name} + ${existingPlant.name}`,
      message: `${incomingPlant.name} passt in diesem Beet nicht zu ${existingPlant.name}.`,
    };
  }

  return null;
};

export const getBedPartnerConflicts = (catalogItemIds: string[]) => {
  const uniqueIds = Array.from(new Set(catalogItemIds));
  const conflicts: BedPartnerConflict[] = [];

  for (let index = 0; index < uniqueIds.length; index += 1) {
    const leftId = uniqueIds[index];
    if (!leftId) {
      continue;
    }

    for (let offset = index + 1; offset < uniqueIds.length; offset += 1) {
      const rightId = uniqueIds[offset];
      if (!rightId || !arePlantsBadPartners(leftId, rightId)) {
        continue;
      }

      const left = getPlantCatalogItem(leftId);
      const right = getPlantCatalogItem(rightId);
      if (!left || !right) {
        continue;
      }

      conflicts.push({
        leftId,
        rightId,
        label: `${left.name} + ${right.name}`,
      });
    }
  }

  return conflicts;
};

export const getBedPartnerMatches = (catalogItemIds: string[]) => {
  const uniqueIds = Array.from(new Set(catalogItemIds));
  const matches: BedPartnerMatch[] = [];

  for (let index = 0; index < uniqueIds.length; index += 1) {
    const leftId = uniqueIds[index];
    if (!leftId) {
      continue;
    }

    for (let offset = index + 1; offset < uniqueIds.length; offset += 1) {
      const rightId = uniqueIds[offset];
      if (!rightId || !arePlantsGoodPartners(leftId, rightId)) {
        continue;
      }

      const left = getPlantCatalogItem(leftId);
      const right = getPlantCatalogItem(rightId);
      if (!left || !right) {
        continue;
      }

      matches.push({
        leftId,
        rightId,
        label: `${left.name} + ${right.name}`,
      });
    }
  }

  return matches;
};
