import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { plantCatalog } from "@/data/catalog";
import { PlantLegendMarker } from "@/components/PlantMarker";

interface PlantPickerProps {
  onAddPlant: (catalogItemId: string) => void;
}

const CATEGORY_LABELS = {
  fruit: {
    title: "Obst",
    empty: "Kein Obst gefunden.",
  },
  vegetable: {
    title: "Gemüse",
    empty: "Kein Gemüse gefunden.",
  },
  herb: {
    title: "Kräuter",
    empty: "Keine Kräuter gefunden.",
  },
} as const;

export function PlantPicker({ onAddPlant }: PlantPickerProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");

  const normalizedSearch = search.trim().toLowerCase();
  const groupedItems = useMemo(
    () => ({
      fruit: plantCatalog.filter(
        (item) =>
          item.category === "fruit" &&
          (!normalizedSearch || item.name.toLowerCase().includes(normalizedSearch)),
      ),
      vegetable: plantCatalog.filter(
        (item) =>
          item.category === "vegetable" &&
          (!normalizedSearch || item.name.toLowerCase().includes(normalizedSearch)),
      ),
      herb: plantCatalog.filter(
        (item) =>
          item.category === "herb" &&
          (!normalizedSearch || item.name.toLowerCase().includes(normalizedSearch)),
      ),
    }),
    [normalizedSearch],
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const closeMenu = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    window.addEventListener("pointerdown", closeMenu);
    return () => window.removeEventListener("pointerdown", closeMenu);
  }, [isOpen]);

  return (
    <div ref={menuRef} className="relative">
      <button
        id="plant-item"
        type="button"
        className="flex h-8 w-full items-center justify-between rounded-lg border border-input bg-transparent px-2.5 text-left text-sm"
        onClick={() => {
          setIsOpen((open) => !open);
          setSearch("");
        }}
      >
        <span className={cn("flex items-center gap-2 text-muted-foreground")}>
          <span>Pflanze hinzufügen</span>
        </span>
        <span className="text-muted-foreground">⌄</span>
      </button>
      {isOpen ? (
        <div className="absolute top-full left-0 z-20 mt-2 w-full min-w-[280px] rounded-lg border bg-popover p-2 shadow-md ring-1 ring-foreground/10">
          <input
            autoFocus
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Pflanzen suchen"
            className="mb-2 h-8 w-full rounded-md border bg-background px-2 text-sm outline-none focus-visible:border-ring"
          />
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {(Object.keys(CATEGORY_LABELS) as Array<keyof typeof CATEGORY_LABELS>).map((category) => (
              <div key={category}>
                <div className="px-1.5 py-1 text-xs text-muted-foreground">
                  {CATEGORY_LABELS[category].title}
                </div>
                <div className="space-y-1">
                  {groupedItems[category].length > 0 ? (
                    groupedItems[category].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                        onClick={() => {
                          onAddPlant(item.id);
                          setIsOpen(false);
                          setSearch("");
                        }}
                      >
                        <PlantLegendMarker item={item} />
                        <span>{item.name}</span>
                      </button>
                    ))
                  ) : (
                    <div className="px-2 py-1 text-sm text-muted-foreground">
                      {CATEGORY_LABELS[category].empty}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
