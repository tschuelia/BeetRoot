import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import { usePlannerStore } from "./state/plannerStore";

describe("App", () => {
  beforeEach(() => {
    localStorage.clear();
    usePlannerStore.setState({
      projects: [],
      activeProjectId: null,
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
});
