import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { DoorOpen, Flower2, Grip, Grid2x2, Heart, RotateCcw, RotateCw, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { ReactNode } from "react";
import { PlantLegendMarker, PlantSvgMarker } from "./PlantMarker";
import {
  getBedPartnerConflicts,
  getBedPartnerMatches,
  plantCatalog,
} from "../data/catalog";
import { getPlantCatalogItem } from "../data/catalog";
import type { Balcony, Bed, Opening, PlantPlacement, Project, Rect } from "../types";
import {
  BALCONY_BOX_WIDTH_CM,
  clampOpening,
  DEFAULT_PLANTING_RADIUS_CM,
  findAvailableBalconyBoxPosition,
  getBalconyBoxWall,
  isBalconyBoxBed,
  isPlantInsideBed,
  openingToRect,
  openingWallLine,
  resolvePlantBed,
  resizeBed,
} from "../utils/geometry";
import { createDefaultBalconyBox } from "../utils/project";

type ResizeHandle = "right" | "bottom" | "bottom-right" | "top-left" | "bottom-left";

interface PlannerCanvasProps {
  project: Project;
  selectedBedId: string | null;
  selectedOpeningId: string | null;
  selectedPlantId: string | null;
  selectedPlantBedId: string | null;
  onSelectBed: (bedId: string | null) => void;
  onSelectOpening: (openingId: string | null) => void;
  onSelectPlant: (bedId: string | null, plantId: string | null) => void;
  onAddBed: (updates?: Partial<Bed>) => boolean;
  onRemoveBed: (bedId: string) => void;
  onUpdateBed: (bedId: string, updates: Partial<Bed>) => boolean;
  onUpdateBalcony: (updates: Partial<Balcony>) => void;
  onAddOpening: (updates?: Partial<Opening>) => void;
  onRemoveOpening: (openingId: string) => void;
  onUpdateOpening: (openingId: string, updates: Partial<Opening>) => void;
  onBeginHistoryTransaction: () => void;
  onCommitHistoryTransaction: () => void;
  onCompleteSetup: () => void;
  onOpenPlantSummary: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onAddUnplacedPlant: (catalogItemId: string, xCm: number, yCm: number) => string | null;
  onUpdateUnplacedPlant: (plantId: string, xCm: number, yCm: number) => boolean;
  onPlaceUnplacedPlant: (plantId: string, bedId: string, xCm: number, yCm: number) => boolean;
  onRemoveUnplacedPlant: (plantId: string) => void;
  onMovePlant: (
    sourceBedId: string,
    plantId: string,
    targetBedId: string,
    xCm: number,
    yCm: number,
  ) => boolean;
  onRemovePlant: (bedId: string, plantId: string) => void;
}

const VIEWBOX_SIZE = 1000;
const MIN_NEW_BED_SIZE_CM = 15;
const SETUP_VIEWBOX_MARGIN_CM = 28;
const PLANNING_VIEWBOX_MARGIN_CM = 32;
const DIMENSION_TICK_HALF_CM = 4;
const DIMENSION_LABEL_OFFSET_CM = 6;
const SELECTED_OPENING_STROKE = "#2563eb";
const SELECTED_OPENING_FILL = "rgb(37 99 235 / 0.14)";
const OPENING_ICON_SIZE = 16;
const BED_EDGE_HIT_SIZE_CM = 6;

const balconyBoxMeasurement = (bed: Bed, balcony: Balcony) => {
  const wall = getBalconyBoxWall(
    {
      x: bed.xCm,
      y: bed.yCm,
      width: bed.widthCm,
      height: bed.depthCm,
    },
    balcony,
  );
  if (!wall) {
    return null;
  }

  const lengthCm = wall === "top" || wall === "bottom" ? bed.widthCm : bed.depthCm;
  const offsetCm = wall === "top" || wall === "bottom" ? bed.xCm : bed.yCm;
  const spanCm = wall === "top" || wall === "bottom" ? balcony.widthCm : balcony.depthCm;

  return {
    wall,
    lengthCm,
    offsetCm,
    remainingCm: Math.max(0, spanCm - offsetCm - lengthCm),
  };
};

const openingMeasurement = (opening: Opening, balcony: Balcony) => {
  const safeOpening = clampOpening(opening, balcony);
  const remainingCm =
    safeOpening.wall === "left" || safeOpening.wall === "right"
      ? Math.max(0, balcony.depthCm - safeOpening.offsetCm - safeOpening.widthCm)
      : Math.max(0, balcony.widthCm - safeOpening.offsetCm - safeOpening.widthCm);

  return {
    offsetCm: safeOpening.offsetCm,
    remainingCm,
  };
};

const dimensionLabel = (valueCm: number) => `${Math.round(valueCm)} cm`;

const getPlantsInsideBed = (bed: Bed) =>
  bed.plants.filter((plant) =>
    isPlantInsideBed(
      plant,
      bed,
      getPlantCatalogItem(plant.catalogItemId)?.plantingRadiusCm ?? DEFAULT_PLANTING_RADIUS_CM,
    )
  );

export function PlannerCanvas({
  project,
  selectedBedId,
  selectedOpeningId,
  selectedPlantId,
  selectedPlantBedId,
  onSelectBed,
  onSelectOpening,
  onSelectPlant,
  onAddBed,
  onRemoveBed,
  onUpdateBed,
  onUpdateBalcony,
  onAddOpening,
  onRemoveOpening,
  onUpdateOpening,
  onBeginHistoryTransaction,
  onCommitHistoryTransaction,
  onCompleteSetup,
  onOpenPlantSummary,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onAddUnplacedPlant,
  onUpdateUnplacedPlant,
  onPlaceUnplacedPlant,
  onRemoveUnplacedPlant,
  onMovePlant,
  onRemovePlant,
}: PlannerCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const plannerRef = useRef<HTMLDivElement | null>(null);
  const plantMenuRef = useRef<HTMLDivElement | null>(null);
  const [draftBed, setDraftBed] = useState<Rect | null>(null);
  const [isPlantMenuOpen, setIsPlantMenuOpen] = useState(false);
  const [plantSearch, setPlantSearch] = useState("");
  const [resizeBedId, setResizeBedId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    kind: "opening" | "bed" | "plant";
    openingId?: string;
    bedId?: string;
    plantId?: string;
    x: number;
    y: number;
  } | null>(null);
  const [hoverTooltip, setHoverTooltip] = useState<{
    content: ReactNode;
    x: number;
    y: number;
  } | null>(null);
  const longestSide = Math.max(project.balcony.widthCm, project.balcony.depthCm, 1);
  const scale = useMemo(() => VIEWBOX_SIZE / longestSide, [longestSide]);
  const setupMargin = project.isSetupComplete
    ? PLANNING_VIEWBOX_MARGIN_CM
    : SETUP_VIEWBOX_MARGIN_CM;
  const bedsInteractive = project.isSetupComplete;
  const openingsInteractive = !project.isSetupComplete;
  const viewBoxWidth = Math.max(project.balcony.widthCm + setupMargin * 2, 1) * scale;
  const viewBoxHeight = Math.max(project.balcony.depthCm + setupMargin * 2, 1) * scale;
  const viewBoxMinX = -setupMargin * scale;
  const viewBoxMinY = -setupMargin * scale;
  const defaultPendingPlantPosition = {
    xCm: project.balcony.widthCm / 2,
    yCm: -Math.max(12, PLANNING_VIEWBOX_MARGIN_CM / 2),
  };
  const addUnplacedPlant = (catalogItemId: string, position?: { xCm: number; yCm: number }) => {
    return onAddUnplacedPlant(
      catalogItemId,
      position?.xCm ?? defaultPendingPlantPosition.xCm,
      position?.yCm ?? defaultPendingPlantPosition.yCm,
    );
  };
  const duplicatePlant = (catalogItemId: string, position?: { xCm: number; yCm: number }) => {
    addUnplacedPlant(catalogItemId, position);
  };
  const getPlantRadiusCm = (catalogItemId: string | null) =>
    getPlantCatalogItem(catalogItemId)?.plantingRadiusCm ?? DEFAULT_PLANTING_RADIUS_CM;

  const normalizedPlantSearch = plantSearch.trim().toLowerCase();
  const filteredFruitItems = useMemo(
    () =>
      plantCatalog.filter(
        (item) =>
          item.category === "fruit" &&
          (!normalizedPlantSearch || item.name.toLowerCase().includes(normalizedPlantSearch)),
      ),
    [normalizedPlantSearch],
  );
  const filteredVegetableItems = useMemo(
    () =>
      plantCatalog.filter(
        (item) =>
          item.category === "vegetable" &&
          (!normalizedPlantSearch || item.name.toLowerCase().includes(normalizedPlantSearch)),
      ),
    [normalizedPlantSearch],
  );
  const filteredHerbItems = useMemo(
    () =>
      plantCatalog.filter(
        (item) =>
          item.category === "herb" &&
          (!normalizedPlantSearch || item.name.toLowerCase().includes(normalizedPlantSearch)),
      ),
    [normalizedPlantSearch],
  );

  useEffect(() => {
    if (!contextMenu) {
      return;
    }

    const closeMenu = () => setContextMenu(null);
    window.addEventListener("pointerdown", closeMenu);
    return () => window.removeEventListener("pointerdown", closeMenu);
  }, [contextMenu]);

  useEffect(() => {
    if (!isPlantMenuOpen) {
      return;
    }

    const closeMenu = (event: PointerEvent) => {
      if (!plantMenuRef.current?.contains(event.target as Node)) {
        setIsPlantMenuOpen(false);
      }
    };

    window.addEventListener("pointerdown", closeMenu);
    return () => window.removeEventListener("pointerdown", closeMenu);
  }, [isPlantMenuOpen]);

  const toWorldPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) {
      return null;
    }
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    const screenMatrix = svg.getScreenCTM();
    if (!screenMatrix) {
      return null;
    }
    return point.matrixTransform(screenMatrix.inverse());
  };

  const updateHoverTooltip = (event: ReactPointerEvent<Element>, content: ReactNode) => {
    const bounds = plannerRef.current?.getBoundingClientRect();
    if (!bounds) {
      return;
    }

    setHoverTooltip({
      content,
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    });
  };

  const startDrag = (
    event: ReactPointerEvent<SVGGraphicsElement | HTMLElement>,
    bed: Bed,
    mode: { kind: "move" } | { kind: "resize"; handle: ResizeHandle },
  ) => {
    event.stopPropagation();
    onSelectBed(bed.id);
    const startPoint = toWorldPoint(event.clientX, event.clientY);
    if (!startPoint) {
      return;
    }

    const initial = { ...bed };
    const balconyBoxWall = isBalconyBoxBed(bed, project.balcony)
      ? getBalconyBoxWall(
          {
            x: bed.xCm,
            y: bed.yCm,
            width: bed.widthCm,
            height: bed.depthCm,
          },
          project.balcony,
        )
      : null;
    onBeginHistoryTransaction();
    event.currentTarget.setPointerCapture(event.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const point = toWorldPoint(moveEvent.clientX, moveEvent.clientY);
      if (!point) {
        return;
      }

      const deltaX = point.x - startPoint.x;
      const deltaY = point.y - startPoint.y;
      if (balconyBoxWall) {
        if (mode.kind === "move") {
          if (balconyBoxWall === "top" || balconyBoxWall === "bottom") {
            onUpdateBed(bed.id, {
              xCm: initial.xCm + deltaX / scale,
              yCm: initial.yCm,
            });
          } else {
            onUpdateBed(bed.id, {
              xCm: initial.xCm,
              yCm: initial.yCm + deltaY / scale,
            });
          }
          return;
        }

        if (balconyBoxWall === "top" || balconyBoxWall === "bottom") {
          const nextWidthCm =
            mode.handle === "bottom-left"
              ? initial.widthCm - deltaX / scale
              : initial.widthCm + deltaX / scale;
          const nextXCm =
            mode.handle === "bottom-left" ? initial.xCm + deltaX / scale : initial.xCm;

          onUpdateBed(bed.id, {
            xCm: nextXCm,
            yCm: initial.yCm,
            widthCm: nextWidthCm,
            depthCm: BALCONY_BOX_WIDTH_CM,
          });
          return;
        }

        const nextDepthCm =
          mode.handle === "bottom-left"
            ? initial.depthCm - deltaY / scale
            : initial.depthCm + deltaY / scale;
        const nextYCm = mode.handle === "bottom-left" ? initial.yCm + deltaY / scale : initial.yCm;

        onUpdateBed(bed.id, {
          xCm: initial.xCm,
          yCm: nextYCm,
          widthCm: BALCONY_BOX_WIDTH_CM,
          depthCm: nextDepthCm,
        });
        return;
      }

      if (mode.kind === "move") {
        onUpdateBed(bed.id, {
          xCm: initial.xCm + deltaX / scale,
          yCm: initial.yCm + deltaY / scale,
        });
        return;
      }

      const resized = resizeBed(initial, mode.handle, deltaX / scale, deltaY / scale);
      onUpdateBed(bed.id, resized);
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      onCommitHistoryTransaction();
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
  };

  const startBalconyResize = (
    event: ReactPointerEvent<SVGGraphicsElement>,
    handle: "right" | "bottom" | "bottom-right",
  ) => {
    if (project.isSetupComplete) {
      return;
    }

    event.stopPropagation();
    const startPoint = toWorldPoint(event.clientX, event.clientY);
    if (!startPoint) {
      return;
    }

    const initialBalcony = project.balcony;
    const initialBed: Bed = {
      id: "balcony",
      name: "Balcony",
      xCm: 0,
      yCm: 0,
      widthCm: initialBalcony.widthCm,
      depthCm: initialBalcony.depthCm,
      plants: [],
    };

    onBeginHistoryTransaction();
    event.currentTarget.setPointerCapture(event.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const point = toWorldPoint(moveEvent.clientX, moveEvent.clientY);
      if (!point) {
        return;
      }

      const deltaX = point.x - startPoint.x;
      const deltaY = point.y - startPoint.y;
      const resized = resizeBed(initialBed, handle, deltaX / scale, deltaY / scale);

      onUpdateBalcony({
        widthCm: resized.widthCm,
        depthCm: resized.depthCm,
      });
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      onCommitHistoryTransaction();
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
  };

  const startUnplacedPlantDrag = (
    event: ReactPointerEvent<SVGGraphicsElement>,
    plant: PlantPlacement,
  ) => {
    const plantRadiusCm = getPlantRadiusCm(plant.catalogItemId);
    event.preventDefault();
    event.stopPropagation();
    onBeginHistoryTransaction();
    event.currentTarget.setPointerCapture(event.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const point = toWorldPoint(moveEvent.clientX, moveEvent.clientY);
      if (!point) {
        return;
      }

      onUpdateUnplacedPlant(plant.id, point.x / scale, point.y / scale);
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);

      const point = toWorldPoint(upEvent.clientX, upEvent.clientY);
      if (!point) {
        onCommitHistoryTransaction();
        return;
      }

      const placement = {
        xCm: point.x / scale,
        yCm: point.y / scale,
      };
      const targetBed = resolvePlantBed(placement, project.beds);

      if (targetBed && onPlaceUnplacedPlant(plant.id, targetBed.id, placement.xCm, placement.yCm)) {
        onSelectBed(targetBed.id);
        onCommitHistoryTransaction();
        return;
      }

      onUpdateUnplacedPlant(plant.id, placement.xCm, placement.yCm);
      onCommitHistoryTransaction();
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
  };

  const startPlacedPlantDrag = (
    event: ReactPointerEvent<SVGGraphicsElement>,
    sourceBed: Bed,
    plant: PlantPlacement,
  ) => {
    const plantRadiusCm = getPlantRadiusCm(plant.catalogItemId);
    let currentBedId = sourceBed.id;

    event.preventDefault();
    event.stopPropagation();
    onBeginHistoryTransaction();
    event.currentTarget.setPointerCapture(event.pointerId);

    const movePlantToPointer = (clientX: number, clientY: number) => {
      const point = toWorldPoint(clientX, clientY);
      if (!point) {
        return;
      }

      const placement = {
        xCm: point.x / scale,
        yCm: point.y / scale,
      };
      const targetBed = resolvePlantBed(placement, project.beds);

      const nextBedId = targetBed?.id ?? currentBedId;
      if (onMovePlant(currentBedId, plant.id, nextBedId, placement.xCm, placement.yCm)) {
        currentBedId = nextBedId;
      }
    };

    const handlePointerMove = (moveEvent: PointerEvent) => {
      movePlantToPointer(moveEvent.clientX, moveEvent.clientY);
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      movePlantToPointer(upEvent.clientX, upEvent.clientY);
      onCommitHistoryTransaction();
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
  };

  const selectBedForResize = (event: ReactPointerEvent<SVGGraphicsElement>, bedId: string) => {
    event.stopPropagation();
    onSelectBed(bedId);
    setResizeBedId(bedId);
  };

  const startBedDrawing = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!project.isSetupComplete) {
      return;
    }

    const startPoint = toWorldPoint(event.clientX, event.clientY);
    if (!startPoint) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    let moved = false;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const point = toWorldPoint(moveEvent.clientX, moveEvent.clientY);
      if (!point) {
        return;
      }

      moved = true;
      const startX = startPoint.x / scale;
      const startY = startPoint.y / scale;
      const endX = point.x / scale;
      const endY = point.y / scale;

      setDraftBed({
        x: Math.min(startX, endX),
        y: Math.min(startY, endY),
        width: Math.abs(endX - startX),
        height: Math.abs(endY - startY),
      });
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);

      const point = toWorldPoint(upEvent.clientX, upEvent.clientY);
      setDraftBed(null);

      if (!point) {
        return;
      }

      const startX = startPoint.x / scale;
      const startY = startPoint.y / scale;
      const endX = point.x / scale;
      const endY = point.y / scale;
      const widthCm = Math.abs(endX - startX);
      const depthCm = Math.abs(endY - startY);

      if (!moved || widthCm <= MIN_NEW_BED_SIZE_CM || depthCm <= MIN_NEW_BED_SIZE_CM) {
        return;
      }

      onAddBed({
        name: `Beet ${project.beds.length + 1}`,
        xCm: Math.min(startX, endX),
        yCm: Math.min(startY, endY),
        widthCm,
        depthCm,
      });
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
  };

  const startOpeningDrag = (event: ReactPointerEvent<SVGGraphicsElement>, opening: Opening) => {
    if (!openingsInteractive) {
      return;
    }

    event.stopPropagation();
    onSelectOpening(opening.id);
    onBeginHistoryTransaction();
    event.currentTarget.setPointerCapture(event.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const point = toWorldPoint(moveEvent.clientX, moveEvent.clientY);
      if (!point) {
        return;
      }

      const offsetCm =
        opening.wall === "left" || opening.wall === "right"
          ? point.y / scale - opening.widthCm / 2
          : point.x / scale - opening.widthCm / 2;

      onUpdateOpening(opening.id, { offsetCm });
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      onCommitHistoryTransaction();
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b bg-background px-4 py-3 md:px-6">
        {!project.isSetupComplete ? (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold">Planungsfläche</h2>
                </div>
                <p className="text-sm text-muted-foreground">
                  Balkon {project.balcony.widthCm} x {project.balcony.depthCm} cm
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  className="h-8 w-8"
                  variant="outline"
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  aria-label="Rückgängig"
                  title="Rückgängig"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
                <Button
                  className="h-8 w-8"
                  variant="outline"
                  type="button"
                  onClick={onRedo}
                  disabled={!canRedo}
                  aria-label="Wiederholen"
                  title="Wiederholen"
                >
                  <RotateCw className="h-4 w-4" />
                </Button>
                <Button type="button" onClick={onCompleteSetup}>
                  Planung starten
                </Button>
              </div>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Nutze die kleinen Tür-Symbole an jeder Balkonkante, um Türen oder Fenster hinzuzufügen.
              Ziehe ein Element zum Verschieben und öffne per Rechtsklick Typ- oder
              Löschoptionen.
            </p>
          </>
        ) : (
          <>
            <div className="mt-3 grid gap-3 md:grid-cols-[180px_auto] md:items-end md:justify-between">
              <div className="grid gap-2">
                <div ref={plantMenuRef} className="relative">
                  <button
                    id="plant-item"
                    type="button"
                    className="flex h-8 w-full items-center justify-between rounded-lg border border-input bg-transparent px-2.5 text-left text-sm"
                    onClick={() => {
                      setIsPlantMenuOpen((open) => !open);
                      setPlantSearch("");
                    }}
                  >
                    <span
                      className={cn("flex items-center gap-2 text-muted-foreground")}
                    >
                      <span>Pflanze hinzufügen</span>
                    </span>
                    <span className="text-muted-foreground">⌄</span>
                  </button>
                  {isPlantMenuOpen ? (
                    <div className="absolute top-full left-0 z-20 mt-2 w-full min-w-[280px] rounded-lg border bg-popover p-2 shadow-md ring-1 ring-foreground/10">
                      <input
                        autoFocus
                        type="text"
                        value={plantSearch}
                        onChange={(event) => setPlantSearch(event.target.value)}
                        placeholder="Pflanzen suchen"
                        className="mb-2 h-8 w-full rounded-md border bg-background px-2 text-sm outline-none focus-visible:border-ring"
                      />
                      <div className="max-h-72 space-y-2 overflow-y-auto">
                        <div>
                          <div className="px-1.5 py-1 text-xs text-muted-foreground">Obst</div>
                          <div className="space-y-1">
                            {filteredFruitItems.length > 0 ? (
                              filteredFruitItems.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                                  onClick={() => {
                                    addUnplacedPlant(item.id);
                                    setIsPlantMenuOpen(false);
                                    setPlantSearch("");
                                  }}
                                >
                                  <PlantLegendMarker item={item} />
                                  <span>{item.name}</span>
                                </button>
                              ))
                            ) : (
                              <div className="px-2 py-1 text-sm text-muted-foreground">
                                Kein Obst gefunden.
                              </div>
                            )}
                          </div>
                        </div>
                        <div>
                          <div className="px-1.5 py-1 text-xs text-muted-foreground">
                            Gemüse
                          </div>
                          <div className="space-y-1">
                            {filteredVegetableItems.length > 0 ? (
                              filteredVegetableItems.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                                  onClick={() => {
                                    addUnplacedPlant(item.id);
                                    setIsPlantMenuOpen(false);
                                    setPlantSearch("");
                                  }}
                                >
                                  <PlantLegendMarker item={item} />
                                  <span>{item.name}</span>
                                </button>
                              ))
                            ) : (
                              <div className="px-2 py-1 text-sm text-muted-foreground">
                                Kein Gemüse gefunden.
                              </div>
                            )}
                          </div>
                        </div>
                        <div>
                          <div className="px-1.5 py-1 text-xs text-muted-foreground">Kräuter</div>
                          <div className="space-y-1">
                            {filteredHerbItems.length > 0 ? (
                              filteredHerbItems.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                                  onClick={() => {
                                    addUnplacedPlant(item.id);
                                    setIsPlantMenuOpen(false);
                                    setPlantSearch("");
                                  }}
                                >
                                  <PlantLegendMarker item={item} />
                                  <span>{item.name}</span>
                                </button>
                              ))
                            ) : (
                              <div className="px-2 py-1 text-sm text-muted-foreground">
                                Keine Kräuter gefunden.
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                  className="h-8 px-3"
                  variant="outline"
                  type="button"
                  onClick={onOpenPlantSummary}
                >
                  Pflanzenübersicht
                </Button>
                </div>
                <Button
                  className="h-8 w-8"
                  variant="outline"
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  aria-label="Rückgängig"
                  title="Rückgängig"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
                <Button
                  className="h-8 w-8"
                  variant="outline"
                  type="button"
                  onClick={onRedo}
                  disabled={!canRedo}
                  aria-label="Wiederholen"
                  title="Wiederholen"
                >
                  <RotateCw className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      <div ref={plannerRef} className="relative min-h-0 flex-1 overflow-auto bg-muted/20">
        <div
          className={
            project.isSetupComplete
              ? "h-full w-full p-3 md:p-4"
              : "flex h-full w-full items-start justify-center px-6 py-6"
          }
        >
          <svg
            ref={svgRef}
            className={
              project.isSetupComplete
                ? "block h-full min-h-[calc(100vh-180px)] w-full select-none"
                : "block h-auto max-h-[calc(100vh-240px)] w-full select-none"
            }
            viewBox={`${viewBoxMinX} ${viewBoxMinY} ${viewBoxWidth} ${viewBoxHeight}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Balkon-Planungsfläche"
            onPointerDown={(event) => {
              onSelectBed(null);
              onSelectOpening(null);
              onSelectPlant(null, null);
              setResizeBedId(null);
              startBedDrawing(event);
            }}
          >
            <rect
              x={0}
              y={0}
              width={project.balcony.widthCm * scale}
              height={project.balcony.depthCm * scale}
              className="fill-white stroke-border [stroke-width:6px]"
            />

            {!project.isSetupComplete ? (
              <>
                <foreignObject
                  x={0}
                  y={(project.balcony.depthCm + 6) * scale}
                  width={Math.max(140, project.balcony.widthCm * scale)}
                  height={42}
                >
                  <div
                    className="flex w-full items-center justify-center"
                    onPointerDown={(event) => event.stopPropagation()}
                  >
                    <label className="flex items-center gap-1 rounded-md border bg-background/95 p-1 text-[11px] text-muted-foreground shadow-sm">
                      <span>W</span>
                      <input
                        className="h-6 w-16 rounded border bg-background px-2 text-xs text-foreground"
                        type="text"
                        inputMode="numeric"
                        value={project.balcony.widthCm}
                        onChange={(event) =>
                          onUpdateBalcony({
                            widthCm: Number(event.target.value || 0),
                          })
                        }
                      />
                    </label>
                  </div>
                </foreignObject>
                <foreignObject
                  x={(project.balcony.widthCm + 6) * scale}
                  y={0}
                  width={48}
                  height={Math.max(56, project.balcony.depthCm * scale)}
                >
                  <div
                    className="flex h-full items-center justify-center"
                    onPointerDown={(event) => event.stopPropagation()}
                  >
                    <label className="flex items-center gap-1 rounded-md border bg-background/95 p-1 text-[11px] text-muted-foreground shadow-sm [writing-mode:vertical-rl]">
                      <span>H</span>
                      <input
                        className="h-6 w-14 rounded border bg-background px-1 text-xs text-foreground [writing-mode:horizontal-tb]"
                        type="text"
                        inputMode="numeric"
                        value={project.balcony.depthCm}
                        onChange={(event) =>
                          onUpdateBalcony({
                            depthCm: Number(event.target.value || 0),
                          })
                        }
                      />
                    </label>
                  </div>
                </foreignObject>
                {[
                  { id: "right", x: project.balcony.widthCm, y: project.balcony.depthCm / 2 },
                  { id: "bottom", x: project.balcony.widthCm / 2, y: project.balcony.depthCm },
                  { id: "bottom-right", x: project.balcony.widthCm, y: project.balcony.depthCm },
                ].map((handle) => (
                  <rect
                    key={handle.id}
                    data-testid={`balcony-resize-${handle.id}`}
                    x={handle.x * scale - 6}
                    y={handle.y * scale - 6}
                    width={12}
                    height={12}
                    rx={4}
                    className="fill-background stroke-border [stroke-width:1.5px]"
                    onPointerDown={(event) =>
                      startBalconyResize(event, handle.id as "right" | "bottom" | "bottom-right")
                    }
                  />
                ))}
              </>
            ) : null}
            {project.isSetupComplete ? (
              <>
                <foreignObject
                  x={0}
                  y={(project.balcony.depthCm + 6) * scale}
                  width={Math.max(140, project.balcony.widthCm * scale)}
                  height={36}
                >
                  <div className="flex w-full items-center justify-center">
                    <div className="rounded-md border bg-background/95 px-2 py-1 text-[11px] text-muted-foreground shadow-sm">
                      W {project.balcony.widthCm} cm
                    </div>
                  </div>
                </foreignObject>
                <foreignObject
                  x={(project.balcony.widthCm + 6) * scale}
                  y={0}
                  width={40}
                  height={Math.max(56, project.balcony.depthCm * scale)}
                >
                  <div className="flex h-full items-center justify-center">
                    <div className="rounded-md border bg-background/95 px-2 py-1 text-[11px] text-muted-foreground shadow-sm [writing-mode:vertical-rl]">
                      H {project.balcony.depthCm} cm
                    </div>
                  </div>
                </foreignObject>
                {(
                  [
                    {
                      wall: "top",
                      x: project.balcony.widthCm * 0.5,
                      y: 0,
                    },
                    {
                      wall: "right",
                      x: project.balcony.widthCm,
                      y: project.balcony.depthCm * 0.5,
                    },
                    {
                      wall: "bottom",
                      x: project.balcony.widthCm * 0.5,
                      y: project.balcony.depthCm,
                    },
                    {
                      wall: "left",
                      x: 0,
                      y: project.balcony.depthCm * 0.5,
                    },
                  ] as const
                ).map((edge) => (
                  <foreignObject
                    key={`box-${edge.wall}`}
                    x={edge.x * scale - 18}
                    y={edge.y * scale - 18}
                    width={36}
                    height={36}
                  >
                    <button
                      type="button"
                      title="Balkonkasten hinzufügen"
                      aria-label="Balkonkasten hinzufügen"
                      className="flex h-9 w-9 items-center justify-center rounded-full border bg-background/95 text-foreground shadow-sm transition hover:bg-accent"
                      onPointerDown={(event) => {
                        event.stopPropagation();
                      }}
                      onClick={(event) => {
                        event.stopPropagation();
                        const nextBox = createDefaultBalconyBox(
                          edge.wall,
                          project.balcony,
                          project.beds.filter((bed) => isBalconyBoxBed(bed, project.balcony)).length,
                        );
                        const availablePosition = findAvailableBalconyBoxPosition(
                          nextBox,
                          edge.wall,
                          project.beds,
                          project.balcony,
                          project.openings,
                        );

                        if (!availablePosition) {
                          return;
                        }

                        onAddBed({
                          ...nextBox,
                          ...availablePosition,
                        });
                      }}
                    >
                      <Flower2 className="h-4 w-4" />
                    </button>
                  </foreignObject>
                ))}
              </>
            ) : null}

            {project.openings.map((opening) => {
              const rect = openingToRect(opening, project.balcony);
              const line = openingWallLine(opening, project.balcony);
              const measurement = openingMeasurement(opening, project.balcony);
              return (
                <g
                  key={opening.id}
                  data-testid={`opening-${opening.id}`}
                  style={openingsInteractive ? undefined : { pointerEvents: "none" }}
                  onClick={
                    openingsInteractive
                      ? (event) => {
                          event.stopPropagation();
                          onSelectOpening(opening.id);
                        }
                      : undefined
                  }
                  onContextMenu={
                    openingsInteractive
                      ? (event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          onSelectOpening(opening.id);
                          const bounds = plannerRef.current?.getBoundingClientRect();
                          setContextMenu({
                            kind: "opening",
                            openingId: opening.id,
                            x: bounds ? event.clientX - bounds.left : event.clientX,
                            y: bounds ? event.clientY - bounds.top : event.clientY,
                          });
                        }
                      : undefined
                  }
                  onPointerDown={
                    openingsInteractive ? (event) => startOpeningDrag(event, opening) : undefined
                  }
                >
                  <rect
                    x={rect.x * scale}
                    y={rect.y * scale}
                    width={rect.width * scale}
                    height={rect.height * scale}
                    fill={selectedOpeningId === opening.id ? SELECTED_OPENING_FILL : undefined}
                    stroke={selectedOpeningId === opening.id ? SELECTED_OPENING_STROKE : undefined}
                    className={
                      selectedOpeningId === opening.id
                        ? "[stroke-dasharray:10_8]"
                        : "fill-muted stroke-border [stroke-dasharray:10_8]"
                    }
                  />
                  <line
                    x1={line.x1 * scale}
                    y1={line.y1 * scale}
                    x2={line.x2 * scale}
                    y2={line.y2 * scale}
                    stroke={
                      selectedOpeningId === opening.id
                        ? SELECTED_OPENING_STROKE
                        : opening.kind === "door"
                          ? "var(--color-foreground)"
                          : "var(--color-muted-foreground)"
                    }
                    strokeWidth={selectedOpeningId === opening.id ? 12 : 10}
                    strokeLinecap="round"
                    className={
                      selectedOpeningId === opening.id ? "" : opening.kind === "door" ? "" : ""
                    }
                  />
                  <foreignObject
                    x={((line.x1 + line.x2) / 2) * scale - OPENING_ICON_SIZE / 2}
                    y={((line.y1 + line.y2) / 2) * scale - OPENING_ICON_SIZE / 2}
                    width={OPENING_ICON_SIZE}
                    height={OPENING_ICON_SIZE}
                  >
                    <div
                      className={`flex h-4 w-4 items-center justify-center rounded-sm border bg-background/95 shadow-sm ${
                        selectedOpeningId === opening.id
                          ? "border-blue-600 text-blue-600"
                          : "border-border text-foreground"
                      }`}
                      onPointerDown={(event) => event.stopPropagation()}
                    >
                      {opening.kind === "door" ? (
                        <DoorOpen className="h-3 w-3" />
                      ) : (
                        <Grid2x2 className="h-3 w-3" />
                      )}
                    </div>
                  </foreignObject>
                  {openingsInteractive && selectedOpeningId === opening.id ? (
                    opening.wall === "top" || opening.wall === "bottom" ? (
                      <foreignObject
                        x={
                          (opening.offsetCm + opening.widthCm / 2) * scale -
                          Math.max(120, opening.widthCm * scale) / 2
                        }
                        y={(opening.wall === "top" ? -20 : project.balcony.depthCm + 8) * scale}
                        width={Math.max(120, opening.widthCm * scale)}
                        height={36}
                      >
                        <div
                          className="flex w-full items-center justify-center"
                          onPointerDown={(event) => event.stopPropagation()}
                        >
                          <label className="flex items-center gap-1 rounded-md border bg-background/95 p-1 text-[11px] text-muted-foreground shadow-sm">
                            <span>W</span>
                            <input
                              className="h-6 w-16 rounded border bg-background px-2 text-xs text-foreground"
                              type="text"
                              inputMode="numeric"
                              value={opening.widthCm}
                              onChange={(event) =>
                                onUpdateOpening(opening.id, {
                                  widthCm: Number(event.target.value || 0),
                                })
                              }
                            />
                          </label>
                        </div>
                      </foreignObject>
                    ) : (
                      <foreignObject
                        x={(opening.wall === "left" ? 8 : project.balcony.widthCm - 48) * scale}
                        y={
                          (opening.offsetCm + opening.widthCm / 2) * scale -
                          Math.max(72, opening.widthCm * scale) / 2
                        }
                        width={40}
                        height={Math.max(72, opening.widthCm * scale)}
                      >
                        <div
                          className="flex h-full items-center justify-center"
                          onPointerDown={(event) => event.stopPropagation()}
                        >
                          <label className="flex items-center gap-1 rounded-md border bg-background/95 p-1 text-[11px] text-muted-foreground shadow-sm [writing-mode:vertical-rl]">
                            <span>W</span>
                            <input
                              className="h-6 w-14 rounded border bg-background px-1 text-xs text-foreground [writing-mode:horizontal-tb]"
                              type="text"
                              inputMode="numeric"
                              value={opening.widthCm}
                              onChange={(event) =>
                                onUpdateOpening(opening.id, {
                                  widthCm: Number(event.target.value || 0),
                                })
                              }
                            />
                          </label>
                        </div>
                      </foreignObject>
                    )
                  ) : null}
                  {!project.isSetupComplete ? (
                    <>
                      {opening.wall === "top" || opening.wall === "bottom" ? (
                        <>
                          <g className="stroke-muted-foreground fill-none [stroke-width:2px]">
                            <line
                              x1={0}
                              y1={line.y1 * scale}
                              x2={opening.offsetCm * scale}
                              y2={line.y1 * scale}
                            />
                            <line
                              x1={0}
                              y1={line.y1 * scale - DIMENSION_TICK_HALF_CM}
                              x2={0}
                              y2={line.y1 * scale + DIMENSION_TICK_HALF_CM}
                            />
                            <line
                              x1={opening.offsetCm * scale}
                              y1={line.y1 * scale - DIMENSION_TICK_HALF_CM}
                              x2={opening.offsetCm * scale}
                              y2={line.y1 * scale + DIMENSION_TICK_HALF_CM}
                            />
                          </g>
                          <text
                            x={(opening.offsetCm / 2) * scale}
                            y={
                              (opening.wall === "top"
                                ? -DIMENSION_LABEL_OFFSET_CM
                                : project.balcony.depthCm + DIMENSION_LABEL_OFFSET_CM) * scale
                            }
                            textAnchor="middle"
                            className="fill-muted-foreground text-[11px] font-medium"
                          >
                            {dimensionLabel(measurement.offsetCm)}
                          </text>

                          <g className="stroke-muted-foreground fill-none [stroke-width:2px]">
                            <line
                              x1={(opening.offsetCm + opening.widthCm) * scale}
                              y1={line.y1 * scale}
                              x2={project.balcony.widthCm * scale}
                              y2={line.y1 * scale}
                            />
                            <line
                              x1={(opening.offsetCm + opening.widthCm) * scale}
                              y1={line.y1 * scale - DIMENSION_TICK_HALF_CM}
                              x2={(opening.offsetCm + opening.widthCm) * scale}
                              y2={line.y1 * scale + DIMENSION_TICK_HALF_CM}
                            />
                            <line
                              x1={project.balcony.widthCm * scale}
                              y1={line.y1 * scale - DIMENSION_TICK_HALF_CM}
                              x2={project.balcony.widthCm * scale}
                              y2={line.y1 * scale + DIMENSION_TICK_HALF_CM}
                            />
                          </g>
                          <text
                            x={
                              ((opening.offsetCm + opening.widthCm + project.balcony.widthCm) / 2) *
                              scale
                            }
                            y={
                              (opening.wall === "top"
                                ? -DIMENSION_LABEL_OFFSET_CM
                                : project.balcony.depthCm + DIMENSION_LABEL_OFFSET_CM) * scale
                            }
                            textAnchor="middle"
                            className="fill-muted-foreground text-[11px] font-medium"
                          >
                            {dimensionLabel(measurement.remainingCm)}
                          </text>
                        </>
                      ) : (
                        <>
                          <g className="stroke-muted-foreground fill-none [stroke-width:2px]">
                            <line
                              x1={line.x1 * scale}
                              y1={0}
                              x2={line.x1 * scale}
                              y2={opening.offsetCm * scale}
                            />
                            <line
                              x1={line.x1 * scale - DIMENSION_TICK_HALF_CM}
                              y1={0}
                              x2={line.x1 * scale + DIMENSION_TICK_HALF_CM}
                              y2={0}
                            />
                            <line
                              x1={line.x1 * scale - DIMENSION_TICK_HALF_CM}
                              y1={opening.offsetCm * scale}
                              x2={line.x1 * scale + DIMENSION_TICK_HALF_CM}
                              y2={opening.offsetCm * scale}
                            />
                          </g>
                          <text
                            x={
                              (opening.wall === "left"
                                ? -DIMENSION_LABEL_OFFSET_CM
                                : project.balcony.widthCm + DIMENSION_LABEL_OFFSET_CM) * scale
                            }
                            y={(opening.offsetCm / 2) * scale}
                            textAnchor="middle"
                            className="fill-muted-foreground text-[11px] font-medium"
                            transform={`rotate(-90 ${
                              (opening.wall === "left"
                                ? -DIMENSION_LABEL_OFFSET_CM
                                : project.balcony.widthCm + DIMENSION_LABEL_OFFSET_CM) * scale
                            } ${(opening.offsetCm / 2) * scale})`}
                          >
                            {dimensionLabel(measurement.offsetCm)}
                          </text>

                          <g className="stroke-muted-foreground fill-none [stroke-width:2px]">
                            <line
                              x1={line.x1 * scale}
                              y1={(opening.offsetCm + opening.widthCm) * scale}
                              x2={line.x1 * scale}
                              y2={project.balcony.depthCm * scale}
                            />
                            <line
                              x1={line.x1 * scale - DIMENSION_TICK_HALF_CM}
                              y1={(opening.offsetCm + opening.widthCm) * scale}
                              x2={line.x1 * scale + DIMENSION_TICK_HALF_CM}
                              y2={(opening.offsetCm + opening.widthCm) * scale}
                            />
                            <line
                              x1={line.x1 * scale - DIMENSION_TICK_HALF_CM}
                              y1={project.balcony.depthCm * scale}
                              x2={line.x1 * scale + DIMENSION_TICK_HALF_CM}
                              y2={project.balcony.depthCm * scale}
                            />
                          </g>
                          <text
                            x={
                              (opening.wall === "left"
                                ? -DIMENSION_LABEL_OFFSET_CM
                                : project.balcony.widthCm + DIMENSION_LABEL_OFFSET_CM) * scale
                            }
                            y={
                              ((opening.offsetCm + opening.widthCm + project.balcony.depthCm) / 2) *
                              scale
                            }
                            textAnchor="middle"
                            className="fill-muted-foreground text-[11px] font-medium"
                            transform={`rotate(-90 ${
                              (opening.wall === "left"
                                ? -DIMENSION_LABEL_OFFSET_CM
                                : project.balcony.widthCm + DIMENSION_LABEL_OFFSET_CM) * scale
                            } ${((opening.offsetCm + opening.widthCm + project.balcony.depthCm) / 2) * scale})`}
                          >
                            {dimensionLabel(measurement.remainingCm)}
                          </text>
                        </>
                      )}
                    </>
                  ) : null}
                </g>
              );
            })}

            {project.beds.map((bed) => {
              const isSelected = bed.id === selectedBedId;
              const showResizeOptions = isSelected && resizeBedId === bed.id;
              const balconyBox = balconyBoxMeasurement(bed, project.balcony);
              const isBalconyBox = balconyBox !== null;
              return (
                <g key={bed.id}>
                  {bedsInteractive && !isBalconyBox ? (
                    <>
                      <rect
                        x={bed.xCm * scale}
                        y={bed.yCm * scale - BED_EDGE_HIT_SIZE_CM}
                        width={bed.widthCm * scale}
                        height={BED_EDGE_HIT_SIZE_CM * 2}
                        fill="transparent"
                        onPointerDown={(event) => selectBedForResize(event, bed.id)}
                      />
                      <rect
                        x={bed.xCm * scale}
                        y={(bed.yCm + bed.depthCm) * scale - BED_EDGE_HIT_SIZE_CM}
                        width={bed.widthCm * scale}
                        height={BED_EDGE_HIT_SIZE_CM * 2}
                        fill="transparent"
                        onPointerDown={(event) => selectBedForResize(event, bed.id)}
                      />
                      <rect
                        x={bed.xCm * scale - BED_EDGE_HIT_SIZE_CM}
                        y={bed.yCm * scale}
                        width={BED_EDGE_HIT_SIZE_CM * 2}
                        height={bed.depthCm * scale}
                        fill="transparent"
                        onPointerDown={(event) => selectBedForResize(event, bed.id)}
                      />
                      <rect
                        x={(bed.xCm + bed.widthCm) * scale - BED_EDGE_HIT_SIZE_CM}
                        y={bed.yCm * scale}
                        width={BED_EDGE_HIT_SIZE_CM * 2}
                        height={bed.depthCm * scale}
                        fill="transparent"
                        onPointerDown={(event) => selectBedForResize(event, bed.id)}
                      />
                    </>
                  ) : null}
                  <rect
                    x={bed.xCm * scale}
                    y={bed.yCm * scale}
                    width={bed.widthCm * scale}
                    height={bed.depthCm * scale}
                    fill="transparent"
                    className={
                      isSelected
                        ? "fill-none stroke-ring [stroke-width:2px]"
                        : "fill-none stroke-primary [stroke-width:2px]"
                    }
                    onClick={
                      bedsInteractive
                        ? (event) => {
                          event.stopPropagation();
                          onSelectBed(bed.id);
                          setResizeBedId(isBalconyBox ? bed.id : null);
                        }
                        : undefined
                    }
                    onPointerDown={
                      bedsInteractive && isBalconyBox
                        ? (event) => startDrag(event, bed, { kind: "move" })
                        : undefined
                    }
                    onContextMenu={
                      bedsInteractive
                        ? (event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            onSelectBed(bed.id);
                            setResizeBedId(isBalconyBox ? bed.id : null);
                            const bounds = plannerRef.current?.getBoundingClientRect();
                            setContextMenu({
                              kind: "bed",
                              bedId: bed.id,
                              x: bounds ? event.clientX - bounds.left : event.clientX,
                              y: bounds ? event.clientY - bounds.top : event.clientY,
                            });
                          }
                        : undefined
                    }
                  />
                  {bed.plants.map((plant) => {
                    const item = getPlantCatalogItem(plant.catalogItemId);
                    const plantName = item?.name ?? "Pflanze";
                    const isPlantSelected =
                      selectedPlantId === plant.id && selectedPlantBedId === bed.id;
                    const isPlacedInsideAnyBed = project.beds.some(
                      (candidateBed) =>
                        plant.xCm >= candidateBed.xCm &&
                        plant.xCm <= candidateBed.xCm + candidateBed.widthCm &&
                        plant.yCm >= candidateBed.yCm &&
                        plant.yCm <= candidateBed.yCm + candidateBed.depthCm,
                    );
                    return (
                      <g
                        key={plant.id}
                        data-plant-id={plant.id}
                        onPointerDown={
                          bedsInteractive
                            ? (event) => {
                                onSelectPlant(bed.id, plant.id);
                                startPlacedPlantDrag(event, bed, plant);
                              }
                            : undefined
                        }
                        onClick={() => onSelectPlant(bed.id, plant.id)}
                        className={
                          bedsInteractive ? "group cursor-grab active:cursor-grabbing" : "group"
                        }
                        onContextMenu={
                          bedsInteractive
                            ? (event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                onSelectPlant(bed.id, plant.id);
                                const bounds = plannerRef.current?.getBoundingClientRect();
                                setContextMenu({
                                  kind: "plant",
                                  bedId: bed.id,
                                  plantId: plant.id,
                                  x: bounds ? event.clientX - bounds.left : event.clientX,
                                  y: bounds ? event.clientY - bounds.top : event.clientY,
                                });
                              }
                            : undefined
                        }
                      >
                        <title>{plantName}</title>
                        <PlantSvgMarker
                          item={
                            item ?? {
                              emoji: null,
                              color: "#3f8d4b",
                              plantingRadiusCm: DEFAULT_PLANTING_RADIUS_CM,
                            }
                          }
                          xCm={plant.xCm}
                          yCm={plant.yCm}
                          scale={scale}
                          title={plantName}
                          outlineClassName={
                            isPlantSelected
                              ? undefined
                              : isPlacedInsideAnyBed
                                ? "fill-primary/12 stroke-none"
                                : undefined
                          }
                          outlineFill={
                            isPlantSelected
                              ? "rgb(37 99 235 / 0.18)"
                              : isPlacedInsideAnyBed
                                ? undefined
                                : "#fbbf24"
                          }
                          outlineStroke={
                            isPlantSelected
                              ? "#2563eb"
                              : isPlacedInsideAnyBed
                                ? undefined
                                : "#d97706"
                          }
                          outlineStrokeWidth={isPlantSelected ? 2 : isPlacedInsideAnyBed ? undefined : 1.5}
                        />
                      </g>
                    );
                  })}

                  {bedsInteractive && isSelected && !isBalconyBox ? (
                    <g onPointerDown={(event) => startDrag(event, bed, { kind: "move" })}>
                      <rect
                        x={bed.xCm * scale - 6}
                        y={bed.yCm * scale - 6}
                        width={12}
                        height={12}
                        rx={4}
                        className="fill-background stroke-border [stroke-width:1.5px]"
                      />
                      <foreignObject
                        x={bed.xCm * scale - 5}
                        y={bed.yCm * scale - 5}
                        width={10}
                        height={10}
                      >
                        <div className="pointer-events-none flex h-full w-full items-center justify-center text-muted-foreground">
                          <Grip className="h-2.5 w-2.5" />
                        </div>
                      </foreignObject>
                    </g>
                  ) : null}

                  {bedsInteractive && showResizeOptions && !isBalconyBox
                    ? (
                        [
                          { id: "bottom-left", x: bed.xCm, y: bed.yCm + bed.depthCm },
                          {
                            id: "bottom-right",
                            x: bed.xCm + bed.widthCm,
                            y: bed.yCm + bed.depthCm,
                          },
                        ] as const
                      ).map((handle) => (
                        <rect
                          key={handle.id}
                          x={handle.x * scale - 6}
                          y={handle.y * scale - 6}
                          width={12}
                          height={12}
                          rx={4}
                          className="fill-background stroke-border [stroke-width:1.5px]"
                          onPointerDown={(event) =>
                            startDrag(event, bed, {
                              kind: "resize",
                              handle: handle.id,
                            })
                          }
                        />
                      ))
                    : null}
                </g>
              );
            })}

            {project.beds.map((bed) => {
              const isSelected = bed.id === selectedBedId;
              const showResizeOptions = isSelected && resizeBedId === bed.id;
              const balconyBox = balconyBoxMeasurement(bed, project.balcony);
              const isBalconyBox = balconyBox !== null;
              const partnerConflicts = getBedPartnerConflicts(
                getPlantsInsideBed(bed).map((plant) => plant.catalogItemId),
              );
              const partnerMatches = getBedPartnerMatches(
                getPlantsInsideBed(bed).map((plant) => plant.catalogItemId),
              );
              const hasPartnerConflict = partnerConflicts.length > 0;
              const hasPartnerMatch = partnerMatches.length > 0;
              const bedTooltipContent =
                hasPartnerConflict || hasPartnerMatch ? (
                  <div className="space-y-2">
                    {hasPartnerConflict ? (
                      <div>
                        <div className="font-medium">Unverträgliche Nachbarn</div>
                        <ul className="list-disc pl-4">
                          {partnerConflicts.map((conflict) => (
                            <li key={`conflict-${conflict.label}`}>{conflict.label}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {hasPartnerMatch ? (
                      <div>
                        <div className="font-medium">Gute Nachbarn</div>
                        <ul className="list-disc pl-4">
                          {partnerMatches.map((match) => (
                            <li key={`match-${match.label}`}>{match.label}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ) : null;

              return (
                <g key={`${bed.id}-overlay`}>
                  {bedsInteractive && isSelected && isBalconyBox ? (
                    <g onPointerDown={(event) => startDrag(event, bed, { kind: "move" })}>
                      <rect
                        x={bed.xCm * scale - 6}
                        y={bed.yCm * scale - 6}
                        width={12}
                        height={12}
                        rx={4}
                        className="fill-background stroke-border [stroke-width:1.5px]"
                      />
                      <foreignObject
                        x={bed.xCm * scale - 5}
                        y={bed.yCm * scale - 5}
                        width={10}
                        height={10}
                      >
                        <div className="pointer-events-none flex h-full w-full items-center justify-center text-muted-foreground">
                          <Grip className="h-2.5 w-2.5" />
                        </div>
                      </foreignObject>
                    </g>
                  ) : null}

                  <foreignObject
                    x={(bed.xCm + bed.widthCm / 2) * scale - 60}
                    y={bed.yCm * scale - 12}
                    width={120}
                    height={24}
                  >
                    <div
                      className="flex h-full w-full items-center justify-center"
                      onClick={
                        bedsInteractive
                          ? (event) => {
                              event.stopPropagation();
                              onSelectBed(bed.id);
                              setResizeBedId(bed.id);
                            }
                          : undefined
                      }
                      onPointerDown={
                        bedsInteractive
                          ? (event) => {
                              startDrag(event, bed, { kind: "move" });
                            }
                          : undefined
                      }
                      onContextMenu={
                        bedsInteractive
                          ? (event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              onSelectBed(bed.id);
                              setResizeBedId(bed.id);
                              const bounds = plannerRef.current?.getBoundingClientRect();
                              setContextMenu({
                                kind: "bed",
                                bedId: bed.id,
                                x: bounds ? event.clientX - bounds.left : event.clientX,
                                y: bounds ? event.clientY - bounds.top : event.clientY,
                              });
                            }
                          : undefined
                      }
                    >
                      <span
                        className="inline-flex cursor-grab items-center gap-1 rounded-full border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground shadow-sm active:cursor-grabbing"
                        onPointerEnter={(event) => {
                          if (bedTooltipContent) {
                            updateHoverTooltip(event, bedTooltipContent);
                          }
                        }}
                        onPointerMove={(event) => {
                          if (bedTooltipContent) {
                            updateHoverTooltip(event, bedTooltipContent);
                          }
                        }}
                        onPointerLeave={() => setHoverTooltip(null)}
                      >
                        {bed.name}
                        {hasPartnerConflict ? (
                          <TriangleAlert
                            className="h-3 w-3 text-amber-500"
                            aria-label="Unverträgliche Nachbarn"
                          />
                        ) : null}
                        {hasPartnerMatch ? (
                          <Heart className="h-3 w-3 fill-rose-500 text-rose-500" aria-label="Gute Nachbarn" />
                        ) : null}
                      </span>
                    </div>
                  </foreignObject>

                  {bedsInteractive && showResizeOptions ? (
                    isBalconyBox && balconyBox ? (
                      balconyBox.wall === "top" || balconyBox.wall === "bottom" ? (
                        <foreignObject
                          x={(bed.xCm + bed.widthCm / 2) * scale - Math.max(120, bed.widthCm * scale) / 2}
                          y={((balconyBox.wall === "top" ? bed.yCm : bed.yCm + bed.depthCm) + 8) * scale}
                          width={Math.max(120, bed.widthCm * scale)}
                          height={40}
                        >
                          <div
                            className="flex w-full items-center justify-center gap-2 rounded-md border bg-background/95 p-1 shadow-sm"
                            onPointerDown={(event) => event.stopPropagation()}
                          >
                            <label className="flex items-center gap-1 text-[11px] text-muted-foreground">
                              <span>L</span>
                              <input
                                className="h-6 w-16 rounded border bg-background px-2 text-xs text-foreground"
                                type="text"
                                inputMode="numeric"
                                value={bed.widthCm}
                                onChange={(event) =>
                                  onUpdateBed(bed.id, {
                                    widthCm: Number(event.target.value || 0),
                                    depthCm: BALCONY_BOX_WIDTH_CM,
                                  })
                                }
                              />
                            </label>
                          </div>
                        </foreignObject>
                      ) : (
                        <foreignObject
                          x={((balconyBox.wall === "left" ? bed.xCm : bed.xCm + bed.widthCm) + 8) * scale}
                          y={(bed.yCm + bed.depthCm / 2) * scale - Math.max(72, bed.depthCm * scale) / 2}
                          width={48}
                          height={Math.max(72, bed.depthCm * scale)}
                        >
                          <div
                            className="flex h-full items-center justify-center"
                            onPointerDown={(event) => event.stopPropagation()}
                          >
                            <label className="flex items-center gap-1 rounded-md border bg-background/95 p-1 text-[11px] text-muted-foreground shadow-sm [writing-mode:vertical-rl]">
                              <span>L</span>
                              <input
                                className="h-6 w-14 rounded border bg-background px-1 text-xs text-foreground [writing-mode:horizontal-tb]"
                                type="text"
                                inputMode="numeric"
                                value={bed.depthCm}
                                onChange={(event) =>
                                  onUpdateBed(bed.id, {
                                    widthCm: BALCONY_BOX_WIDTH_CM,
                                    depthCm: Number(event.target.value || 0),
                                  })
                                }
                              />
                            </label>
                          </div>
                        </foreignObject>
                      )
                    ) : (
                      <>
                        <foreignObject
                          x={bed.xCm * scale}
                          y={(bed.yCm + bed.depthCm + 6) * scale}
                          width={Math.max(120, bed.widthCm * scale)}
                          height={40}
                        >
                          <div
                            className="flex w-full items-center justify-center gap-2 rounded-md border bg-background/95 p-1 shadow-sm"
                            onPointerDown={(event) => event.stopPropagation()}
                          >
                            <label className="flex items-center gap-1 text-[11px] text-muted-foreground">
                              <span>W</span>
                              <input
                                className="h-6 w-16 rounded border bg-background px-2 text-xs text-foreground"
                                type="text"
                                inputMode="numeric"
                                value={bed.widthCm}
                                onChange={(event) =>
                                  onUpdateBed(bed.id, {
                                    widthCm: Number(event.target.value || 0),
                                  })
                                }
                              />
                            </label>
                          </div>
                        </foreignObject>
                        <foreignObject
                          x={(bed.xCm + bed.widthCm + 6) * scale}
                          y={bed.yCm * scale}
                          width={48}
                          height={Math.max(56, bed.depthCm * scale)}
                        >
                          <div
                            className="flex h-full items-center justify-center"
                            onPointerDown={(event) => event.stopPropagation()}
                          >
                            <label className="flex items-center gap-1 rounded-md border bg-background/95 p-1 text-[11px] text-muted-foreground shadow-sm [writing-mode:vertical-rl]">
                              <span>H</span>
                              <input
                                className="h-6 w-14 rounded border bg-background px-1 text-xs text-foreground [writing-mode:horizontal-tb]"
                                type="text"
                                inputMode="numeric"
                                value={bed.depthCm}
                                onChange={(event) =>
                                  onUpdateBed(bed.id, {
                                    depthCm: Number(event.target.value || 0),
                                  })
                                }
                              />
                            </label>
                          </div>
                        </foreignObject>
                      </>
                    )
                  ) : null}
                </g>
              );
            })}

            {draftBed ? (
              <rect
                x={draftBed.x * scale}
                y={draftBed.y * scale}
                width={draftBed.width * scale}
                height={draftBed.height * scale}
                className="fill-primary/10 stroke-primary [stroke-dasharray:10_8] [stroke-width:2px]"
              />
            ) : null}

            {project.unplacedPlants.map((plant) => {
              const item = getPlantCatalogItem(plant.catalogItemId);
              if (!item) {
                return null;
              }

              const isPlantSelected = selectedPlantId === plant.id && selectedPlantBedId === null;

              return (
                <g
                  key={plant.id}
                  data-plant-id={plant.id}
                  onPointerDown={(event) => {
                    onSelectPlant(null, plant.id);
                    startUnplacedPlantDrag(event, plant);
                  }}
                  onClick={() => onSelectPlant(null, plant.id)}
                  className="cursor-grab active:cursor-grabbing"
                  onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onSelectPlant(null, plant.id);
                    const bounds = plannerRef.current?.getBoundingClientRect();
                    setContextMenu({
                      kind: "plant",
                      plantId: plant.id,
                      x: bounds ? event.clientX - bounds.left : event.clientX,
                      y: bounds ? event.clientY - bounds.top : event.clientY,
                    });
                  }}
                >
                  <PlantSvgMarker
                    item={item}
                    xCm={plant.xCm}
                    yCm={plant.yCm}
                    scale={scale}
                    title={item.name}
                    outlineFill={isPlantSelected ? "rgb(37 99 235 / 0.18)" : "#fbbf24"}
                    outlineStroke={isPlantSelected ? "#2563eb" : "#d97706"}
                    outlineStrokeWidth={isPlantSelected ? 2 : 1.5}
                  />
                </g>
              );
            })}
            {!project.isSetupComplete
              ? (
                  [
                    {
                      wall: "top",
                      x: project.balcony.widthCm * 0.25,
                      y: 0,
                    },
                    {
                      wall: "right",
                      x: project.balcony.widthCm,
                      y: project.balcony.depthCm * 0.25,
                    },
                    {
                      wall: "bottom",
                      x: project.balcony.widthCm * 0.75,
                      y: project.balcony.depthCm,
                    },
                    {
                      wall: "left",
                      x: 0,
                      y: project.balcony.depthCm * 0.75,
                    },
                  ] as const
                ).map((edge) => (
                  <foreignObject
                    key={edge.wall}
                    x={edge.x * scale - 18}
                    y={edge.y * scale - 18}
                    width={36}
                    height={36}
                  >
                    <button
                      type="button"
                      className="flex h-9 w-9 items-center justify-center rounded-full border bg-background/95 text-foreground shadow-sm transition hover:bg-accent"
                      onPointerDown={(event) => {
                        event.stopPropagation();
                      }}
                      onClick={(event) => {
                        event.stopPropagation();
                        onAddOpening({ wall: edge.wall });
                      }}
                    >
                      <DoorOpen className="h-4 w-4" />
                    </button>
                  </foreignObject>
                ))
              : null}
          </svg>
          {contextMenu ? (
            <div
              className="absolute z-20 min-w-44 rounded-lg border bg-background p-1 shadow-lg"
              style={{ left: contextMenu.x + 8, top: contextMenu.y + 8 }}
              onPointerDown={(event) => event.stopPropagation()}
            >
              {contextMenu.kind === "opening" ? (
                <>
                  <div className="px-2 py-1 text-xs font-medium text-muted-foreground">Typ</div>
                  {(["door", "window"] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                      onClick={() => {
                        onUpdateOpening(contextMenu.openingId!, { kind });
                        setContextMenu(null);
                      }}
                    >
                      <span>{kind === "door" ? "Tür" : "Fenster"}</span>
                      {project.openings.find((opening) => opening.id === contextMenu.openingId)
                        ?.kind === kind
                        ? "✓"
                        : null}
                    </button>
                  ))}
                  <div className="my-1 h-px bg-border" />
                  <button
                    type="button"
                    className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm text-destructive hover:bg-accent"
                    onClick={() => {
                      onRemoveOpening(contextMenu.openingId!);
                      setContextMenu(null);
                    }}
                  >
                    Öffnung entfernen
                  </button>
                </>
              ) : null}
              {contextMenu.kind === "bed" ? (
                <button
                  type="button"
                  className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm text-destructive hover:bg-accent"
                  onClick={() => {
                    const bed = project.beds.find((entry) => entry.id === contextMenu.bedId);
                    if (
                      bed &&
                      bed.plants.length > 0 &&
                      !window.confirm(
                        "Dieses Beet enthält Pflanzen. Beet und alle enthaltenen Pflanzen entfernen?",
                      )
                    ) {
                      return;
                    }

                    onRemoveBed(contextMenu.bedId!);
                    setContextMenu(null);
                  }}
                >
                  Beet entfernen
                </button>
              ) : null}
              {contextMenu.kind === "plant" ? (
                <>
                  <button
                    type="button"
                    className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                    onClick={() => {
                      const bed = project.beds.find((entry) => entry.id === contextMenu.bedId);
                      const plant = contextMenu.bedId
                        ? bed?.plants.find((entry) => entry.id === contextMenu.plantId)
                        : project.unplacedPlants.find((entry) => entry.id === contextMenu.plantId);
                      if (!plant) {
                        return;
                      }

                      duplicatePlant(plant.catalogItemId, { xCm: plant.xCm, yCm: plant.yCm });
                      setContextMenu(null);
                    }}
                  >
                    Pflanze duplizieren
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm text-destructive hover:bg-accent"
                    onClick={() => {
                      if (contextMenu.bedId) {
                        onRemovePlant(contextMenu.bedId, contextMenu.plantId!);
                      } else {
                        onRemoveUnplacedPlant(contextMenu.plantId!);
                      }
                      setContextMenu(null);
                    }}
                  >
                    Pflanze entfernen
                  </button>
                </>
              ) : null}
            </div>
          ) : null}
          {hoverTooltip ? (
            <div
              className="pointer-events-none absolute z-30 max-w-64 rounded-md border bg-background px-2 py-1 text-xs text-foreground shadow-lg"
              style={{
                left: hoverTooltip.x,
                top: hoverTooltip.y - 12,
                transform: "translate(-50%, -100%)",
              }}
            >
              {hoverTooltip.content}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
