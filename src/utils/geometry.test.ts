import { describe, expect, it } from "vitest";
import {
  bedConflicts,
  findAvailableBalconyBoxPosition,
  findAvailableBedPosition,
  isPlantInsideBed,
  openingToRect,
  plantsOverlap,
  rectsOverlap,
  resolvePlantBed,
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

  it("allows beds to overlap opening clearance zones", () => {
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

    expect(conflicts).toBe(false);
  });

  it("allows a 20 cm balcony box outside an edge when that wall has no openings", () => {
    const conflicts = bedConflicts(
      {
        id: "bed-1",
        xCm: 40,
        yCm: -20,
        widthCm: 120,
        depthCm: 20,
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

    expect(conflicts).toBe(false);
  });

  it("rejects a 20 cm balcony box outside an edge when that wall has an opening", () => {
    const conflicts = bedConflicts(
      {
        id: "bed-1",
        xCm: 40,
        yCm: -20,
        widthCm: 120,
        depthCm: 20,
      },
      [],
      { widthCm: 300, depthCm: 200 },
      [
        {
          id: "opening-1",
          kind: "window",
          wall: "top",
          offsetCm: 180,
          widthCm: 40,
          clearanceDepthCm: 40,
        },
      ],
    );

    expect(conflicts).toBe(true);
  });

  it("rejects outside placements that are not 20 cm balcony boxes", () => {
    const conflicts = bedConflicts(
      {
        id: "bed-1",
        xCm: 40,
        yCm: -25,
        widthCm: 120,
        depthCm: 25,
      },
      [],
      { widthCm: 300, depthCm: 200 },
      [],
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
    expect(position).toEqual({ xCm: 130, yCm: 50 });
  });

  it("finds a leftover gap before an existing balcony box on the same wall", () => {
    const position = findAvailableBalconyBoxPosition(
      {
        id: "bed-2",
        xCm: 100,
        yCm: -20,
        widthCm: 120,
        depthCm: 20,
      },
      "top",
      [
        {
          id: "bed-1",
          name: "Kasten 1",
          xCm: 120,
          yCm: -20,
          widthCm: 120,
          depthCm: 20,
          plants: [],
        },
      ],
      { widthCm: 320, depthCm: 180 },
      [],
    );

    expect(position).toEqual({ xCm: 0 });
  });

  it("finds a leftover gap after an existing balcony box on the same wall", () => {
    const position = findAvailableBalconyBoxPosition(
      {
        id: "bed-2",
        xCm: 100,
        yCm: -20,
        widthCm: 120,
        depthCm: 20,
      },
      "top",
      [
        {
          id: "bed-1",
          name: "Kasten 1",
          xCm: 0,
          yCm: -20,
          widthCm: 120,
          depthCm: 20,
          plants: [],
        },
      ],
      { widthCm: 320, depthCm: 180 },
      [],
    );

    expect(position).toEqual({ xCm: 120 });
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
          xCm: 40,
          yCm: 40,
        },
        {
          xCm: 40,
          yCm: 40,
          widthCm: 100,
          depthCm: 70,
        },
      ),
    ).toBe(true);
  });

  it("treats a plant as outside only when its center leaves the bed", () => {
    expect(
      isPlantInsideBed(
        {
          xCm: 140,
          yCm: 110,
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
          xCm: 140.1,
          yCm: 110,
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

  it("prefers the smaller matching container on a shared bed-box edge", () => {
    expect(
      resolvePlantBed(
        { xCm: 60, yCm: 0 },
        [
          {
            id: "bed-1",
            xCm: 0,
            yCm: 0,
            widthCm: 120,
            depthCm: 60,
          },
          {
            id: "box-1",
            xCm: 0,
            yCm: -20,
            widthCm: 120,
            depthCm: 20,
          },
        ],
      )?.id,
    ).toBe("box-1");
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
