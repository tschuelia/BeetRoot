from datetime import datetime

from pydantic import BaseModel


class BalconyPayload(BaseModel):
    widthCm: int
    depthCm: int


class PlantCatalogItemPayload(BaseModel):
    id: str
    name: str
    category: str
    emoji: str | None = None
    color: str
    plantingRadiusCm: int
    goodPartners: list[str] = []
    badPartners: list[str] = []


class PlantPlacementPayload(BaseModel):
    id: str
    catalogItemId: str
    xCm: float
    yCm: float


class BedPayload(BaseModel):
    id: str
    name: str
    xCm: int
    yCm: int
    widthCm: int
    depthCm: int
    plants: list[PlantPlacementPayload]


class OpeningPayload(BaseModel):
    id: str
    kind: str
    wall: str
    offsetCm: int
    widthCm: int
    clearanceDepthCm: int


class ProjectPayload(BaseModel):
    id: str
    name: str
    createdAt: datetime
    updatedAt: datetime
    isSetupComplete: bool
    balcony: BalconyPayload
    beds: list[BedPayload]
    unplacedPlants: list[PlantPlacementPayload]
    openings: list[OpeningPayload]


class ProjectSummaryPayload(BaseModel):
    id: str
    name: str
    createdAt: datetime
    updatedAt: datetime
    isSetupComplete: bool
