import type { PlantCatalogItem } from "../types";

const emojiFontSizePx = 12;
const emojiBoxSizePx = 18;

interface PlantLegendMarkerProps {
  item: Pick<PlantCatalogItem, "emoji" | "color" | "plantingRadiusCm">;
}

export function PlantLegendMarker({ item }: PlantLegendMarkerProps) {
  const outlineDiameterPx = Math.max(20, Math.min(30, item.plantingRadiusCm * 1.4));

  return (
    <span
      className="relative inline-flex items-center justify-center rounded-full border border-border/70 bg-background/70"
      style={{ width: outlineDiameterPx, height: outlineDiameterPx }}
      aria-hidden="true"
    >
      <span className="inline-flex items-center justify-center overflow-visible text-[14px] leading-none">
        {item.emoji ? <span>{item.emoji}</span> : null}
      </span>
      {!item.emoji ? (
        <span
          className="absolute block rounded-full"
          style={{ width: 7, height: 7, backgroundColor: item.color }}
        />
      ) : null}
    </span>
  );
}

interface PlantSvgMarkerProps {
  item: Pick<PlantCatalogItem, "emoji" | "color" | "plantingRadiusCm">;
  xCm: number;
  yCm: number;
  scale: number;
  title?: string;
  outlineClassName?: string;
  outlineFill?: string;
  outlineStroke?: string;
  outlineStrokeWidth?: number;
}

export function PlantSvgMarker({
  item,
  xCm,
  yCm,
  scale,
  title,
  outlineClassName = "fill-primary/12 stroke-none",
  outlineFill,
  outlineStroke,
  outlineStrokeWidth,
}: PlantSvgMarkerProps) {
  const x = xCm * scale;
  const y = yCm * scale;
  const resolvedOutlineClassName =
    outlineFill || outlineStroke ? undefined : (outlineClassName ?? "fill-primary/12 stroke-none");

  return (
    <>
      <circle
        cx={x}
        cy={y}
        r={item.plantingRadiusCm * scale}
        className={resolvedOutlineClassName}
        fill={outlineFill}
        stroke={outlineStroke}
        strokeWidth={outlineStrokeWidth}
        aria-label={title}
      />
      {item.emoji ? (
        <foreignObject
          x={x - emojiBoxSizePx / 2}
          y={y - emojiBoxSizePx / 2}
          width={emojiBoxSizePx}
          height={emojiBoxSizePx}
        >
          <div
            className="flex h-full w-full items-center justify-center overflow-visible text-[12px] leading-none"
            title={title}
          >
            <span className="block overflow-visible">{item.emoji}</span>
          </div>
        </foreignObject>
      ) : (
        <circle cx={x} cy={y} r={3.5} fill={item.color} aria-label={title} />
      )}
    </>
  );
}
