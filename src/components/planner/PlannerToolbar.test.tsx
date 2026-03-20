import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlannerToolbar } from "./PlannerToolbar";
import type { Project } from "@/types";

const completeProject: Project = {
  id: "project-1",
  name: "Testprojekt",
  createdAt: "2026-03-20T10:00:00.000Z",
  updatedAt: "2026-03-20T10:00:00.000Z",
  isSetupComplete: true,
  balcony: { widthCm: 200, depthCm: 100 },
  beds: [],
  unplacedPlants: [],
  openings: [],
};

describe("PlannerToolbar", () => {
  it("shows PDF export for active planning and triggers the callback", () => {
    const onExportPdf = vi.fn();
    const onExportProject = vi.fn();

    render(
      <PlannerToolbar
        project={completeProject}
        canUndo={false}
        canRedo={false}
        onUndo={() => {}}
        onRedo={() => {}}
        onCompleteSetup={() => {}}
        onOpenPlantSummary={() => {}}
        onExportPdf={onExportPdf}
        onExportProject={onExportProject}
        onAddPlant={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /export pdf/i }));
    fireEvent.click(screen.getByRole("button", { name: /export json/i }));

    expect(onExportPdf).toHaveBeenCalledTimes(1);
    expect(onExportProject).toHaveBeenCalledTimes(1);
  });
});
