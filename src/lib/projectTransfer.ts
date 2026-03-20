import type { Project } from "@/types";
import { generateId, getProjectDisplayName } from "@/utils/project";

const EXPORT_FORMAT_VERSION = 1;
const EXPORT_APP_ID = "beetroot";

interface ProjectExportPayload {
  app: typeof EXPORT_APP_ID;
  version: typeof EXPORT_FORMAT_VERSION;
  exportedAt: string;
  projects: Project[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isPlantPlacement = (value: unknown) =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.catalogItemId === "string" &&
  typeof value.xCm === "number" &&
  typeof value.yCm === "number";

const isBed = (value: unknown) =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.name === "string" &&
  typeof value.xCm === "number" &&
  typeof value.yCm === "number" &&
  typeof value.widthCm === "number" &&
  typeof value.depthCm === "number" &&
  Array.isArray(value.plants) &&
  value.plants.every(isPlantPlacement);

const isOpening = (value: unknown) =>
  isRecord(value) &&
  typeof value.id === "string" &&
  (value.kind === "door" || value.kind === "window") &&
  (value.wall === "top" || value.wall === "right" || value.wall === "bottom" || value.wall === "left") &&
  typeof value.offsetCm === "number" &&
  typeof value.widthCm === "number" &&
  typeof value.clearanceDepthCm === "number";

const isProject = (value: unknown): value is Project =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.name === "string" &&
  typeof value.createdAt === "string" &&
  typeof value.updatedAt === "string" &&
  typeof value.isSetupComplete === "boolean" &&
  isRecord(value.balcony) &&
  typeof value.balcony.widthCm === "number" &&
  typeof value.balcony.depthCm === "number" &&
  Array.isArray(value.beds) &&
  value.beds.every(isBed) &&
  (value.unplacedPlants === undefined ||
    (Array.isArray(value.unplacedPlants) && value.unplacedPlants.every(isPlantPlacement))) &&
  (value.openings === undefined ||
    (Array.isArray(value.openings) && value.openings.every(isOpening)));

const normalizeProject = (project: Project): Project => ({
  ...project,
  unplacedPlants: project.unplacedPlants ?? [],
  openings: project.openings ?? [],
});

const projectFileNameSegment = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "projekt";

const timestampSegment = () => new Date().toISOString().slice(0, 10);

export const getProjectExportFileName = (project: Project) =>
  `${projectFileNameSegment(getProjectDisplayName(project))}-${timestampSegment()}.beetroot.json`;

export const getProjectsExportFileName = () => `beetroot-projekte-${timestampSegment()}.json`;

export const serializeProjectsForExport = (projects: Project[]) =>
  JSON.stringify(
    {
      app: EXPORT_APP_ID,
      version: EXPORT_FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      projects: projects.map(normalizeProject),
    } satisfies ProjectExportPayload,
    null,
    2,
  );

export const triggerJsonDownload = (filename: string, contents: string) => {
  if (typeof document === "undefined") {
    return false;
  }

  const blob = new Blob([contents], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return true;
};

export const exportProjectsToJson = (projects: Project[], filename: string) =>
  triggerJsonDownload(filename, serializeProjectsForExport(projects));

export const parseProjectsImport = (contents: string): Project[] => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(contents);
  } catch {
    throw new Error("Die Datei ist kein gueltiges JSON.");
  }

  if (Array.isArray(parsed)) {
    if (!parsed.every(isProject)) {
      throw new Error("Die Datei enthaelt keine gueltigen Projekte.");
    }

    return parsed.map(normalizeProject);
  }

  if (isProject(parsed)) {
    return [normalizeProject(parsed)];
  }

  if (
    isRecord(parsed) &&
    parsed.app === EXPORT_APP_ID &&
    parsed.version === EXPORT_FORMAT_VERSION &&
    Array.isArray(parsed.projects)
  ) {
    if (!parsed.projects.every(isProject)) {
      throw new Error("Die Exportdatei enthaelt ungueltige Projekte.");
    }

    return parsed.projects.map(normalizeProject);
  }

  throw new Error("Das Dateiformat wird nicht unterstuetzt.");
};

export const cloneImportedProject = (project: Project): Project => {
  const clonedBeds = project.beds.map((bed) => {
    return {
      ...bed,
      id: generateId(),
      plants: bed.plants.map((plant) => ({
        ...plant,
        id: generateId(),
      })),
    };
  });

  return {
    ...normalizeProject(project),
    id: generateId(),
    beds: clonedBeds,
    openings: project.openings.map((opening) => ({
      ...opening,
      id: generateId(),
    })),
    unplacedPlants: project.unplacedPlants.map((plant) => ({
      ...plant,
      id: generateId(),
    })),
  };
};
