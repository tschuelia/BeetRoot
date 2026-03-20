import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, CheckCircle, LoaderCircle, OctagonX, Pencil } from "lucide-react";
import type { Project } from "@/types";
import type { SaveStatus } from "@/hooks/useProjectAutosave";
import { getProjectDisplayName } from "@/utils/project";

interface AppHeaderProps {
  activeProject: Project | null;
  onHomeClick: () => void;
  onCompleteSetup: () => void;
  onRenameProject: (name: string) => void;
  onReopenSetup: () => void;
  saveStatus: SaveStatus;
}

const brandClassName = "cursor-pointer text-xl font-semibold tracking-tight";
const brandHeaderContainerClassName = "w-full px-0 md:px-2";
const headerContainerClassName = "w-full px-4 md:px-6";

const SaveStatusIndicator = ({ saveStatus }: { saveStatus: SaveStatus }) => {
  if (saveStatus === "saving") {
    return <LoaderCircle size={12} className="animate-spin" />;
  }

  if (saveStatus === "error") {
    return <OctagonX size={12} />;
  }

  return <CheckCircle size={12} />;
};

export function AppHeader({
  activeProject,
  onCompleteSetup,
  onHomeClick,
  onRenameProject,
  onReopenSetup,
  saveStatus,
}: AppHeaderProps) {
  if (!activeProject) {
    return (
      <header className="border-b bg-card/95 backdrop-blur">
        <div className={`${brandHeaderContainerClassName} py-3`}>
          <h1 className={brandClassName} onClick={onHomeClick}>
            🫜 BeetRoot
          </h1>
        </div>
      </header>
    );
  }

  return (
    <ProjectHeaderContent
      key={`${activeProject.id}:${activeProject.name}`}
      activeProject={activeProject}
      onCompleteSetup={onCompleteSetup}
      onHomeClick={onHomeClick}
      onRenameProject={onRenameProject}
      onReopenSetup={onReopenSetup}
      saveStatus={saveStatus}
    />
  );
}

function ProjectHeaderContent({
  activeProject,
  onCompleteSetup,
  onHomeClick,
  onRenameProject,
  onReopenSetup,
  saveStatus,
}: AppHeaderProps & { activeProject: Project }) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState(activeProject.name);

  const handleNameAction = () => {
    if (!isEditingName) {
      setDraftName(activeProject.name);
      setIsEditingName(true);
      return;
    }

    onRenameProject(draftName);
    setIsEditingName(false);
  };

  return (
    <header className="border-b bg-card/95 backdrop-blur">
      <div className="py-3">
        <div className={brandHeaderContainerClassName}>
          <div className="flex items-center justify-between gap-4">
            <h1 className={brandClassName} onClick={onHomeClick}>
              🫜 BeetRoot
            </h1>
          </div>
        </div>
        <div className="mt-4 border-t pt-3">
          <div className={headerContainerClassName}>
            <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex min-w-0 items-center gap-2">
                {isEditingName ? (
                  <Input
                    aria-label="Projektname"
                    className="h-auto max-w-xl border-0 px-0 py-0 text-3xl font-semibold tracking-tight shadow-none focus-visible:ring-0"
                    placeholder="Unbenanntes Projekt"
                    value={draftName}
                    onChange={(event) => setDraftName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        handleNameAction();
                      }

                      if (event.key === "Escape") {
                        event.preventDefault();
                        setDraftName(activeProject.name);
                        setIsEditingName(false);
                      }
                    }}
                  />
                ) : (
                  <h2 className="truncate text-3xl font-semibold tracking-tight">
                    {getProjectDisplayName(activeProject)}
                  </h2>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  aria-label={isEditingName ? "Speichern" : "Bearbeiten"}
                  title={isEditingName ? "Speichern" : "Bearbeiten"}
                  onClick={handleNameAction}
                >
                  {isEditingName ? <Check className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
                </Button>
                <p className="text-sm text-muted-foreground">
                  <SaveStatusIndicator saveStatus={saveStatus} />
                </p>
              </div>
              <nav
                aria-label="Projektschritte"
                className="flex flex-wrap items-center gap-2 text-sm xl:justify-end"
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="justify-start text-left"
                  onClick={onReopenSetup}
                >
                  <Badge
                    className="px-1.5 py-0"
                    variant={activeProject.isSetupComplete ? "outline" : "default"}
                  >
                    1
                  </Badge>
                  <span className="hidden sm:inline">Balkon einrichten</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="justify-start text-left"
                  onClick={() => {
                    if (!activeProject.isSetupComplete) {
                      onCompleteSetup();
                    }
                  }}
                >
                  <Badge
                    className="px-1.5 py-0"
                    variant={activeProject.isSetupComplete ? "default" : "outline"}
                  >
                    2
                  </Badge>
                  <span className="hidden sm:inline">Beete planen</span>
                </Button>
              </nav>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
