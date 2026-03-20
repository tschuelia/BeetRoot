import { describe, expect, it } from "vitest";
import {
  bedConflicts,
  findAvailableBedPosition,
  isPlantInsideBed,
  openingToRect,
  plantsOverlap,
  rectsOverlap,
} from "./geometry";

describe("geometry helpers", () => {
  it("converts a bottom door into an inward clearance rectangle", () => {
    const rect = openingToRect(
      {
        id: "1",
        kind: "door",
        wall: "bottom",
        offsetCm: 50,
        widthCm: 80,
        clearanceDepthCm: 60,
      },
      { widthCm: 300, depthCm: 200 },
    );

    expect(rect).toEqual({
      x: 50,
      y: 140,
      width: 80,
      height: 60,
    });
  });

  it("detects bed overlap with clearance zones", () => {
    const conflicts = bedConflicts(
      {
        id: "bed-1",
        xCm: 40,
        yCm: 130,
        widthCm: 100,
        depthCm: 50,
      },
      [],
      { widthCm: 300, depthCm: 200 },
      [
        {
          id: "opening-1",
          kind: "door",
          wall: "bottom",
          offsetCm: 50,
          widthCm: 80,
          clearanceDepthCm: 60,
        },
      ],
    );

    expect(conflicts).toBe(true);
  });

  it("finds another valid position when the default auto-placement is blocked", () => {
    const position = findAvailableBedPosition(
      {
        id: "bed-2",
        xCm: 50,
        yCm: 50,
        widthCm: 90,
        depthCm: 50,
      },
      [
        {
          id: "bed-1",
          name: "Bed 1",
          xCm: 40,
          yCm: 40,
          widthCm: 90,
          depthCm: 50,
          plants: [],
        },
      ],
      { widthCm: 320, depthCm: 180 },
      [],
    );

    expect(position).not.toBeNull();
    expect(position).toEqual({ xCm: 140, yCm: 50 });
  });

  it("ensures plants remain inside their parent bed", () => {
    expect(
      isPlantInsideBed(
        {
          xCm: 80,
          yCm: 70,
        },
        {
          xCm: 40,
          yCm: 40,
          widthCm: 100,
          depthCm: 70,
        },
      ),
    ).toBe(true);

    expect(
      isPlantInsideBed(
        {
          xCm: 42,
          yCm: 44,
        },
        {
          xCm: 40,
          yCm: 40,
          widthCm: 100,
          depthCm: 70,
        },
      ),
    ).toBe(false);
  });

  it("uses the plant-specific radius when checking bed boundaries", () => {
    expect(
      isPlantInsideBed(
        {
          xCm: 52,
          yCm: 52,
        },
        {
          xCm: 40,
          yCm: 40,
          widthCm: 100,
          depthCm: 70,
        },
        12,
      ),
    ).toBe(true);

    expect(
      isPlantInsideBed(
        {
          xCm: 51,
          yCm: 52,
        },
        {
          xCm: 40,
          yCm: 40,
          widthCm: 100,
          depthCm: 70,
        },
        12,
      ),
    ).toBe(false);
  });

  it("checks rectangle overlap correctly", () => {
    expect(
      rectsOverlap({ x: 0, y: 0, width: 40, height: 40 }, { x: 30, y: 30, width: 40, height: 40 }),
    ).toBe(true);
  });

  it("detects overlapping plant placements based on planting radius", () => {
    expect(
      plantsOverlap(
        {
          xCm: 30,
          yCm: 30,
        },
        12,
        [
          {
            id: "plant-1",
            catalogItemId: "basil",
            xCm: 44,
            yCm: 30,
          },
        ],
        () => 9,
      ),
    ).toBe(true);

    expect(
      plantsOverlap(
        {
          xCm: 30,
          yCm: 30,
        },
        12,
        [
          {
            id: "plant-1",
            catalogItemId: "basil",
            xCm: 60,
            yCm: 30,
          },
        ],
        () => 9,
      ),
    ).toBe(false);
  });
});
