import type { Balcony, Bed, Opening, PlantPlacement, Rect, WallSide } from "../types";

export const DEFAULT_PLANTING_RADIUS_CM = 8;
export const BALCONY_BOX_WIDTH_CM = 20;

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

const hasOpeningsOnWall = (wall: WallSide, openings: Opening[]) =>
  openings.some((opening) => opening.wall === wall);

export const getBalconyBoxWall = (rect: Rect, balcony: Balcony): WallSide | null => {
  const isHorizontalBox = rect.height === BALCONY_BOX_WIDTH_CM;
  const isVerticalBox = rect.width === BALCONY_BOX_WIDTH_CM;

  if (isHorizontalBox) {
    const spansBalconyEdge = rect.x >= 0 && rect.x + rect.width <= balcony.widthCm;
    if (!spansBalconyEdge) {
      return null;
    }

    if (rect.y === -BALCONY_BOX_WIDTH_CM) {
      return "top";
    }

    if (rect.y === balcony.depthCm) {
      return "bottom";
    }
  }

  if (isVerticalBox) {
    const spansBalconyEdge = rect.y >= 0 && rect.y + rect.height <= balcony.depthCm;
    if (!spansBalconyEdge) {
      return null;
    }

    if (rect.x === -BALCONY_BOX_WIDTH_CM) {
      return "left";
    }

    if (rect.x === balcony.widthCm) {
      return "right";
    }
  }

  return null;
};

export const isBedInsideBalconyOrValidBalconyBox = (
  rect: Rect,
  balcony: Balcony,
  openings: Opening[],
) => {
  if (isRectInsideBalcony(rect, balcony)) {
    return true;
  }

  const wall = getBalconyBoxWall(rect, balcony);
  if (!wall) {
    return false;
  }

  return !hasOpeningsOnWall(wall, openings);
};

export const isBalconyBoxBed = (
  bed: Pick<Bed, "xCm" | "yCm" | "widthCm" | "depthCm">,
  balcony: Balcony,
) => getBalconyBoxWall(toRect(bed), balcony) !== null;

const openingMaxOffset = (opening: Opening, balcony: Balcony) =>
  opening.wall === "left" || opening.wall === "right" ? balcony.depthCm : balcony.widthCm;

const openingMaxClearanceDepth = (opening: Opening, balcony: Balcony) =>
  opening.wall === "left" || opening.wall === "right" ? balcony.widthCm : balcony.depthCm;

export const clampOpening = (opening: Opening, balcony: Balcony): Opening => {
  const span = openingMaxOffset(opening, balcony);
  const widthCm = Math.max(0, Math.min(opening.widthCm, span));
  const offsetCm = Math.max(0, Math.min(opening.offsetCm, span - widthCm));
  const clearanceDepthCm = Math.max(
    0,
    Math.min(opening.clearanceDepthCm, openingMaxClearanceDepth(opening, balcony)),
  );
  return {
    ...opening,
    widthCm,
    offsetCm,
    clearanceDepthCm,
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
        height: safeOpening.clearanceDepthCm,
      };
    case "bottom":
      return {
        x: safeOpening.offsetCm,
        y: balcony.depthCm - safeOpening.clearanceDepthCm,
        width: safeOpening.widthCm,
        height: safeOpening.clearanceDepthCm,
      };
    case "left":
      return {
        x: 0,
        y: safeOpening.offsetCm,
        width: safeOpening.clearanceDepthCm,
        height: safeOpening.widthCm,
      };
    case "right":
      return {
        x: balcony.widthCm - safeOpening.clearanceDepthCm,
        y: safeOpening.offsetCm,
        width: safeOpening.clearanceDepthCm,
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
  if (!isBedInsideBalconyOrValidBalconyBox(rect, balcony, openings)) {
    return true;
  }

  if (beds.some((bed) => bed.id !== candidate.id && rectsOverlap(rect, toRect(bed)))) {
    return true;
  }

  return false;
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

export const findAvailableBalconyBoxPosition = (
  candidate: Pick<Bed, "id" | "xCm" | "yCm" | "widthCm" | "depthCm">,
  wall: WallSide,
  beds: Bed[],
  balcony: Balcony,
  openings: Opening[],
  step = 10,
) => {
  const spanMax =
    wall === "top" || wall === "bottom"
      ? balcony.widthCm - candidate.widthCm
      : balcony.depthCm - candidate.depthCm;

  if (spanMax < 0) {
    return null;
  }

  const preferredOffset = wall === "top" || wall === "bottom" ? candidate.xCm : candidate.yCm;
  const offsets = buildSearchPositions(preferredOffset, spanMax, step);

  for (const offset of offsets) {
    const nextCandidate =
      wall === "top" || wall === "bottom"
        ? {
            ...candidate,
            xCm: offset,
          }
        : {
            ...candidate,
            yCm: offset,
          };

    if (!bedConflicts(nextCandidate, beds, balcony, openings)) {
      return wall === "top" || wall === "bottom" ? { xCm: offset } : { yCm: offset };
    }
  }

  return null;
};

export const isPlantInsideBed = (
  placement: Pick<PlantPlacement, "xCm" | "yCm">,
  bed: Pick<Bed, "xCm" | "yCm" | "widthCm" | "depthCm">,
  _radiusCm?: number,
) =>
  placement.xCm >= bed.xCm &&
  placement.xCm <= bed.xCm + bed.widthCm &&
  placement.yCm >= bed.yCm &&
  placement.yCm <= bed.yCm + bed.depthCm;

const bedArea = (bed: Pick<Bed, "widthCm" | "depthCm">) => bed.widthCm * bed.depthCm;

export const resolvePlantBed = <
  TBed extends Pick<Bed, "id" | "xCm" | "yCm" | "widthCm" | "depthCm">,
>(
  placement: Pick<PlantPlacement, "xCm" | "yCm">,
  beds: TBed[],
) =>
  beds
    .filter((bed) => isPlantInsideBed(placement, bed))
    .sort((left, right) => {
      const areaDifference = bedArea(left) - bedArea(right);
      if (areaDifference !== 0) {
        return areaDifference;
      }

      return left.id.localeCompare(right.id);
    })[0] ?? null;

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

const buildPlantSearchPositions = (min: number, max: number, preferred: number, step: number) => {
  if (max <= min) {
    return [min];
  }

  const values = new Set<number>();
  const clampedPreferred = Math.max(min, Math.min(preferred, max));
  values.add(clampedPreferred);

  for (let value = min; value <= max; value += step) {
    values.add(value);
  }

  values.add(max);

  return Array.from(values).sort((a, b) => {
    const distance = Math.abs(a - clampedPreferred) - Math.abs(b - clampedPreferred);
    return distance !== 0 ? distance : a - b;
  });
};

export const findAvailablePlantPosition = (
  placement: Pick<PlantPlacement, "xCm" | "yCm">,
  bed: Pick<Bed, "xCm" | "yCm" | "widthCm" | "depthCm">,
  radiusCm: number,
  plants: PlantPlacement[],
  getPlantRadiusCm: (catalogItemId: string) => number,
  step = 5,
) => {
  if (!plantsOverlap(placement, radiusCm, plants, getPlantRadiusCm)) {
    return placement;
  }

  const minX = bed.xCm;
  const maxX = bed.xCm + bed.widthCm;
  const minY = bed.yCm;
  const maxY = bed.yCm + bed.depthCm;

  const xPositions = buildPlantSearchPositions(minX, maxX, placement.xCm, step);
  const yPositions = buildPlantSearchPositions(minY, maxY, placement.yCm, step);

  for (const yCm of yPositions) {
    for (const xCm of xPositions) {
      const candidate = { xCm, yCm };
      if (
        isPlantInsideBed(candidate, bed, radiusCm) &&
        !plantsOverlap(candidate, radiusCm, plants, getPlantRadiusCm)
      ) {
        return candidate;
      }
    }
  }

  return null;
};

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
