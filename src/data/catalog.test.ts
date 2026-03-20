import { beforeEach, describe, expect, it } from "vitest";
import {
  arePlantsBadPartners,
  arePlantsGoodPartners,
  clearPlantCatalog,
  getBedPartnerConflicts,
  getBedPartnerMatches,
  setPlantCatalog,
} from "./catalog";
import { testCatalog } from "../test/catalogFixture";

describe("catalog partner helpers", () => {
  beforeEach(() => {
    clearPlantCatalog();
    setPlantCatalog(testCatalog);
  });

  it("detects bad partners symmetrically", () => {
    expect(arePlantsBadPartners("tomato", "strawberry")).toBe(true);
    expect(arePlantsBadPartners("strawberry", "tomato")).toBe(true);
    expect(arePlantsBadPartners("tomato", "basil")).toBe(false);
  });

  it("detects good partners symmetrically", () => {
    expect(arePlantsGoodPartners("tomato", "basil")).toBe(true);
    expect(arePlantsGoodPartners("basil", "tomato")).toBe(true);
    expect(arePlantsGoodPartners("tomato", "strawberry")).toBe(false);
  });

  it("returns unique bad partner conflicts for a bed", () => {
    expect(getBedPartnerConflicts(["tomato", "strawberry", "tomato"])).toEqual([
      {
        leftId: "tomato",
        rightId: "strawberry",
        label: "Tomate + Erdbeere",
      },
    ]);
  });

  it("returns unique good partner matches for a bed", () => {
    expect(getBedPartnerMatches(["tomato", "basil", "tomato"])).toEqual([
      {
        leftId: "tomato",
        rightId: "basil",
        label: "Tomate + Basilikum",
      },
    ]);
  });
});
