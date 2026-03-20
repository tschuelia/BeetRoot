import { describe, expect, it, vi } from "vitest";
import type { Project } from "@/types";
import {
  cloneImportedProject,
  getProjectExportFileName,
  parseProjectsImport,
  serializeProjectsForExport,
  triggerJsonDownload,
} from "./projectTransfer";

const project: Project = {
  id: "project-1",
  name: "Mein Balkon",
  createdAt: "2026-03-20T10:00:00.000Z",
  updatedAt: "2026-03-20T10:00:00.000Z",
  isSetupComplete: true,
  balcony: { widthCm: 320, depthCm: 180 },
  beds: [
    {
      id: "bed-1",
      name: "Beet 1",
      xCm: 10,
      yCm: 20,
      widthCm: 120,
      depthCm: 50,
      plants: [
        {
          id: "plant-1",
          catalogItemId: "tomato",
          xCm: 50,
          yCm: 40,
        },
      ],
    },
  ],
  unplacedPlants: [
    {
      id: "plant-2",
      catalogItemId: "strawberry",
      xCm: 160,
      yCm: -14,
    },
  ],
  openings: [
    {
      id: "opening-1",
      kind: "door",
      wall: "bottom",
      offsetCm: 40,
      widthCm: 90,
      clearanceDepthCm: 70,
    },
  ],
};

describe("projectTransfer", () => {
  it("round-trips exported projects", () => {
    const contents = serializeProjectsForExport([project]);

    expect(parseProjectsImport(contents)).toEqual([project]);
  });

  it("clones imported projects with fresh nested ids", () => {
    const imported = cloneImportedProject(project);

    expect(imported.id).not.toBe(project.id);
    expect(imported.beds[0]?.id).not.toBe(project.beds[0]?.id);
    expect(imported.beds[0]?.plants[0]?.id).not.toBe(project.beds[0]?.plants[0]?.id);
    expect(imported.unplacedPlants[0]?.id).not.toBe(project.unplacedPlants[0]?.id);
    expect(imported.openings[0]?.id).not.toBe(project.openings[0]?.id);
    expect(imported.name).toBe(project.name);
  });

  it("creates a project export filename from the project name", () => {
    expect(getProjectExportFileName(project)).toMatch(/^mein-balkon-\d{4}-\d{2}-\d{2}\.beetroot\.json$/);
  });

  it("downloads JSON content through an anchor element", () => {
    const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test");
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const click = vi.fn();
    const originalCreateElement = document.createElement.bind(document);

    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      const element = originalCreateElement(tagName);
      if (tagName === "a") {
        element.click = click;
      }
      return element;
    });

    expect(triggerJsonDownload("projects.json", "{}")).toBe(true);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:test");
  });

  it("rejects unsupported files", () => {
    expect(() => parseProjectsImport('{"foo":"bar"}')).toThrow(/dateiformat/i);
  });
});
