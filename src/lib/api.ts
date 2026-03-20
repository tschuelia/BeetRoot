import type { PlantCatalogItem, Project } from "../types";

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const { headers, ...requestInit } = options;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...requestInit,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  });

  if (!response.ok) {
    let message = "Die Anfrage ist fehlgeschlagen.";
    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload.detail) {
        message = payload.detail;
      }
    } catch {
      // Ignore JSON parsing failures.
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const api = {
  getCatalog: () => request<PlantCatalogItem[]>("/catalog/plants"),
  listProjects: () =>
    request<Pick<Project, "id" | "name" | "createdAt" | "updatedAt" | "isSetupComplete">[]>(
      "/projects",
    ),
  getProject: (projectId: string) => request<Project>(`/projects/${projectId}`),
  createProject: (project: Project) =>
    request<Project>("/projects", {
      method: "POST",
      body: JSON.stringify(project),
    }),
  updateProject: (project: Project) =>
    request<Project>(`/projects/${project.id}`, {
      method: "PUT",
      body: JSON.stringify(project),
    }),
  deleteProject: (projectId: string) =>
    request<void>(`/projects/${projectId}`, {
      method: "DELETE",
    }),
};

export { API_BASE_URL };
