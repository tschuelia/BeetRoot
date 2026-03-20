import { BookOpenText, Copy, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { PlantSummaryDialog } from "./PlantSummaryDialog";
import type { Project } from "../types";
import { getProjectDisplayName } from "../utils/project";

interface ProjectListProps {
  projects: Project[];
  onOpen: (projectId: string) => void;
  onDuplicate: (projectId: string) => void;
  onDelete: (projectId: string) => void;
}

export function ProjectList({ projects, onOpen, onDuplicate, onDelete }: ProjectListProps) {
  return (
    <section className="mx-auto max-w-6xl">
      {projects.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="p-8 text-sm text-muted-foreground">
            Noch keine gespeicherten Pläne.
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => (
            <ProjectRow
              key={project.id}
              project={project}
              onOpen={onOpen}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

interface ProjectRowProps {
  project: Project;
  onOpen: (projectId: string) => void;
  onDuplicate: (projectId: string) => void;
  onDelete: (projectId: string) => void;
}

function ProjectRow({ project, onOpen, onDuplicate, onDelete }: ProjectRowProps) {
  const [isPlantSummaryOpen, setIsPlantSummaryOpen] = useState(false);

  return (
    <li>
      <Card>
        <CardHeader className="pb-0">
          <button
            type="button"
            className="-mx-2 rounded-md px-2 py-1 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => onOpen(project.id)}
          >
            <CardTitle>{getProjectDisplayName(project)}</CardTitle>
          </button>
        </CardHeader>
        <CardContent className="flex h-full flex-col gap-4 p-5">
          <div className="grid gap-2">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">
                {project.isSetupComplete ? "Planung begonnen" : "Balkon noch nicht eingerichtet"}
              </p>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span>
                {project.balcony.widthCm} × {project.balcony.depthCm} cm
              </span>
              <span>{project.beds.length} Beete</span>
            </div>
          </div>
        </CardContent>
        <CardFooter className="justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            Aktualisiert{" "}
            {new Date(project.updatedAt).toLocaleString("de-DE", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </span>
          <div className="flex items-center justify-end gap-2">
            <Button
              aria-label={`${getProjectDisplayName(project)} Pflanzenübersicht anzeigen`}
              variant="outline"
              size="icon"
              type="button"
              onClick={() => setIsPlantSummaryOpen(true)}
            >
              <BookOpenText className="size-4" />
            </Button>
            <Button
              aria-label={`${getProjectDisplayName(project)} duplizieren`}
              variant="outline"
              size="icon"
              type="button"
              onClick={() => onDuplicate(project.id)}
            >
              <Copy className="size-4" />
            </Button>
            <Button
              aria-label={`${getProjectDisplayName(project)} löschen`}
              variant="destructive"
              size="icon"
              type="button"
              onClick={() => onDelete(project.id)}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </CardFooter>
      </Card>
      <PlantSummaryDialog
        open={isPlantSummaryOpen}
        onOpenChange={setIsPlantSummaryOpen}
        project={project}
      />
    </li>
  );
}
