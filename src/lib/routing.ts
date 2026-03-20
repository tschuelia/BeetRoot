export const OVERVIEW_PATH = "/";

export type AppRoute =
  | { kind: "overview" }
  | { kind: "project"; projectId: string };

const normalizePathname = (pathname: string) => {
  if (pathname === "") {
    return OVERVIEW_PATH;
  }

  const normalized = pathname.endsWith("/") && pathname !== OVERVIEW_PATH
    ? pathname.slice(0, -1)
    : pathname;

  return normalized || OVERVIEW_PATH;
};

export const getProjectPath = (projectId: string) => `/projects/${encodeURIComponent(projectId)}`;

export const parseAppRoute = (pathname: string): AppRoute | null => {
  const normalizedPath = normalizePathname(pathname);
  if (normalizedPath === OVERVIEW_PATH) {
    return { kind: "overview" };
  }

  const match = /^\/projects\/([^/]+)$/.exec(normalizedPath);
  if (!match) {
    return null;
  }

  return { kind: "project", projectId: decodeURIComponent(match[1] ?? "") };
};
