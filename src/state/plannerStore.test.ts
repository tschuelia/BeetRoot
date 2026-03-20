import { beforeEach, describe, expect, it } from "vitest";
import { selectCanRedo, selectCanUndo, usePlannerStore } from "./plannerStore";
import type { Project } from "../types";

const buildProject = (overrides?: Partial<Project>): Project => ({
  id: "project-1",
  name: "Test Project",
  createdAt: "2026-03-20T10:00:00.000Z",
  updatedAt: "2026-03-20T10:00:00.000Z",
  isSetupComplete: false,
  balcony: { widthCm: 240, depthCm: 120 },
  beds: [],
  openings: [],
  ...overrides,
});

describe("plannerStore undo/redo", () => {
  beforeEach(() => {
    localStorage.clear();
    usePlannerStore.setState({
      projects: [],
      activeProjectId: null,
      projectHistories: {},
      historyDrafts: {},
      selectedBedId: null,
      selectedOpeningId: null,
      selectedPlantCatalogItemId: "tomato",
      tool: "select",
      errorMessage: null,
    });
  });

  it("undoes and redoes balcony setup changes", () => {
    usePlannerStore.setState({
      projects: [buildProject()],
      activeProjectId: "project-1",
    });

    usePlannerStore.getState().addOpening({
      id: "opening-1",
      kind: "window",
      wall: "top",
      offsetCm: 24,
      widthCm: 80,
      clearanceDepthCm: 0,
    });

    expect(usePlannerStore.getState().projects[0]?.openings).toHaveLength(1);
    expect(selectCanUndo(usePlannerStore.getState())).toBe(true);

    usePlannerStore.getState().undo();

    expect(usePlannerStore.getState().projects[0]?.openings).toHaveLength(0);
    expect(selectCanRedo(usePlannerStore.getState())).toBe(true);

    usePlannerStore.getState().redo();

    expect(usePlannerStore.getState().projects[0]?.openings).toHaveLength(1);
  });

  it("groups drag updates into a single undo step for planning edits", () => {
    usePlannerStore.setState({
      projects: [
        buildProject({
          isSetupComplete: true,
          beds: [
            {
              id: "bed-1",
              name: "Bed 1",
              xCm: 20,
              yCm: 20,
              widthCm: 60,
              depthCm: 40,
              plants: [],
            },
          ],
        }),
      ],
      activeProjectId: "project-1",
    });

    usePlannerStore.getState().beginHistoryTransaction();
    usePlannerStore.getState().updateBed("bed-1", { xCm: 35, yCm: 30 });
    usePlannerStore.getState().updateBed("bed-1", { xCm: 50, yCm: 45 });
    usePlannerStore.getState().commitHistoryTransaction();

    expect(usePlannerStore.getState().projects[0]?.beds[0]).toMatchObject({
      xCm: 50,
      yCm: 45,
    });
    expect(selectCanUndo(usePlannerStore.getState())).toBe(true);

    usePlannerStore.getState().undo();

    expect(usePlannerStore.getState().projects[0]?.beds[0]).toMatchObject({
      xCm: 20,
      yCm: 20,
    });

    usePlannerStore.getState().redo();

    expect(usePlannerStore.getState().projects[0]?.beds[0]).toMatchObject({
      xCm: 50,
      yCm: 45,
    });
  });
});
