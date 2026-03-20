import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { plantCatalog } from "../data/catalog";
import type { Balcony, Bed, Opening, PlannerTool, Project, Rect } from "../types";
import {
  PLANT_RADIUS_CM,
  isPlantInsideBed,
  clampOpening,
  openingToRect,
  openingWallLine,
  resizeBed,
} from "../utils/geometry";

type ResizeHandle = "right" | "bottom" | "bottom-right" | "top-left" | "bottom-left";

interface PlannerCanvasProps {
  project: Project;
  selectedBedId: string | null;
  selectedOpeningId: string | null;
  selectedPlantCatalogItemId: string | null;
  tool: PlannerTool;
  onSelectBed: (bedId: string | null) => void;
  onSelectOpening: (openingId: string | null) => void;
  onAddBed: (updates?: Partial<Bed>) => boolean;
  onRemoveBed: (bedId: string) => void;
  onUpdateBed: (bedId: string, updates: Partial<Bed>) => boolean;
  onUpdateBalcony: (updates: Partial<Balcony>) => void;
  onAddOpening: () => void;
  onRemoveOpening: (openingId: string) => void;
  onUpdateOpening: (openingId: string, updates: Partial<Opening>) => void;
  onSetTool: (tool: PlannerTool) => void;
  onSelectPlant: (catalogId: string | null) => void;
  onCompleteSetup: () => void;
  onReopenSetup: () => void;
  onAddPlant: (bedId: string, xCm: number, yCm: number) => boolean;
  onRemovePlant: (bedId: string, plantId: string) => void;
}

const VIEWBOX_SIZE = 1000;
const MIN_NEW_BED_SIZE_CM = 15;
const SETUP_VIEWBOX_MARGIN_CM = 28;
const DIMENSION_TICK_HALF_CM = 4;
const DIMENSION_LABEL_OFFSET_CM = 6;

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

export function PlannerCanvas({
  project,
  selectedBedId,
  selectedOpeningId,
  selectedPlantCatalogItemId,
  tool,
  onSelectBed,
  onSelectOpening,
  onAddBed,
  onRemoveBed,
  onUpdateBed,
  onUpdateBalcony,
  onAddOpening,
  onRemoveOpening,
  onUpdateOpening,
  onSetTool,
  onSelectPlant,
  onCompleteSetup,
  onReopenSetup,
  onAddPlant,
  onRemovePlant,
}: PlannerCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const plannerRef = useRef<HTMLDivElement | null>(null);
  const [draftBed, setDraftBed] = useState<Rect | null>(null);
  const [pendingPlantPosition, setPendingPlantPosition] = useState<{ xCm: number; yCm: number } | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<"fruit" | "vegetable">("vegetable");
  const [openingMenu, setOpeningMenu] = useState<{ openingId: string; x: number; y: number } | null>(null);
  const longestSide = Math.max(project.balcony.widthCm, project.balcony.depthCm, 1);
  const scale = useMemo(() => VIEWBOX_SIZE / longestSide, [longestSide]);
  const setupMargin = project.isSetupComplete ? 0 : SETUP_VIEWBOX_MARGIN_CM;
  const bedsInteractive = project.isSetupComplete;
  const viewBoxWidth = Math.max(project.balcony.widthCm + setupMargin * 2, 1) * scale;
  const viewBoxHeight = Math.max(project.balcony.depthCm + setupMargin * 2, 1) * scale;
  const viewBoxMinX = -setupMargin * scale;
  const viewBoxMinY = -setupMargin * scale;

  const selectedOpening = project.openings.find((opening) => opening.id === selectedOpeningId) ?? null;
  const selectedPlant = useMemo(
    () => plantCatalog.find((item) => item.id === selectedPlantCatalogItemId) ?? null,
    [selectedPlantCatalogItemId],
  );

  const categoryItems = useMemo(
    () =>
      selectedCategory === "fruit"
        ? plantCatalog.filter((item) => item.category === "fruit")
        : plantCatalog.filter((item) => item.category !== "fruit"),
    [selectedCategory],
  );

  useEffect(() => {
    if (!selectedPlant) {
      return;
    }
    setSelectedCategory(selectedPlant.category === "fruit" ? "fruit" : "vegetable");
  }, [selectedPlant]);

  useEffect(() => {
    if (!selectedPlantCatalogItemId || tool !== "plant") {
      setPendingPlantPosition(null);
      return;
    }

    setPendingPlantPosition({
      xCm: project.balcony.widthCm / 2,
      yCm: project.balcony.depthCm / 2,
    });
  }, [project.balcony.depthCm, project.balcony.widthCm, selectedPlantCatalogItemId, tool]);

  useEffect(() => {
    if (!openingMenu) {
      return;
    }

    const closeMenu = () => setOpeningMenu(null);
    window.addEventListener("pointerdown", closeMenu);
    return () => window.removeEventListener("pointerdown", closeMenu);
  }, [openingMenu]);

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

  const startDrag = (
    event: ReactPointerEvent<SVGGraphicsElement>,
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
    event.currentTarget.setPointerCapture(event.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const point = toWorldPoint(moveEvent.clientX, moveEvent.clientY);
      if (!point) {
        return;
      }

      const deltaX = point.x - startPoint.x;
      const deltaY = point.y - startPoint.y;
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
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
  };

  const startPendingPlantDrag = (event: ReactPointerEvent<SVGGraphicsElement>) => {
    if (tool !== "plant" || !selectedPlantCatalogItemId || !pendingPlantPosition) {
      return;
    }

    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const point = toWorldPoint(moveEvent.clientX, moveEvent.clientY);
      if (!point) {
        return;
      }

      setPendingPlantPosition({
        xCm: point.x / scale,
        yCm: point.y / scale,
      });
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);

      const point = toWorldPoint(upEvent.clientX, upEvent.clientY);
      const centerPosition = {
        xCm: project.balcony.widthCm / 2,
        yCm: project.balcony.depthCm / 2,
      };

      if (!point || !selectedPlantCatalogItemId) {
        setPendingPlantPosition(centerPosition);
        return;
      }

      const placement = {
        xCm: point.x / scale,
        yCm: point.y / scale,
      };

      const targetBed = project.beds.find((bed) => isPlantInsideBed(placement, bed));

      if (targetBed && onAddPlant(targetBed.id, placement.xCm, placement.yCm)) {
        onSelectBed(targetBed.id);
      }

      setPendingPlantPosition(centerPosition);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
  };

  const startBedDrawing = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!project.isSetupComplete || tool === "plant") {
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
        name: `Bed ${project.beds.length + 1}`,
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
    if (project.isSetupComplete) {
      return;
    }

    event.stopPropagation();
    onSelectOpening(opening.id);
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
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b bg-background px-4 py-3 md:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Planner canvas</h2>
              <Badge variant={project.isSetupComplete ? "default" : "secondary"}>
                {project.isSetupComplete ? "Planning" : "Setup"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Balcony {project.balcony.widthCm} x {project.balcony.depthCm} cm
            </p>
          </div>

          {!project.isSetupComplete ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" onClick={onAddOpening}>
                Add opening
              </Button>
              <Button type="button" onClick={onCompleteSetup}>
                Start planning
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" onClick={onReopenSetup}>
                Edit setup
              </Button>
            </div>
          )}
        </div>

        {!project.isSetupComplete ? (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {project.openings.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Add a door or window, drag it along the wall, then right-click it for type and wall options.
                </p>
              ) : (
                project.openings.map((opening, index) => (
                  <Button
                    key={opening.id}
                    type="button"
                    size="sm"
                    variant={opening.id === selectedOpeningId ? "default" : "outline"}
                    onClick={() => onSelectOpening(opening.id)}
                  >
                    {opening.kind === "door" ? "Door" : "Window"} {index + 1}
                  </Button>
                ))
              )}
            </div>

            {selectedOpening ? (
              <div className="mt-3 grid gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))_auto]">
                <div className="grid gap-2">
                  <Label htmlFor="opening-width">Width</Label>
                  <Input
                    id="opening-width"
                    type="number"
                    value={selectedOpening.widthCm}
                    onChange={(event) =>
                      onUpdateOpening(selectedOpening.id, {
                        widthCm: Number(event.target.value),
                      })
                    }
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="opening-clearance">Clearance depth</Label>
                  <Input
                    id="opening-clearance"
                    type="number"
                    value={selectedOpening.clearanceDepthCm}
                    onChange={(event) =>
                      onUpdateOpening(selectedOpening.id, {
                        clearanceDepthCm: Number(event.target.value),
                      })
                    }
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => onRemoveOpening(selectedOpening.id)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <div className="mt-3 grid gap-3 md:grid-cols-[180px_minmax(220px,320px)_auto] md:items-end">
              <div className="grid gap-2">
                <Label htmlFor="plant-category">Category</Label>
                <Select
                  value={selectedCategory}
                  onValueChange={(value) => setSelectedCategory(value as "fruit" | "vegetable")}
                >
                  <SelectTrigger id="plant-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="vegetable">Vegetables</SelectItem>
                    <SelectItem value="fruit">Fruit</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="plant-item">Plant</Label>
                <Select
                  value={selectedPlantCatalogItemId ?? undefined}
                  onValueChange={(value) => {
                    onSelectPlant(value);
                    onSetTool("plant");
                  }}
                >
                  <SelectTrigger id="plant-item">
                    <SelectValue placeholder="Choose a plant" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>{selectedCategory === "fruit" ? "Fruit" : "Vegetables"}</SelectLabel>
                      {categoryItems.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onSelectPlant(null);
                    onSetTool("select");
                  }}
                >
                  Draw beds
                </Button>
                {selectedPlant ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      onSelectPlant(null);
                      onSetTool("select");
                    }}
                  >
                    Clear plant
                  </Button>
                ) : null}
              </div>
            </div>

            {selectedPlant ? (
              <>
                <Separator className="my-3" />
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span
                    className="h-3 w-3 rounded-full border"
                    style={{ backgroundColor: selectedPlant.swatch }}
                  />
                  <span className="font-medium">{selectedPlant.name}</span>
                  <Badge variant="secondary">
                    {selectedPlant.category === "fruit" ? "fruit" : selectedPlant.category}
                  </Badge>
                  {selectedPlant.notes ? (
                    <span className="text-muted-foreground">{selectedPlant.notes}</span>
                  ) : null}
                </div>
              </>
            ) : null}
          </>
        )}
      </div>

      <div ref={plannerRef} className="relative min-h-0 flex-1 overflow-auto bg-muted/20">
        <div
          className={
            project.isSetupComplete
              ? "h-full w-full p-0"
              : "mx-auto flex h-full w-full max-w-[1100px] items-start justify-center px-6 py-6"
          }
        >
          <svg
            ref={svgRef}
            className={
              project.isSetupComplete
                ? "block h-full min-h-[calc(100vh-180px)] w-full"
                : "block h-auto max-h-[calc(100vh-240px)] w-full"
            }
            viewBox={`${viewBoxMinX} ${viewBoxMinY} ${viewBoxWidth} ${viewBoxHeight}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Balcony planner canvas"
            onPointerDown={(event) => {
              onSelectBed(null);
              onSelectOpening(null);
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

            {project.openings.map((opening) => {
              const rect = openingToRect(opening, project.balcony);
              const line = openingWallLine(opening, project.balcony);
              const measurement = openingMeasurement(opening, project.balcony);
              return (
                <g
                  key={opening.id}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelectOpening(opening.id);
                  }}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onSelectOpening(opening.id);
                    const bounds = plannerRef.current?.getBoundingClientRect();
                    setOpeningMenu({
                      openingId: opening.id,
                      x: bounds ? event.clientX - bounds.left : event.clientX,
                      y: bounds ? event.clientY - bounds.top : event.clientY,
                    });
                  }}
                  onPointerDown={(event) => startOpeningDrag(event, opening)}
                >
                  <rect
                    x={rect.x * scale}
                    y={rect.y * scale}
                    width={rect.width * scale}
                    height={rect.height * scale}
                    className={
                      selectedOpeningId === opening.id
                        ? "fill-accent stroke-ring [stroke-dasharray:10_8]"
                        : "fill-muted stroke-border [stroke-dasharray:10_8]"
                    }
                  />
                  <line
                    x1={line.x1 * scale}
                    y1={line.y1 * scale}
                    x2={line.x2 * scale}
                    y2={line.y2 * scale}
                    className={
                      opening.kind === "door"
                        ? "stroke-foreground [stroke-linecap:round] [stroke-width:10px]"
                      : "stroke-muted-foreground [stroke-linecap:round] [stroke-width:10px]"
                  }
                />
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
                          x={((opening.offsetCm + opening.widthCm + project.balcony.widthCm) / 2) * scale}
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
                          transform={`rotate(-90 ${(
                            opening.wall === "left"
                              ? -DIMENSION_LABEL_OFFSET_CM
                              : project.balcony.widthCm + DIMENSION_LABEL_OFFSET_CM
                          ) * scale} ${(opening.offsetCm / 2) * scale})`}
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
                          y={((opening.offsetCm + opening.widthCm + project.balcony.depthCm) / 2) * scale}
                          textAnchor="middle"
                          className="fill-muted-foreground text-[11px] font-medium"
                          transform={`rotate(-90 ${(
                            opening.wall === "left"
                              ? -DIMENSION_LABEL_OFFSET_CM
                              : project.balcony.widthCm + DIMENSION_LABEL_OFFSET_CM
                          ) * scale} ${((opening.offsetCm + opening.widthCm + project.balcony.depthCm) / 2) * scale})`}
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
              return (
                <g key={bed.id}>
                  <rect
                    x={bed.xCm * scale}
                    y={bed.yCm * scale}
                    width={bed.widthCm * scale}
                    height={bed.depthCm * scale}
                  className={
                      isSelected
                        ? "fill-accent stroke-ring [stroke-width:2px]"
                        : "fill-primary/15 stroke-primary [stroke-width:2px]"
                    }
                    onPointerDown={
                      bedsInteractive ? (event) => startDrag(event, bed, { kind: "move" }) : undefined
                    }
                    onClick={
                      bedsInteractive
                        ? (event) => {
                            event.stopPropagation();
                            onSelectBed(bed.id);
                          }
                        : undefined
                    }
                  />
                  <text
                    x={(bed.xCm + 8) * scale}
                    y={(bed.yCm + 16) * scale}
                    className="fill-foreground text-[14px] font-medium"
                  >
                    {bed.name}
                  </text>
                  {bedsInteractive && isSelected ? (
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
                  ) : null}
                  {bedsInteractive && isSelected ? (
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
                  ) : null}

                  {bed.plants.map((plant) => {
                    const item = plantCatalog.find((entry) => entry.id === plant.catalogItemId);
                    return (
                      <g key={plant.id}>
                        <circle
                          cx={plant.xCm * scale}
                          cy={plant.yCm * scale}
                          r={PLANT_RADIUS_CM * scale}
                          fill={item?.swatch ?? "#3f8d4b"}
                          className="stroke-border [stroke-width:3px]"
                        />
                        <text
                          x={plant.xCm * scale}
                          y={(plant.yCm + PLANT_RADIUS_CM + 7) * scale}
                          textAnchor="middle"
                          className="fill-foreground text-[11px] font-medium"
                        >
                          {item?.name ?? "Plant"}
                        </text>
                        {bedsInteractive && isSelected ? (
                          <circle
                            cx={(plant.xCm + PLANT_RADIUS_CM) * scale}
                            cy={(plant.yCm - PLANT_RADIUS_CM) * scale}
                            r={6}
                            className="fill-destructive stroke-background [stroke-width:2px]"
                            onClick={(event) => {
                              event.stopPropagation();
                              onRemovePlant(bed.id, plant.id);
                            }}
                          />
                        ) : null}
                      </g>
                    );
                  })}

                  {bedsInteractive && isSelected
                    ? (
                        [
                          { id: "top-left", x: bed.xCm, y: bed.yCm },
                          { id: "bottom-left", x: bed.xCm, y: bed.yCm + bed.depthCm },
                          { id: "bottom-right", x: bed.xCm + bed.widthCm, y: bed.yCm + bed.depthCm },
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

                  {bedsInteractive && isSelected ? (
                    <foreignObject
                      x={(bed.xCm + bed.widthCm) * scale - 6}
                      y={bed.yCm * scale - 6}
                      width={12}
                      height={12}
                    >
                      <button
                        className="flex h-3 w-3 items-center justify-center rounded-[4px] border border-background bg-destructive text-destructive-foreground shadow-sm"
                        type="button"
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          if (
                            bed.plants.length > 0 &&
                            !window.confirm(
                              "This bed contains plants. Remove the bed and all plants in it?",
                            )
                          ) {
                            return;
                          }

                          onRemoveBed(bed.id);
                        }}
                      >
                        <X className="h-2 w-2" />
                      </button>
                    </foreignObject>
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

            {selectedPlant && pendingPlantPosition ? (
              <g onPointerDown={startPendingPlantDrag} className="cursor-grab active:cursor-grabbing">
                <circle
                  cx={pendingPlantPosition.xCm * scale}
                  cy={pendingPlantPosition.yCm * scale}
                  r={PLANT_RADIUS_CM * scale}
                  fill={selectedPlant.swatch}
                  className="stroke-border [stroke-width:3px]"
                />
                <circle
                  cx={pendingPlantPosition.xCm * scale}
                  cy={pendingPlantPosition.yCm * scale}
                  r={(PLANT_RADIUS_CM + 4) * scale}
                  className="fill-none stroke-primary/30 [stroke-dasharray:8_8] [stroke-width:2px]"
                />
                <text
                  x={pendingPlantPosition.xCm * scale}
                  y={(pendingPlantPosition.yCm + PLANT_RADIUS_CM + 9) * scale}
                  textAnchor="middle"
                  className="fill-foreground text-[11px] font-medium"
                >
                  {selectedPlant.name}
                </text>
              </g>
            ) : null}
          </svg>
          {openingMenu ? (
            <div
              className="absolute z-20 min-w-44 rounded-lg border bg-background p-1 shadow-lg"
              style={{ left: openingMenu.x + 8, top: openingMenu.y + 8 }}
              onPointerDown={(event) => event.stopPropagation()}
            >
              <div className="px-2 py-1 text-xs font-medium text-muted-foreground">Type</div>
              {(["door", "window"] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                  onClick={() => {
                    onUpdateOpening(openingMenu.openingId, { kind });
                    setOpeningMenu(null);
                  }}
                >
                  <span className="capitalize">{kind}</span>
                  {project.openings.find((opening) => opening.id === openingMenu.openingId)?.kind === kind ? "✓" : null}
                </button>
              ))}
              <div className="my-1 h-px bg-border" />
              <div className="px-2 py-1 text-xs font-medium text-muted-foreground">Wall</div>
              {(["top", "right", "bottom", "left"] as const).map((wall) => (
                <button
                  key={wall}
                  type="button"
                  className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                  onClick={() => {
                    onUpdateOpening(openingMenu.openingId, { wall });
                    setOpeningMenu(null);
                  }}
                >
                  <span className="capitalize">{wall}</span>
                  {project.openings.find((opening) => opening.id === openingMenu.openingId)?.wall === wall ? "✓" : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
