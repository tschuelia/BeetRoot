import type { Bed, Opening, Project, WallSide } from "../types";
import { BALCONY_BOX_WIDTH_CM } from "./geometry";

const defaultBalcony = {
  widthCm: 320,
  depthCm: 180,
};

const now = () => new Date().toISOString();
const UNTITLED_PROJECT_NAME = "Unbenanntes Projekt";

export const generateId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const getProjectDisplayName = (project: Pick<Project, "name">) =>
  project.name.trim() || UNTITLED_PROJECT_NAME;

export const createEmptyProject = (name = ""): Project => ({
  id: generateId(),
  name,
  createdAt: now(),
  updatedAt: now(),
  isSetupComplete: false,
  balcony: { ...defaultBalcony },
  beds: [],
  unplacedPlants: [],
  openings: [],
});

export const createDefaultBed = (index: number): Bed => ({
  id: generateId(),
  name: `Beet ${index + 1}`,
  xCm: 40 + index * 10,
  yCm: 40 + index * 10,
  widthCm: 90,
  depthCm: 50,
  plants: [],
});

export const createDefaultOpening = (): Opening => ({
  id: generateId(),
  kind: "door",
  wall: "bottom",
  offsetCm: 40,
  widthCm: 90,
  clearanceDepthCm: 70,
});

export const createCenteredOpening = (
  wall: WallSide,
  balcony: { widthCm: number; depthCm: number },
): Opening => {
  const spanCm = wall === "top" || wall === "bottom" ? balcony.widthCm : balcony.depthCm;
  const widthCm = Math.min(90, spanCm);

  return {
    id: generateId(),
    kind: "door",
    wall,
    offsetCm: Math.max(0, (spanCm - widthCm) / 2),
    widthCm,
    clearanceDepthCm: 70,
  };
};

export const createDefaultBalconyBox = (
  wall: WallSide,
  balcony: { widthCm: number; depthCm: number },
  index: number,
): Bed => {
  const lengthCm =
    wall === "top" || wall === "bottom"
      ? Math.min(120, balcony.widthCm)
      : Math.min(120, balcony.depthCm);
  const centeredOffsetCm =
    Math.max(
      0,
      (
        (wall === "top" || wall === "bottom" ? balcony.widthCm : balcony.depthCm) - lengthCm
      ) / 2,
    );

  switch (wall) {
    case "top":
      return {
        id: generateId(),
        name: `Kasten ${index + 1}`,
        xCm: centeredOffsetCm,
        yCm: -BALCONY_BOX_WIDTH_CM,
        widthCm: lengthCm,
        depthCm: BALCONY_BOX_WIDTH_CM,
        plants: [],
      };
    case "bottom":
      return {
        id: generateId(),
        name: `Kasten ${index + 1}`,
        xCm: centeredOffsetCm,
        yCm: balcony.depthCm,
        widthCm: lengthCm,
        depthCm: BALCONY_BOX_WIDTH_CM,
        plants: [],
      };
    case "left":
      return {
        id: generateId(),
        name: `Kasten ${index + 1}`,
        xCm: -BALCONY_BOX_WIDTH_CM,
        yCm: centeredOffsetCm,
        widthCm: BALCONY_BOX_WIDTH_CM,
        depthCm: lengthCm,
        plants: [],
      };
    case "right":
      return {
        id: generateId(),
        name: `Kasten ${index + 1}`,
        xCm: balcony.widthCm,
        yCm: centeredOffsetCm,
        widthCm: BALCONY_BOX_WIDTH_CM,
        depthCm: lengthCm,
        plants: [],
      };
  }
};
