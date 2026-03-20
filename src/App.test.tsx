import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import { usePlannerStore } from "./state/plannerStore";

describe("App", () => {
  beforeEach(() => {
    localStorage.clear();
    usePlannerStore.setState({
      projects: [],
      activeProjectId: null,
      projectHistories: {},
      historyDrafts: {},
      selectedBedId: null,
      selectedOpeningId: null,
      selectedPlantCatalogItemId: "tomato",
      tool: "select",
      errorMessage: null,
    });
  });

  it("creates and opens a new project", async () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /create project/i }));

    expect(screen.getByRole("heading", { name: /my balcony garden/i })).toBeInTheDocument();
  });

  it("shows saved projects on the landing screen", () => {
    usePlannerStore.getState().createProject("Test Balcony");
    usePlannerStore.getState().closeProject();

    render(<App />);

    expect(screen.getByDisplayValue("Test Balcony")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /open/i })).toBeInTheDocument();
  });

  it("disables balcony resizing and opening handling in planning mode", () => {
    usePlannerStore.setState({
      projects: [
        {
          id: "project-1",
          name: "Planning Project",
          createdAt: "2026-03-20T10:00:00.000Z",
          updatedAt: "2026-03-20T10:00:00.000Z",
          isSetupComplete: true,
          balcony: { widthCm: 240, depthCm: 120 },
          beds: [],
          openings: [
            {
              id: "opening-1",
              kind: "window",
              wall: "top",
              offsetCm: 40,
              widthCm: 80,
              clearanceDepthCm: 0,
            },
          ],
        },
      ],
      activeProjectId: "project-1",
      selectedBedId: null,
      selectedOpeningId: null,
      selectedPlantCatalogItemId: "tomato",
      tool: "select",
      errorMessage: null,
    });

    const { queryByTestId, getByTestId, queryByText } = render(<App />);

    expect(queryByTestId("balcony-resize-right")).not.toBeInTheDocument();
    expect(queryByTestId("balcony-resize-bottom")).not.toBeInTheDocument();
    expect(queryByTestId("balcony-resize-bottom-right")).not.toBeInTheDocument();

    fireEvent.click(getByTestId("opening-opening-1"));
    fireEvent.contextMenu(getByTestId("opening-opening-1"));

    expect(usePlannerStore.getState().selectedOpeningId).toBeNull();
    expect(queryByText("Type")).not.toBeInTheDocument();
  });

  it("binds the undo and redo buttons to planner history", () => {
    usePlannerStore.setState({
      projects: [
        {
          id: "project-1",
          name: "Planning Project",
          createdAt: "2026-03-20T10:00:00.000Z",
          updatedAt: "2026-03-20T10:00:00.000Z",
          isSetupComplete: false,
          balcony: { widthCm: 240, depthCm: 120 },
          beds: [],
          openings: [],
        },
      ],
      activeProjectId: "project-1",
    });

    render(<App />);

    const undoButton = screen.getByRole("button", { name: /undo/i });
    const redoButton = screen.getByRole("button", { name: /redo/i });

    expect(undoButton).toBeDisabled();
    expect(redoButton).toBeDisabled();

    usePlannerStore.getState().addOpening({
      id: "opening-1",
      kind: "window",
      wall: "top",
      offsetCm: 32,
      widthCm: 80,
      clearanceDepthCm: 0,
    });

    expect(undoButton).toBeEnabled();

    fireEvent.click(undoButton);
    expect(usePlannerStore.getState().projects[0]?.openings).toHaveLength(0);
    expect(redoButton).toBeEnabled();

    fireEvent.click(redoButton);
    expect(usePlannerStore.getState().projects[0]?.openings).toHaveLength(1);
  });
});
