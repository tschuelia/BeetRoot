import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Project } from "@/types";
import {
  projectSnapshot,
  readLegacyProjects,
  replaceProjectInStore,
  replaceStoreProjects,
} from "@/app/projectStoreSync";

export type AppStatus = "booting" | "ready";
export type SaveStatus = "idle" | "saving" | "saved" | "error";

interface UseProjectAutosaveOptions {
  activeProject: Project | null;
}

export const useProjectAutosave = ({ activeProject }: UseProjectAutosaveOptions) => {
  const [appStatus, setAppStatus] = useState<AppStatus>("booting");
  const [importableProjects, setImportableProjects] = useState<Project[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const syncedSnapshotsRef = useRef<Record<string, string>>({});
  const autosaveTimeoutRef = useRef<number | null>(null);
  const bootstrappedRef = useRef(false);

  const persistProject = useCallback(async (project: Project) => {
    const currentSnapshot = projectSnapshot(project);
    if (syncedSnapshotsRef.current[project.id] === currentSnapshot) {
      return project;
    }

    setSaveStatus("saving");
    const savedProject =
      syncedSnapshotsRef.current[project.id] === undefined
        ? await api.createProject(project)
        : await api.updateProject(project);

    replaceProjectInStore(savedProject);
    syncedSnapshotsRef.current[savedProject.id] = projectSnapshot(savedProject);
    setSaveStatus("saved");
    return savedProject;
  }, []);

  const loadData = useCallback(async () => {
    const [catalog, projectSummaries] = await Promise.all([api.getCatalog(), api.listProjects()]);
    const fullProjects = await Promise.all(projectSummaries.map((project) => api.getProject(project.id)));
    syncedSnapshotsRef.current = Object.fromEntries(
      fullProjects.map((project) => [project.id, projectSnapshot(project)]),
    );
    replaceStoreProjects(fullProjects);
    setImportableProjects(fullProjects.length === 0 ? readLegacyProjects() : []);
    setSaveStatus("idle");
    setAppStatus("ready");
    bootstrappedRef.current = true;
    return { catalog, fullProjects };
  }, []);

  useEffect(() => {
    if (!activeProject || !bootstrappedRef.current) {
      return;
    }

    if (autosaveTimeoutRef.current) {
      window.clearTimeout(autosaveTimeoutRef.current);
    }

    autosaveTimeoutRef.current = window.setTimeout(() => {
      void persistProject(activeProject).catch(() => {
        setSaveStatus("error");
      });
    }, 700);

    return () => {
      if (autosaveTimeoutRef.current) {
        window.clearTimeout(autosaveTimeoutRef.current);
      }
    };
  }, [activeProject, persistProject]);

  useEffect(() => {
    if (saveStatus !== "saved") {
      return;
    }

    const timeout = window.setTimeout(() => setSaveStatus("idle"), 1600);
    return () => window.clearTimeout(timeout);
  }, [saveStatus]);

  return {
    appStatus,
    importableProjects,
    saveStatus,
    setAppStatus,
    setImportableProjects,
    setSaveStatus,
    persistProject,
    loadData,
    bootstrappedRef,
    syncedSnapshotsRef,
  };
};
