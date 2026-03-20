import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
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
            <Button
              key={kind}
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-between px-2 text-left text-sm"
              onClick={() => {
                onUpdateOpening(contextMenu.openingId!, { kind });
                onClose();
              }}
            >
              <span>{kind === "door" ? "Tür" : "Fenster"}</span>
              {project.openings.find((opening) => opening.id === contextMenu.openingId)?.kind === kind
                ? "✓"
                : null}
            </Button>
          ))}
          <Separator className="my-1" />
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="w-full justify-start px-2 text-left text-sm"
            onClick={() => {
              onRemoveOpening(contextMenu.openingId!);
              onClose();
            }}
          >
            Öffnung entfernen
          </Button>
        </>
      ) : null}
      {contextMenu.kind === "bed" ? (
        <Button
          type="button"
          variant="destructive"
          size="sm"
          className="w-full justify-start px-2 text-left text-sm"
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
        </Button>
      ) : null}
      {contextMenu.kind === "plant" ? (
        <>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-start px-2 text-left text-sm"
            onClick={() => {
              onDuplicatePlant(contextMenu.plantId!, contextMenu.bedId);
              onClose();
            }}
          >
            Pflanze duplizieren
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="w-full justify-start px-2 text-left text-sm"
            onClick={() => {
              onRemovePlant(contextMenu.plantId!, contextMenu.bedId);
              onClose();
            }}
          >
            Pflanze entfernen
          </Button>
        </>
      ) : null}
    </div>
  );
}
