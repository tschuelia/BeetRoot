import { useEffect, useRef } from "react";
import type { Project } from "@/types";

interface SelectedPlant {
  catalogItemId: string;
  xCm: number;
  yCm: number;
}

interface UsePlantClipboardOptions {
  activeProject: Project | null;
  canUndo: boolean;
  canRedo: boolean;
  selectedPlant: SelectedPlant | null;
  selectedPlantId: string | null;
  selectedPlantBedId: string | null;
  addUnplacedPlant: (catalogItemId: string, xCm: number, yCm: number) => string | null;
  removePlant: (bedId: string, plantId: string) => void;
  removeUnplacedPlant: (plantId: string) => void;
  selectPlant: (bedId: string | null, plantId: string | null) => void;
  undo: () => void;
  redo: () => void;
}

const isEditableTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
};

export const usePlantClipboard = ({
  activeProject,
  addUnplacedPlant,
  canRedo,
  canUndo,
  redo,
  removePlant,
  removeUnplacedPlant,
  selectPlant,
  selectedPlant,
  selectedPlantBedId,
  selectedPlantId,
  undo,
}: UsePlantClipboardOptions) => {
  const plantClipboardRef = useRef<SelectedPlant | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!activeProject || isEditableTarget(event.target) || !(event.metaKey || event.ctrlKey)) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === "z") {
        if (event.shiftKey) {
          if (!canRedo) {
            return;
          }
          event.preventDefault();
          redo();
          return;
        }

        if (!canUndo) {
          return;
        }

        event.preventDefault();
        undo();
        return;
      }

      if (key === "c") {
        if (!selectedPlant) {
          return;
        }

        event.preventDefault();
        plantClipboardRef.current = selectedPlant;
        return;
      }

      if (key === "x") {
        if (!selectedPlant || !selectedPlantId) {
          return;
        }

        event.preventDefault();
        plantClipboardRef.current = selectedPlant;
        if (selectedPlantBedId) {
          removePlant(selectedPlantBedId, selectedPlantId);
        } else {
          removeUnplacedPlant(selectedPlantId);
        }
        return;
      }

      if (key === "v") {
        if (!plantClipboardRef.current) {
          return;
        }

        event.preventDefault();
        const nextPlantId = addUnplacedPlant(
          plantClipboardRef.current.catalogItemId,
          plantClipboardRef.current.xCm + 8,
          plantClipboardRef.current.yCm + 8,
        );
        if (nextPlantId) {
          selectPlant(null, nextPlantId);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    activeProject,
    addUnplacedPlant,
    canRedo,
    canUndo,
    redo,
    removePlant,
    removeUnplacedPlant,
    selectPlant,
    selectedPlant,
    selectedPlantBedId,
    selectedPlantId,
    undo,
  ]);
};
