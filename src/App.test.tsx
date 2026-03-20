import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { clearPlantCatalog, setPlantCatalog } from "./data/catalog";
import { usePlannerStore } from "./state/plannerStore";
import { testCatalog } from "./test/catalogFixture";

const fetchMock = vi.fn<typeof fetch>();

describe("App", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    localStorage.clear();
    window.history.replaceState(null, "", "/");
    clearPlantCatalog();
    setPlantCatalog(testCatalog);
    usePlannerStore.setState({
      projects: [],
      activeProjectId: null,
      projectHistories: {},
      historyDrafts: {},
      selectedBedId: null,
      selectedOpeningId: null,
      selectedPlantId: null,
      selectedPlantBedId: null,
      selectedPlantCatalogItemId: "tomato",
      tool: "select",
      errorMessage: null,
    });
  });

  it("loads the shared overview when no projects exist", async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(testCatalog), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    render(<App />);

    expect(await screen.findByRole("heading", { name: /beetroot/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /übersicht/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /hinzufügen/i })).toBeInTheDocument();
    expect(screen.getByText(/noch keine gespeicherten pläne/i)).toBeInTheDocument();
  });

  it("loads shared projects and opens one", async () => {
    const project = {
      id: "project-1",
      name: "Testbalkon",
      createdAt: "2026-03-20T10:00:00.000Z",
      updatedAt: "2026-03-20T10:00:00.000Z",
      isSetupComplete: false,
      balcony: { widthCm: 240, depthCm: 120 },
      beds: [],
      unplacedPlants: [],
      openings: [],
    };

    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(testCatalog), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: project.id,
              name: project.name,
              createdAt: project.createdAt,
              updatedAt: project.updatedAt,
              isSetupComplete: project.isSetupComplete,
            },
          ]),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(project), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    render(<App />);

    expect(await screen.findByRole("heading", { name: /testbalkon/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /öffnen/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /testbalkon/i })).toBeInTheDocument();
      expect(window.location.pathname).toBe("/projects/project-1");
    });
  });

  it("creates an untitled project from the overview add button", async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(testCatalog), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "project-2",
            name: "",
            createdAt: "2026-03-20T11:00:00.000Z",
            updatedAt: "2026-03-20T11:00:00.000Z",
            isSetupComplete: false,
            balcony: { widthCm: 320, depthCm: 180 },
            beds: [],
            unplacedPlants: [],
            openings: [],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: /hinzufügen/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /unbenanntes projekt/i })).toBeInTheDocument();
    });
  });

  it("imports projects from a JSON file into the shared overview", async () => {
    const importedProject = {
      id: "import-project-1",
      name: "Import Balkon",
      createdAt: "2026-03-20T11:30:00.000Z",
      updatedAt: "2026-03-20T11:30:00.000Z",
      isSetupComplete: true,
      balcony: { widthCm: 280, depthCm: 140 },
      beds: [],
      unplacedPlants: [],
      openings: [],
    };

    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(testCatalog), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(importedProject), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    render(<App />);

    expect(await screen.findByRole("button", { name: /importieren/i })).toBeInTheDocument();

    const file = new File(
      [
        JSON.stringify({
          app: "beetroot",
          version: 1,
          exportedAt: "2026-03-20T11:30:00.000Z",
          projects: [importedProject],
        }),
      ],
      "projects.beetroot.json",
      { type: "application/json" },
    );

    fireEvent.change(screen.getByLabelText(/projektdatei importieren/i), {
      target: { files: [file] },
    });

    await waitFor(() => {
      expect(screen.getByText(/import balkon/i)).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/projects",
      expect.objectContaining({
        method: "POST",
      }),
    );
  });

  it("allows changing the project name in setup step one", async () => {
    const project = {
      id: "project-1",
      name: "Testbalkon",
      createdAt: "2026-03-20T10:00:00.000Z",
      updatedAt: "2026-03-20T10:00:00.000Z",
      isSetupComplete: false,
      balcony: { widthCm: 240, depthCm: 120 },
      beds: [],
      unplacedPlants: [],
      openings: [],
    };

    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(testCatalog), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: project.id,
              name: project.name,
              createdAt: project.createdAt,
              updatedAt: project.updatedAt,
              isSetupComplete: project.isSetupComplete,
            },
          ]),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(project), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    render(<App />);

    expect(await screen.findByRole("heading", { name: /testbalkon/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /bearbeiten/i }));
    fireEvent.change(screen.getByRole("textbox", { name: /projektname/i }), {
      target: { value: "Suedbalkon" },
    });
    fireEvent.click(screen.getByRole("button", { name: /speichern/i }));

    expect(screen.getByRole("heading", { name: /suedbalkon/i })).toBeInTheDocument();
  });

  it("opens a project from the URL on initial load", async () => {
    const project = {
      id: "project-1",
      name: "Testbalkon",
      createdAt: "2026-03-20T10:00:00.000Z",
      updatedAt: "2026-03-20T10:00:00.000Z",
      isSetupComplete: false,
      balcony: { widthCm: 240, depthCm: 120 },
      beds: [],
      unplacedPlants: [],
      openings: [],
    };

    window.history.replaceState(null, "", "/projects/project-1");

    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(testCatalog), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: project.id,
              name: project.name,
              createdAt: project.createdAt,
              updatedAt: project.updatedAt,
              isSetupComplete: project.isSetupComplete,
            },
          ]),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(project), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    render(<App />);

    expect(await screen.findByRole("heading", { name: /testbalkon/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/projects/project-1");
  });

  it("supports cmd copy, paste, cut, undo, and redo for plants", async () => {
    const project = {
      id: "project-1",
      name: "Testbalkon",
      createdAt: "2026-03-20T10:00:00.000Z",
      updatedAt: "2026-03-20T10:00:00.000Z",
      isSetupComplete: true,
      balcony: { widthCm: 240, depthCm: 120 },
      beds: [
        {
          id: "bed-1",
          name: "Beet 1",
          xCm: 20,
          yCm: 20,
          widthCm: 120,
          depthCm: 80,
          plants: [],
        },
      ],
      unplacedPlants: [
        {
          id: "plant-1",
          catalogItemId: "tomato",
          xCm: 120,
          yCm: -16,
        },
      ],
      openings: [],
    };

    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(testCatalog), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: project.id,
              name: project.name,
              createdAt: project.createdAt,
              updatedAt: project.updatedAt,
              isSetupComplete: project.isSetupComplete,
            },
          ]),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(project), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValue(
        new Response(JSON.stringify(project), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    render(<App />);

    expect(await screen.findByRole("heading", { name: /testbalkon/i })).toBeInTheDocument();

    usePlannerStore.getState().selectPlant(null, "plant-1");

    fireEvent.keyDown(window, { key: "c", metaKey: true });
    fireEvent.keyDown(window, { key: "v", metaKey: true });

    await waitFor(() => {
      expect(usePlannerStore.getState().projects[0]?.unplacedPlants).toHaveLength(2);
    });

    const pastedPlant = usePlannerStore
      .getState()
      .projects[0]?.unplacedPlants.find((plant) => plant.id !== "plant-1");
    expect(pastedPlant).toMatchObject({
      catalogItemId: "tomato",
      xCm: 128,
      yCm: -8,
    });

    fireEvent.keyDown(window, { key: "x", metaKey: true });

    await waitFor(() => {
      expect(usePlannerStore.getState().projects[0]?.unplacedPlants).toHaveLength(1);
    });

    fireEvent.keyDown(window, { key: "z", metaKey: true });

    await waitFor(() => {
      expect(usePlannerStore.getState().projects[0]?.unplacedPlants).toHaveLength(2);
    });

    fireEvent.keyDown(window, { key: "z", metaKey: true, shiftKey: true });

    await waitFor(() => {
      expect(usePlannerStore.getState().projects[0]?.unplacedPlants).toHaveLength(1);
    });
  });
});
