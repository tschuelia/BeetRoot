import type { Balcony, Bed, Opening, PlantPlacement, Rect, WallSide } from "../types";

export const DEFAULT_PLANTING_RADIUS_CM = 8;

export const toRect = (bed: Pick<Bed, "xCm" | "yCm" | "widthCm" | "depthCm">): Rect => ({
  x: bed.xCm,
  y: bed.yCm,
  width: bed.widthCm,
  height: bed.depthCm,
});

export const rectsOverlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

export const isRectInsideBalcony = (rect: Rect, balcony: Balcony) =>
  rect.x >= 0 &&
  rect.y >= 0 &&
  rect.x + rect.width <= balcony.widthCm &&
  rect.y + rect.height <= balcony.depthCm;

const openingMaxOffset = (opening: Opening, balcony: Balcony) =>
  opening.wall === "left" || opening.wall === "right" ? balcony.depthCm : balcony.widthCm;

export const clampOpening = (opening: Opening, balcony: Balcony): Opening => {
  const span = openingMaxOffset(opening, balcony);
  const widthCm = Math.max(0, Math.min(opening.widthCm, span));
  const offsetCm = Math.max(0, Math.min(opening.offsetCm, span - widthCm));
  return {
    ...opening,
    widthCm,
    offsetCm,
    clearanceDepthCm: widthCm,
  };
};

export const openingToRect = (opening: Opening, balcony: Balcony): Rect => {
  const safeOpening = clampOpening(opening, balcony);
  switch (safeOpening.wall) {
    case "top":
      return {
        x: safeOpening.offsetCm,
        y: 0,
        width: safeOpening.widthCm,
        height: safeOpening.widthCm,
      };
    case "bottom":
      return {
        x: safeOpening.offsetCm,
        y: balcony.depthCm - safeOpening.widthCm,
        width: safeOpening.widthCm,
        height: safeOpening.widthCm,
      };
    case "left":
      return {
        x: 0,
        y: safeOpening.offsetCm,
        width: safeOpening.widthCm,
        height: safeOpening.widthCm,
      };
    case "right":
      return {
        x: balcony.widthCm - safeOpening.widthCm,
        y: safeOpening.offsetCm,
        width: safeOpening.widthCm,
        height: safeOpening.widthCm,
      };
  }
};

export const openingWallLine = (opening: Opening, balcony: Balcony) => {
  const safeOpening = clampOpening(opening, balcony);
  switch (safeOpening.wall) {
    case "top":
      return {
        x1: safeOpening.offsetCm,
        y1: 0,
        x2: safeOpening.offsetCm + safeOpening.widthCm,
        y2: 0,
      };
    case "bottom":
      return {
        x1: safeOpening.offsetCm,
        y1: balcony.depthCm,
        x2: safeOpening.offsetCm + safeOpening.widthCm,
        y2: balcony.depthCm,
      };
    case "left":
      return {
        x1: 0,
        y1: safeOpening.offsetCm,
        x2: 0,
        y2: safeOpening.offsetCm + safeOpening.widthCm,
      };
    case "right":
      return {
        x1: balcony.widthCm,
        y1: safeOpening.offsetCm,
        x2: balcony.widthCm,
        y2: safeOpening.offsetCm + safeOpening.widthCm,
      };
  }
};

export const bedConflicts = (
  candidate: Pick<Bed, "id" | "xCm" | "yCm" | "widthCm" | "depthCm">,
  beds: Bed[],
  balcony: Balcony,
  openings: Opening[],
) => {
  const rect = toRect(candidate);
  if (!isRectInsideBalcony(rect, balcony)) {
    return true;
  }

  if (beds.some((bed) => bed.id !== candidate.id && rectsOverlap(rect, toRect(bed)))) {
    return true;
  }

  return openings.some((opening) => rectsOverlap(rect, openingToRect(opening, balcony)));
};

const buildSearchPositions = (preferred: number, max: number, step: number) => {
  if (max <= 0) {
    return [0];
  }

  const values = new Set<number>();
  const clampedPreferred = Math.max(0, Math.min(preferred, max));
  values.add(clampedPreferred);

  for (let value = 0; value <= max; value += step) {
    values.add(value);
  }

  values.add(max);

  return Array.from(values).sort((a, b) => {
    const distance = Math.abs(a - clampedPreferred) - Math.abs(b - clampedPreferred);
    return distance !== 0 ? distance : a - b;
  });
};

export const findAvailableBedPosition = (
  candidate: Pick<Bed, "id" | "xCm" | "yCm" | "widthCm" | "depthCm">,
  beds: Bed[],
  balcony: Balcony,
  openings: Opening[],
  step = 10,
) => {
  const maxX = balcony.widthCm - candidate.widthCm;
  const maxY = balcony.depthCm - candidate.depthCm;

  if (maxX < 0 || maxY < 0) {
    return null;
  }

  const xPositions = buildSearchPositions(candidate.xCm, maxX, step);
  const yPositions = buildSearchPositions(candidate.yCm, maxY, step);

  for (const yCm of yPositions) {
    for (const xCm of xPositions) {
      const nextCandidate = {
        ...candidate,
        xCm,
        yCm,
      };

      if (!bedConflicts(nextCandidate, beds, balcony, openings)) {
        return { xCm, yCm };
      }
    }
  }

  return null;
};

export const isPlantInsideBed = (
  placement: Pick<PlantPlacement, "xCm" | "yCm">,
  bed: Pick<Bed, "xCm" | "yCm" | "widthCm" | "depthCm">,
  radiusCm = DEFAULT_PLANTING_RADIUS_CM,
) =>
  placement.xCm >= bed.xCm + radiusCm &&
  placement.xCm <= bed.xCm + bed.widthCm - radiusCm &&
  placement.yCm >= bed.yCm + radiusCm &&
  placement.yCm <= bed.yCm + bed.depthCm - radiusCm;

export const isPlantInsideBalcony = (
  placement: Pick<PlantPlacement, "xCm" | "yCm">,
  balcony: Balcony,
  radiusCm = DEFAULT_PLANTING_RADIUS_CM,
) =>
  placement.xCm >= radiusCm &&
  placement.xCm <= balcony.widthCm - radiusCm &&
  placement.yCm >= radiusCm &&
  placement.yCm <= balcony.depthCm - radiusCm;

export const plantsOverlap = (
  placement: Pick<PlantPlacement, "xCm" | "yCm">,
  radiusCm: number,
  plants: PlantPlacement[],
  getPlantRadiusCm: (catalogItemId: string) => number,
  excludePlantId?: string,
) =>
  plants.some((plant) => {
    if (plant.id === excludePlantId) {
      return false;
    }

    const dx = plant.xCm - placement.xCm;
    const dy = plant.yCm - placement.yCm;
    const minimumDistance = radiusCm + getPlantRadiusCm(plant.catalogItemId);

    return Math.hypot(dx, dy) < minimumDistance;
  });

export const resizeBed = (
  bed: Bed,
  handle: WallSide | "top-left" | "top-right" | "bottom-left" | "bottom-right",
  deltaX: number,
  deltaY: number,
): Bed => {
  let { xCm, yCm, widthCm, depthCm } = bed;
  const right = xCm + widthCm;
  const bottom = yCm + depthCm;

  if (handle.includes("left")) {
    xCm += deltaX;
    widthCm = right - xCm;
  }
  if (handle.includes("right")) {
    widthCm += deltaX;
  }
  if (handle.includes("top")) {
    yCm += deltaY;
    depthCm = bottom - yCm;
  }
  if (handle.includes("bottom")) {
    depthCm += deltaY;
  }

  return {
    ...bed,
    xCm,
    yCm,
    widthCm,
    depthCm,
  };
};
