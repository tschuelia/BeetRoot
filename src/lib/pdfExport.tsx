/* eslint-disable react-refresh/only-export-components */
import { renderToStaticMarkup } from "react-dom/server";
import { getPlantCatalogItem } from "@/data/catalog";
import { getPlantSummary } from "@/components/plantSummary";
import type { Bed, Opening, PlantPlacement, Project, Rect } from "@/types";
import {
  DEFAULT_PLANTING_RADIUS_CM,
  clampOpening,
  getBalconyBoxWall,
  openingToRect,
} from "@/utils/geometry";

const VIEWBOX_SIZE = 1000;
const PRINT_MARGIN_CM = 44;
const BED_LABEL_WIDTH = 132;
const BED_LABEL_HEIGHT = 24;
const DIMENSION_LABEL_WIDTH = 78;
const DIMENSION_LABEL_HEIGHT = 20;
const PLANT_NAME_HEIGHT = 18;
const PLANT_LABEL_PADDING_X = 7;
const PLANT_LABEL_GAP = 10;

interface PlantLabelPlacement {
  x: number;
  y: number;
  width: number;
  height: number;
  textX: number;
  textY: number;
}

const formatDimension = (valueCm: number) => `${Math.round(valueCm)} cm`;

const getPrintScale = (project: Project) => {
  const longestSide = Math.max(project.balcony.widthCm, project.balcony.depthCm, 1);
  return VIEWBOX_SIZE / longestSide;
};

const getPrintViewBox = (project: Project) => {
  const scale = getPrintScale(project);

  return {
    scale,
    width: Math.max(project.balcony.widthCm + PRINT_MARGIN_CM * 2, 1) * scale,
    height: Math.max(project.balcony.depthCm + PRINT_MARGIN_CM * 2, 1) * scale,
    minX: -PRINT_MARGIN_CM * scale,
    minY: -PRINT_MARGIN_CM * scale,
  };
};

const getPlantItem = (catalogItemId: string) =>
  getPlantCatalogItem(catalogItemId) ?? {
    name: catalogItemId,
    emoji: null,
    color: "#3f8d4b",
    plantingRadiusCm: DEFAULT_PLANTING_RADIUS_CM,
  };

const getPlantLabelWidth = (name: string) =>
  Math.min(120, Math.max(70, name.length * 7 + PLANT_LABEL_PADDING_X * 2));

const clampRectIntoBounds = (rect: Rect, bounds: Rect): Rect => ({
  ...rect,
  x: Math.min(Math.max(rect.x, bounds.x), bounds.x + bounds.width - rect.width),
  y: Math.min(Math.max(rect.y, bounds.y), bounds.y + bounds.height - rect.height),
});

const getPlantLabelPlacements = (project: Project, scale: number, bounds: Rect) => {
  const placements = new Map<string, PlantLabelPlacement>();

  for (const bed of project.beds) {
    const wall = getBalconyBoxWall(
      {
        x: bed.xCm,
        y: bed.yCm,
        width: bed.widthCm,
        height: bed.depthCm,
      },
      project.balcony,
    );

    for (const plant of bed.plants) {
      const item = getPlantItem(plant.catalogItemId);
      const anchorX = plant.xCm * scale;
      const anchorY = plant.yCm * scale;
      const radius = item.plantingRadiusCm * scale;
      const width = getPlantLabelWidth(item.name);
      const height = PLANT_NAME_HEIGHT;
      const bedBounds: Rect = {
        x: bed.xCm * scale,
        y: bed.yCm * scale,
        width: bed.widthCm * scale,
        height: bed.depthCm * scale,
      };

      const preferredRect: Rect =
        wall === "left"
          ? {
              x: anchorX - radius - PLANT_LABEL_GAP - width,
              y: anchorY - height / 2,
              width,
              height,
            }
          : wall === "right"
            ? {
                x: anchorX + radius + PLANT_LABEL_GAP,
                y: anchorY - height / 2,
                width,
                height,
              }
            : wall === "top"
              ? {
                  x: anchorX - width / 2,
                  y: anchorY - radius - PLANT_LABEL_GAP - height,
                  width,
                  height,
                }
              : wall === "bottom"
                ? {
                    x: anchorX - width / 2,
                    y: anchorY + radius + PLANT_LABEL_GAP,
                    width,
                    height,
                  }
                : {
                    x: anchorX - width / 2,
                    y: anchorY + radius + PLANT_LABEL_GAP,
                    width,
                    height,
                  };

      const placedRect = clampRectIntoBounds(
        preferredRect,
        wall ? bounds : bedBounds,
      );

      placements.set(plant.id, {
        ...placedRect,
        textX: placedRect.x + PLANT_LABEL_PADDING_X,
        textY: placedRect.y + 12.5,
      });
    }
  }

  return placements;
};

const aggregateUnplacedPlants = (project: Project) => {
  const counts = new Map<string, number>();

  for (const plant of project.unplacedPlants) {
    counts.set(plant.catalogItemId, (counts.get(plant.catalogItemId) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([catalogItemId, count]) => {
      const item = getPlantCatalogItem(catalogItemId);
      return {
        catalogItemId,
        count,
        name: item?.name ?? catalogItemId,
      };
    })
    .sort((left, right) => left.name.localeCompare(right.name));
};

const PlantCircle = ({
  plant,
  scale,
  labelPlacement,
}: {
  plant: PlantPlacement;
  scale: number;
  labelPlacement: PlantLabelPlacement;
}) => {
  const item = getPlantItem(plant.catalogItemId);
  const x = plant.xCm * scale;
  const y = plant.yCm * scale;

  return (
    <g>
      {item.emoji ? (
        <text
          x={x}
          y={y + 4}
          textAnchor="middle"
          fontSize={16}
          aria-label={item.name}
        >
          {item.emoji}
        </text>
      ) : (
        <circle cx={x} cy={y} r={4} fill={item.color} />
      )}
      <line
        x1={x}
        y1={y}
        x2={labelPlacement.x + labelPlacement.width / 2}
        y2={labelPlacement.y + labelPlacement.height / 2}
        stroke="#94a3b8"
        strokeWidth={1}
      />
      <rect
        x={labelPlacement.x}
        y={labelPlacement.y}
        width={labelPlacement.width}
        height={labelPlacement.height}
        rx={6}
        fill="rgba(255,255,255,0.92)"
        stroke="#cbd5e1"
      />
      <text x={labelPlacement.textX} y={labelPlacement.textY} fontSize={11} fill="#0f172a">
        {item.name}
      </text>
    </g>
  );
};

const EdgeDimensionBadge = ({
  centerX,
  centerY,
  label,
  rotate = false,
}: {
  centerX: number;
  centerY: number;
  label: string;
  rotate?: boolean;
}) => {
  const badge = (
    <>
      <rect
        x={centerX - DIMENSION_LABEL_WIDTH / 2}
        y={centerY - DIMENSION_LABEL_HEIGHT / 2}
        width={DIMENSION_LABEL_WIDTH}
        height={DIMENSION_LABEL_HEIGHT}
        rx={6}
        fill="rgba(255,255,255,0.94)"
        stroke="#cbd5e1"
      />
      <text
        x={centerX}
        y={centerY + 3.5}
        textAnchor="middle"
        fontSize={11}
        fill="#334155"
      >
        {label}
      </text>
    </>
  );

  if (!rotate) {
    return <g>{badge}</g>;
  }

  return <g transform={`rotate(90 ${centerX} ${centerY})`}>{badge}</g>;
};

const BedDimensions = ({ bed, scale }: { bed: Bed; scale: number }) => {
  return (
    <>
      <EdgeDimensionBadge
        centerX={(bed.xCm + bed.widthCm / 2) * scale}
        centerY={(bed.yCm + bed.depthCm) * scale}
        label={`W ${formatDimension(bed.widthCm)}`}
      />
      <EdgeDimensionBadge
        centerX={(bed.xCm + bed.widthCm) * scale}
        centerY={(bed.yCm + bed.depthCm / 2) * scale}
        label={`H ${formatDimension(bed.depthCm)}`}
        rotate
      />
    </>
  );
};

const OpeningShape = ({
  opening,
  project,
  scale,
}: {
  opening: Opening;
  project: Project;
  scale: number;
}) => {
  const safeOpening = clampOpening(opening, project.balcony);
  const rect = openingToRect(safeOpening, project.balcony);
  const labelX = rect.x * scale + (rect.width * scale) / 2;
  const labelY = rect.y * scale + (rect.height * scale) / 2 + 4;

  return (
    <g>
      <rect
        x={rect.x * scale}
        y={rect.y * scale}
        width={Math.max(rect.width * scale, 8)}
        height={Math.max(rect.height * scale, 8)}
        fill="#e2e8f0"
        stroke="#64748b"
        strokeDasharray="8 6"
      />
      <text x={labelX} y={labelY} textAnchor="middle" fontSize={11} fill="#334155">
        {safeOpening.kind === "door" ? "Tür" : "Fenster"}
      </text>
    </g>
  );
};

function ProjectPlanSvg({ project }: { project: Project }) {
  const { scale, width, height, minX, minY } = getPrintViewBox(project);
  const plantLabelPlacements = getPlantLabelPlacements(project, scale, {
    x: minX,
    y: minY,
    width,
    height,
  });

  return (
    <svg
      viewBox={`${minX} ${minY} ${width} ${height}`}
      role="img"
      aria-label="Pflanzplan"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect
        x={0}
        y={0}
        width={project.balcony.widthCm * scale}
        height={project.balcony.depthCm * scale}
        fill="#ffffff"
        stroke="#0f172a"
        strokeWidth={4}
      />

      <EdgeDimensionBadge
        centerX={(project.balcony.widthCm * scale) / 2}
        centerY={project.balcony.depthCm * scale}
        label={`W ${formatDimension(project.balcony.widthCm)}`}
      />
      <EdgeDimensionBadge
        centerX={project.balcony.widthCm * scale}
        centerY={(project.balcony.depthCm * scale) / 2}
        label={`H ${formatDimension(project.balcony.depthCm)}`}
        rotate
      />

      {project.openings.map((opening) => (
        <OpeningShape key={opening.id} opening={opening} project={project} scale={scale} />
      ))}

      {project.beds.map((bed) => {
        const wall = getBalconyBoxWall(
          {
            x: bed.xCm,
            y: bed.yCm,
            width: bed.widthCm,
            height: bed.depthCm,
          },
          project.balcony,
        );

        return (
          <g key={bed.id}>
            <rect
              x={bed.xCm * scale}
              y={bed.yCm * scale}
              width={bed.widthCm * scale}
              height={bed.depthCm * scale}
              rx={wall ? 12 : 10}
              fill={wall ? "#dcfce7" : "#f8fafc"}
              stroke={wall ? "#15803d" : "#334155"}
              strokeWidth={2.5}
            />
            <BedDimensions bed={bed} scale={scale} />
            {bed.plants.map((plant) => (
              <PlantCircle
                key={plant.id}
                plant={plant}
                scale={scale}
                labelPlacement={
                  plantLabelPlacements.get(plant.id) ?? {
                    x: plant.xCm * scale + 12,
                    y: plant.yCm * scale - PLANT_NAME_HEIGHT / 2,
                    width: getPlantLabelWidth(getPlantItem(plant.catalogItemId).name),
                    height: PLANT_NAME_HEIGHT,
                    textX: plant.xCm * scale + 22,
                    textY: plant.yCm * scale + 4,
                  }
                }
              />
            ))}
            <rect
              x={(bed.xCm + bed.widthCm / 2) * scale - BED_LABEL_WIDTH / 2}
              y={bed.yCm * scale - BED_LABEL_HEIGHT / 2}
              width={BED_LABEL_WIDTH}
              height={BED_LABEL_HEIGHT}
              rx={12}
              fill="rgba(255,255,255,0.96)"
              stroke="#cbd5e1"
            />
            <text
              x={(bed.xCm + bed.widthCm / 2) * scale}
              y={bed.yCm * scale + 4}
              textAnchor="middle"
              fontSize={11}
              fill="#0f172a"
            >
              {bed.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function ProjectPrintDocument({ project }: { project: Project }) {
  const { plantingPlanSummary, buySummary, totalPlantCount } = getPlantSummary(project);
  const unplacedPlants = aggregateUnplacedPlants(project);

  return (
    <html lang="de">
      <head>
        <meta charSet="utf-8" />
        <title>{`${project.name || "Unbenanntes Projekt"} - PDF Export`}</title>
        <style>{`
          @page { size: A4 portrait; margin: 14mm; }
          :root { color-scheme: light; }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            color: #0f172a;
            font-family: Geist, ui-sans-serif, system-ui, sans-serif;
            background: #fff;
          }
          main { display: grid; gap: 18px; }
          .section {
            border: 1px solid #cbd5e1;
            border-radius: 16px;
            padding: 16px;
            break-inside: avoid;
          }
          .muted { color: #475569; }
          .hero { display: grid; gap: 6px; }
          .hero h1 { margin: 0; font-size: 24px; }
          .hero p { margin: 0; font-size: 13px; }
          .plan svg { width: 100%; height: auto; display: block; }
          .grid { display: grid; gap: 12px; }
          .bed-card, .row {
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            padding: 10px 12px;
          }
          .row {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            align-items: center;
          }
          .bed-head {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            align-items: baseline;
            margin-bottom: 10px;
          }
          .badge {
            border-radius: 999px;
            background: #e2e8f0;
            padding: 2px 7px;
            font-size: 11px;
            white-space: nowrap;
          }
          h2, h3 { margin: 0 0 10px; }
          ul { margin: 0; padding-left: 18px; }
        `}</style>
      </head>
      <body>
        <main>
          <section className="hero section">
            <h1>{project.name || "Unbenanntes Projekt"}</h1>
            <p className="muted">
              Exportiert am{" "}
              {new Date().toLocaleString("de-DE", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
            <p className="muted">
              Balkon {project.balcony.widthCm} x {project.balcony.depthCm} cm, {project.beds.length}{" "}
              {project.beds.length === 1 ? "Beet" : "Beete"}, {totalPlantCount}{" "}
              {totalPlantCount === 1 ? "platzierte Pflanze" : "platzierte Pflanzen"}
            </p>
          </section>

          <section className="section plan">
            <h2>Pflanzplan</h2>
            <ProjectPlanSvg project={project} />
          </section>

          <section className="section">
            <h2>Pflanzenübersicht</h2>
            {plantingPlanSummary.length > 0 ? (
              <div className="grid">
                {plantingPlanSummary.map((bed) => (
                  <article key={bed.bedId} className="bed-card">
                    <div className="bed-head">
                      <strong>{bed.bedName}</strong>
                      <span className="badge">
                        {bed.totalCount} {bed.totalCount === 1 ? "Pflanze" : "Pflanzen"}
                      </span>
                    </div>
                    <div className="grid">
                      {bed.plants.map((entry) => (
                        <div key={`${bed.bedId}-${entry.catalogItemId}`} className="row">
                          <span>{entry.item?.name ?? entry.catalogItemId}</span>
                          <span className="badge">{entry.count}</span>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="muted">Noch keine Pflanzen platziert.</p>
            )}
          </section>

          <section className="section">
            <h2>Pflanzensummary</h2>
            {buySummary.length > 0 ? (
              <div className="grid">
                {buySummary.map((entry) => (
                  <div key={entry.catalogItemId} className="row">
                    <span>{entry.item?.name ?? entry.catalogItemId}</span>
                    <span className="badge">{entry.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">Noch keine Pflanzen platziert.</p>
            )}
          </section>

          {unplacedPlants.length > 0 ? (
            <section className="section">
              <h2>Nicht platzierte Pflanzen</h2>
              <div className="grid">
                {unplacedPlants.map((entry) => (
                  <div key={entry.catalogItemId} className="row">
                    <span>{entry.name}</span>
                    <span className="badge">{entry.count}</span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </main>
      </body>
    </html>
  );
}

export const renderProjectPrintDocument = (project: Project) =>
  `<!DOCTYPE html>${renderToStaticMarkup(<ProjectPrintDocument project={project} />)}`;

export { aggregateUnplacedPlants };

export const exportProjectToPdf = (project: Project) => {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    return false;
  }

  const markup = renderProjectPrintDocument(project);
  printWindow.document.open();
  printWindow.document.write(markup);
  printWindow.document.close();

  const triggerPrint = () => {
    printWindow.focus();
    printWindow.print();
  };

  printWindow.addEventListener(
    "afterprint",
    () => {
      printWindow.close();
    },
    { once: true },
  );

  if (printWindow.document.readyState === "complete") {
    window.setTimeout(triggerPrint, 50);
  } else {
    printWindow.addEventListener("load", () => window.setTimeout(triggerPrint, 50), {
      once: true,
    });
  }

  return true;
};
