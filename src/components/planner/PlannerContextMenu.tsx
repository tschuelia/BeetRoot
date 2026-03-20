import type { PlannerContextMenuState } from "@/components/planner/types";
import type { Opening, Project } from "@/types";

interface PlannerContextMenuProps {
  contextMenu: PlannerContextMenuState | null;
  project: Project;
  onClose: () => void;
  onRemoveOpening: (openingId: string) => void;
  onUpdateOpening: (openingId: string, updates: Partial<Opening>) => void;
  onRemoveBed: (bedId: string) => void;
  onDuplicatePlant: (plantId: string, bedId?: string) => void;
  onRemovePlant: (plantId: string, bedId?: string) => void;
}

export function PlannerContextMenu({
  contextMenu,
  onClose,
  onDuplicatePlant,
  onRemoveBed,
  onRemoveOpening,
  onRemovePlant,
  onUpdateOpening,
  project,
}: PlannerContextMenuProps) {
  if (!contextMenu) {
    return null;
  }

  return (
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
                onClose();
              }}
            >
              <span>{kind === "door" ? "Tür" : "Fenster"}</span>
              {project.openings.find((opening) => opening.id === contextMenu.openingId)?.kind === kind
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
              onClose();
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
              !window.confirm("Dieses Beet enthält Pflanzen. Beet und alle enthaltenen Pflanzen entfernen?")
            ) {
              return;
            }

            onRemoveBed(contextMenu.bedId!);
            onClose();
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
              onDuplicatePlant(contextMenu.plantId!, contextMenu.bedId);
              onClose();
            }}
          >
            Pflanze duplizieren
          </button>
          <button
            type="button"
            className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm text-destructive hover:bg-accent"
            onClick={() => {
              onRemovePlant(contextMenu.plantId!, contextMenu.bedId);
              onClose();
            }}
          >
            Pflanze entfernen
          </button>
        </>
      ) : null}
    </div>
  );
}
