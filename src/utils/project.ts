import type { Bed, Opening, Project } from "../types";

const defaultBalcony = {
  widthCm: 320,
  depthCm: 180,
};

const now = () => new Date().toISOString();

export const generateId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const createEmptyProject = (name = "My Balcony Garden"): Project => ({
  id: generateId(),
  name,
  createdAt: now(),
  updatedAt: now(),
  isSetupComplete: false,
  balcony: { ...defaultBalcony },
  beds: [],
  openings: [],
});

export const createDefaultBed = (index: number): Bed => ({
  id: generateId(),
  name: `Bed ${index + 1}`,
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
