import type { PlantCatalogItem } from "../types";

export const testCatalog: PlantCatalogItem[] = [
  {
    id: "tomato",
    name: "Tomate",
    category: "fruit",
    emoji: "🍅",
    color: "#c63b2d",
    plantingRadiusCm: 18,
    goodPartners: ["basil"],
    badPartners: ["strawberry"],
  },
  {
    id: "strawberry",
    name: "Erdbeere",
    category: "fruit",
    emoji: "🍓",
    color: "#e24d6a",
    plantingRadiusCm: 12,
    goodPartners: ["basil"],
    badPartners: ["tomato"],
  },
  {
    id: "basil",
    name: "Basilikum",
    category: "herb",
    emoji: "🌿",
    color: "#3f8d4b",
    plantingRadiusCm: 9,
    goodPartners: ["tomato"],
    badPartners: [],
  },
];
