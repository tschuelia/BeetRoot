import type { PlantCatalogItem } from "../types";

export const plantCatalog: PlantCatalogItem[] = [
  {
    id: "tomato",
    name: "Tomato",
    category: "fruit",
    emoji: "🍅",
    color: "#c63b2d",
    plantingRadiusCm: 18,
    notes: "Thrives in warm balcony beds with regular watering.",
  },
  {
    id: "strawberry",
    name: "Strawberry",
    category: "fruit",
    emoji: "🍓",
    color: "#e24d6a",
    plantingRadiusCm: 12,
    notes: "Compact and well-suited to shallow raised beds.",
  },
  {
    id: "pepper",
    name: "Bell Pepper",
    category: "fruit",
    emoji: "🫑",
    color: "#f18b29",
    plantingRadiusCm: 16,
    notes: "Needs warmth and moderate spacing.",
  },
  {
    id: "lettuce",
    name: "Lettuce",
    category: "vegetable",
    emoji: "🥬",
    color: "#79b84e",
    plantingRadiusCm: 10,
    notes: "Quick-growing choice for cooler shoulder seasons.",
  },
  {
    id: "radish",
    name: "Radish",
    category: "vegetable",
    emoji: "🫜",
    color: "#d44263",
    plantingRadiusCm: 8,
    notes: "Fast harvest and good for compact balcony beds.",
  },
  {
    id: "carrot",
    name: "Carrot",
    category: "vegetable",
    emoji: "🥕",
    color: "#e77c1f",
    plantingRadiusCm: 7,
    notes: "Prefers deeper beds with loose soil.",
  },
  {
    id: "basil",
    name: "Basil",
    category: "herb",
    emoji: "🌿",
    color: "#3f8d4b",
    plantingRadiusCm: 9,
    notes: "Pairs well with tomatoes in sunny spots.",
  },
  {
    id: "mint",
    name: "Mint",
    category: "herb",
    emoji: "🌿",
    color: "#4db287",
    plantingRadiusCm: 14,
    notes: "Vigorous grower that benefits from a defined planting zone.",
  },
];

export const getPlantCatalogItem = (catalogItemId: string | null) =>
  plantCatalog.find((item) => item.id === catalogItemId) ?? null;
