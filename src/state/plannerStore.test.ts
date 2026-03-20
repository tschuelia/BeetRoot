import { beforeEach, describe, expect, it } from "vitest";
import { clearPlantCatalog, setPlantCatalog } from "../data/catalog";
import { testCatalog } from "../test/catalogFixture";
import { selectCanRedo, selectCanUndo, usePlannerStore } from "./plannerStore";
import type { Project } from "../types";
import { plantsOverlap } from "../utils/geometry";

const buildProject = (overrides?: Partial<Project>): Project => ({
  id: "project-1",
  name: "Testprojekt",
  createdAt: "2026-03-20T10:00:00.000Z",
  updatedAt: "2026-03-20T10:00:00.000Z",
  isSetupComplete: false,
  balcony: { widthCm: 240, depthCm: 120 },
  beds: [],
  unplacedPlants: [],
  openings: [],
  ...overrides,
});

describe("plannerStore undo/redo", () => {
  beforeEach(() => {
    localStorage.clear();
    clearPlantCatalog();
    setPlantCatalog(testCatalog);
    usePlannerStore.setState({
      projects: [],
      activeProjectId: null,
      projectHistories: {},
      historyDrafts: {},
      selectedBedId: null,
      selectedOpeningId: null,
      selectedPlantId: null,
      selectedPlantBedId: null,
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

    usePlannerStore.getState().addOpening("top");

    expect(usePlannerStore.getState().projects[0]?.openings).toHaveLength(1);
    expect(selectCanUndo(usePlannerStore.getState())).toBe(true);

    usePlannerStore.getState().undo();

    expect(usePlannerStore.getState().projects[0]?.openings).toHaveLength(0);
    expect(selectCanRedo(usePlannerStore.getState())).toBe(true);

    usePlannerStore.getState().redo();

    expect(usePlannerStore.getState().projects[0]?.openings).toHaveLength(1);
  });

  it("centers new openings on the selected horizontal wall", () => {
    usePlannerStore.setState({
      projects: [buildProject()],
      activeProjectId: "project-1",
    });

    usePlannerStore.getState().addOpening("top");

    expect(usePlannerStore.getState().projects[0]?.openings[0]).toMatchObject({
      kind: "door",
      wall: "top",
      widthCm: 90,
      clearanceDepthCm: 70,
      offsetCm: 75,
    });
    expect(usePlannerStore.getState().selectedOpeningId).toBe(
      usePlannerStore.getState().projects[0]?.openings[0]?.id,
    );
  });

  it("centers new openings on the selected vertical wall", () => {
    usePlannerStore.setState({
      projects: [buildProject()],
      activeProjectId: "project-1",
    });

    usePlannerStore.getState().addOpening("left");

    expect(usePlannerStore.getState().projects[0]?.openings[0]).toMatchObject({
      kind: "door",
      wall: "left",
      widthCm: 90,
      clearanceDepthCm: 70,
      offsetCm: 15,
    });
  });

  it("clamps centered openings for small balconies", () => {
    usePlannerStore.setState({
      projects: [
        buildProject({
          balcony: { widthCm: 60, depthCm: 40 },
        }),
      ],
      activeProjectId: "project-1",
    });

    usePlannerStore.getState().addOpening("right");

    expect(usePlannerStore.getState().projects[0]?.openings[0]).toMatchObject({
      wall: "right",
      widthCm: 40,
      clearanceDepthCm: 60,
      offsetCm: 0,
    });
  });

  it("groups drag updates into a single undo step for planning edits", () => {
    usePlannerStore.setState({
      projects: [
        buildProject({
          isSetupComplete: true,
          beds: [
            {
              id: "bed-1",
              name: "Beet 1",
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

  it("repositions a newly placed unplaced plant if it overlaps an existing plant", () => {
    usePlannerStore.setState({
      projects: [
        buildProject({
          isSetupComplete: true,
          beds: [
            {
              id: "bed-1",
              name: "Beet 1",
              xCm: 20,
              yCm: 20,
              widthCm: 120,
              depthCm: 80,
              plants: [
                {
                  id: "plant-1",
                  catalogItemId: "tomato",
                  xCm: 60,
                  yCm: 60,
                },
              ],
            },
          ],
        }),
      ],
      activeProjectId: "project-1",
    });

    const plantId = usePlannerStore.getState().addUnplacedPlant("strawberry", 60, 60);
    const added = usePlannerStore.getState().placeUnplacedPlant(plantId!, "bed-1", 60, 60);

    const plants = usePlannerStore.getState().projects[0]?.beds[0]?.plants ?? [];

    expect(added).toBe(true);
    expect(plants).toHaveLength(2);
    expect(plants[1]).not.toMatchObject({ xCm: 60, yCm: 60 });
    expect(
      plantsOverlap(
        { xCm: plants[1]!.xCm, yCm: plants[1]!.yCm },
        12,
        [plants[0]!],
        () => 18,
      ),
    ).toBe(false);
  });

  it("stores a new plant as unplaced until it is dropped into a bed", () => {
    usePlannerStore.setState({
      projects: [
        buildProject({
          isSetupComplete: true,
          beds: [
            {
              id: "bed-1",
              name: "Beet 1",
              xCm: 20,
              yCm: 20,
              widthCm: 120,
              depthCm: 80,
              plants: [],
            },
          ],
        }),
      ],
      activeProjectId: "project-1",
    });

    const plantId = usePlannerStore.getState().addUnplacedPlant("tomato", 120, -16);

    expect(plantId).not.toBeNull();
    expect(usePlannerStore.getState().projects[0]?.unplacedPlants).toEqual([
      {
        id: plantId,
        catalogItemId: "tomato",
        xCm: 120,
        yCm: -16,
      },
    ]);

    const placed = usePlannerStore.getState().placeUnplacedPlant(plantId!, "bed-1", 60, 60);

    expect(placed).toBe(true);
    expect(usePlannerStore.getState().projects[0]?.unplacedPlants).toEqual([]);
    expect(usePlannerStore.getState().projects[0]?.beds[0]?.plants).toHaveLength(1);
    expect(usePlannerStore.getState().projects[0]?.beds[0]?.plants[0]).toMatchObject({
      catalogItemId: "tomato",
      xCm: 60,
      yCm: 60,
    });
  });

  it("counts an overlapping plant as placed when its center is inside the bed bounds", () => {
    usePlannerStore.setState({
      projects: [
        buildProject({
          isSetupComplete: true,
          beds: [
            {
              id: "bed-1",
              name: "Kleines Beet",
              xCm: 20,
              yCm: 20,
              widthCm: 20,
              depthCm: 20,
              plants: [
                {
                  id: "plant-1",
                  catalogItemId: "tomato",
                  xCm: 30,
                  yCm: 30,
                },
              ],
            },
          ],
        }),
      ],
      activeProjectId: "project-1",
    });

    const plantId = usePlannerStore.getState().addUnplacedPlant("strawberry", 30, 30);
    const placed = usePlannerStore.getState().placeUnplacedPlant(plantId!, "bed-1", 30, 30);

    expect(placed).toBe(true);
    expect(usePlannerStore.getState().projects[0]?.unplacedPlants).toEqual([]);
    expect(usePlannerStore.getState().projects[0]?.beds[0]?.plants).toHaveLength(2);
    expect(usePlannerStore.getState().projects[0]?.beds[0]?.plants[1]).toMatchObject({
      catalogItemId: "strawberry",
      xCm: 30,
      yCm: 30,
    });
  });
});
