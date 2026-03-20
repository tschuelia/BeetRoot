import { describe, expect, it, vi } from "vitest";
import { clearPlantCatalog, setPlantCatalog } from "@/data/catalog";
import { testCatalog } from "@/test/catalogFixture";
import type { Project } from "@/types";
import {
  aggregateUnplacedPlants,
  exportProjectToPdf,
  renderProjectPrintDocument,
} from "./pdfExport";

const project: Project = {
  id: "project-1",
  name: "Suedbalkon",
  createdAt: "2026-03-20T10:00:00.000Z",
  updatedAt: "2026-03-20T10:00:00.000Z",
  isSetupComplete: true,
  balcony: { widthCm: 240, depthCm: 120 },
  beds: [
    {
      id: "bed-1",
      name: "Beet 1",
      xCm: 20,
      yCm: 15,
      widthCm: 80,
      depthCm: 40,
      plants: [
        {
          id: "plant-1",
          catalogItemId: "tomato",
          xCm: 40,
          yCm: 30,
        },
        {
          id: "plant-2",
          catalogItemId: "basil",
          xCm: 70,
          yCm: 35,
        },
      ],
    },
  ],
  unplacedPlants: [
    {
      id: "unplaced-1",
      catalogItemId: "strawberry",
      xCm: 30,
      yCm: -10,
    },
    {
      id: "unplaced-2",
      catalogItemId: "strawberry",
      xCm: 60,
      yCm: -10,
    },
  ],
  openings: [],
};

describe("pdfExport", () => {
  it("renders the print document with plan dimensions, plant names, summary, and unplaced plants", () => {
    clearPlantCatalog();
    setPlantCatalog(testCatalog);

    const markup = renderProjectPrintDocument(project);

    expect(markup).toContain("Suedbalkon");
    expect(markup).toContain("Pflanzplan");
    expect(markup).toContain("W 240 cm");
    expect(markup).toContain("W 80 cm");
    expect(markup).toContain("H 40 cm");
    expect(markup).toContain("Tomate");
    expect(markup).toContain("Basilikum");
    expect(markup).toContain("Pflanzensummary");
    expect(markup).toContain("Nicht platzierte Pflanzen");
    expect(markup).toContain("Erdbeere");
  });

  it("aggregates unplaced plants by catalog item", () => {
    clearPlantCatalog();
    setPlantCatalog(testCatalog);

    expect(aggregateUnplacedPlants(project)).toEqual([
      {
        catalogItemId: "strawberry",
        count: 2,
        name: "Erdbeere",
      },
    ]);
  });

  it("returns false when the export popup is blocked", () => {
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);

    expect(exportProjectToPdf(project)).toBe(false);

    openSpy.mockRestore();
  });

  it("writes the print document and triggers printing when the popup opens", () => {
    const documentOpen = vi.fn();
    const documentWrite = vi.fn();
    const documentClose = vi.fn();
    const print = vi.fn();
    const focus = vi.fn();
    const addEventListener = vi.fn();
    const close = vi.fn();
    const mockWindow = {
      document: {
        open: documentOpen,
        write: documentWrite,
        close: documentClose,
        readyState: "complete",
      },
      print,
      focus,
      addEventListener,
      close,
    } as unknown as Window;

    const openSpy = vi.spyOn(window, "open").mockReturnValue(mockWindow);
    const timeoutSpy = vi.spyOn(window, "setTimeout").mockImplementation(((callback: TimerHandler) => {
      if (typeof callback === "function") {
        callback();
      }
      return 0 as ReturnType<typeof window.setTimeout>;
    }) as typeof window.setTimeout);

    clearPlantCatalog();
    setPlantCatalog(testCatalog);

    expect(exportProjectToPdf(project)).toBe(true);
    expect(documentOpen).toHaveBeenCalledTimes(1);
    expect(documentWrite).toHaveBeenCalledTimes(1);
    expect(documentClose).toHaveBeenCalledTimes(1);
    expect(print).toHaveBeenCalledTimes(1);
    expect(focus).toHaveBeenCalledTimes(1);
    expect(addEventListener).toHaveBeenCalledWith("afterprint", expect.any(Function), {
      once: true,
    });

    timeoutSpy.mockRestore();
    openSpy.mockRestore();
  });
});
