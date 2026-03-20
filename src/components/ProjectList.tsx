import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Project } from "../types";

interface ProjectListProps {
  projects: Project[];
  onCreate: (name?: string) => void;
  onOpen: (projectId: string) => void;
  onDuplicate: (projectId: string) => void;
  onDelete: (projectId: string) => void;
  onRename: (projectId: string, name: string) => void;
}

export function ProjectList({
  projects,
  onCreate,
  onOpen,
  onDuplicate,
  onDelete,
  onRename,
}: ProjectListProps) {
  const [newProjectName, setNewProjectName] = useState("");

  return (
    <section className="mx-auto grid max-w-6xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Balcony Garden Planner</CardTitle>
          <CardDescription>
            Define your balcony, add openings, place beds, and arrange fruits and vegetables in a 2D
            planner.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-3 md:flex-row md:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              onCreate(newProjectName || undefined);
              setNewProjectName("");
            }}
          >
            <div className="grid flex-1 gap-2">
              <Label htmlFor="new-project-name">Project name</Label>
              <Input
                id="new-project-name"
                aria-label="New project name"
                value={newProjectName}
                onChange={(event) => setNewProjectName(event.target.value)}
                placeholder="My Sunny Balcony"
              />
            </div>
            <Button type="submit">Create project</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Saved Projects</CardTitle>
          <CardDescription>{projects.length} total</CardDescription>
        </CardHeader>
        <CardContent>
          {projects.length === 0 ? (
            <p className="text-sm text-muted-foreground">No saved plans yet.</p>
          ) : (
            <ul className="grid gap-3">
              {projects.map((project) => (
                <ProjectRow
                  key={project.id}
                  project={project}
                  onOpen={onOpen}
                  onDuplicate={onDuplicate}
                  onDelete={onDelete}
                  onRename={onRename}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

interface ProjectRowProps {
  project: Project;
  onOpen: (projectId: string) => void;
  onDuplicate: (projectId: string) => void;
  onDelete: (projectId: string) => void;
  onRename: (projectId: string, name: string) => void;
}

function ProjectRow({ project, onOpen, onDuplicate, onDelete, onRename }: ProjectRowProps) {
  const [draftName, setDraftName] = useState(project.name);

  return (
    <li className="rounded-xl border bg-card">
      <div className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="grid gap-2">
          <Label htmlFor={`project-${project.id}`}>Project name</Label>
          <Input
            id={`project-${project.id}`}
            aria-label={`Rename ${project.name}`}
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            onBlur={() => onRename(project.id, draftName)}
          />
          <p className="text-sm text-muted-foreground">
            Updated{" "}
            {new Date(project.updatedAt).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" type="button" onClick={() => onOpen(project.id)}>
            Open
          </Button>
          <Button variant="outline" type="button" onClick={() => onDuplicate(project.id)}>
            Duplicate
          </Button>
          <Button variant="destructive" type="button" onClick={() => onDelete(project.id)}>
            Delete
          </Button>
        </div>
      </div>
    </li>
  );
}
