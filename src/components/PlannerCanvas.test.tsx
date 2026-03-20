import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { PlannerCanvas } from "./PlannerCanvas";
import type { Project, WallSide } from "@/types";
import { createCenteredOpening } from "@/utils/project";

const setupProject: Project = {
  id: "project-1",
  name: "Testprojekt",
  createdAt: "2026-03-20T10:00:00.000Z",
  updatedAt: "2026-03-20T10:00:00.000Z",
  isSetupComplete: false,
  balcony: { widthCm: 240, depthCm: 120 },
  beds: [],
  unplacedPlants: [],
  openings: [],
};

function PlannerCanvasHarness() {
  const [project, setProject] = useState(setupProject);
  const [selectedOpeningId, setSelectedOpeningId] = useState<string | null>(null);

  const addOpening = (wall: WallSide) => {
    const opening = createCenteredOpening(wall, project.balcony);
    setProject((currentProject) => ({
      ...currentProject,
      openings: [...currentProject.openings, opening],
    }));
    setSelectedOpeningId(opening.id);
  };

  return (
    <>
      <PlannerCanvas
        project={project}
        selectedBedId={null}
        selectedOpeningId={selectedOpeningId}
        selectedPlantId={null}
        selectedPlantBedId={null}
        onSelectBed={() => {}}
        onSelectOpening={setSelectedOpeningId}
        onSelectPlant={() => {}}
        onAddBed={() => false}
        onRemoveBed={() => {}}
        onUpdateBed={() => false}
        onUpdateBalcony={() => {}}
        onAddOpening={addOpening}
        onRemoveOpening={() => {}}
        onUpdateOpening={() => {}}
        onBeginHistoryTransaction={() => {}}
        onCommitHistoryTransaction={() => {}}
        onCompleteSetup={() => {}}
        onOpenPlantSummary={() => {}}
        onExportPdf={() => {}}
        onExportProject={() => {}}
        onUndo={() => {}}
        onRedo={() => {}}
        canUndo={false}
        canRedo={false}
        onAddUnplacedPlant={() => null}
        onUpdateUnplacedPlant={() => false}
        onPlaceUnplacedPlant={() => false}
        onRemoveUnplacedPlant={() => {}}
        onMovePlant={() => false}
        onRemovePlant={() => {}}
      />
      <div>openings:{project.openings.length}</div>
      <div>walls:{project.openings.map((opening) => opening.wall).join(",")}</div>
    </>
  );
}

describe("PlannerCanvas opening controls", () => {
  it("adds centered openings to the intended wall in setup mode", () => {
    render(<PlannerCanvasHarness />);

    fireEvent.click(screen.getByRole("button", { name: "Öffnung an top hinzufügen" }));
    fireEvent.click(screen.getByRole("button", { name: "Öffnung an top hinzufügen" }));
    fireEvent.click(screen.getByRole("button", { name: "Öffnung an right hinzufügen" }));

    expect(screen.getByText("openings:3")).toBeInTheDocument();
    expect(screen.getByText("walls:top,top,right")).toBeInTheDocument();
  });
});
