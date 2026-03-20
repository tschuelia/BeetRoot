import { Badge } from "@/components/ui/badge";
import { CheckCircle, LoaderCircle, OctagonX } from "lucide-react";
import type { Project } from "@/types";
import type { SaveStatus } from "@/hooks/useProjectAutosave";
import { getProjectDisplayName } from "@/utils/project";

interface AppHeaderProps {
  activeProject: Project | null;
  onHomeClick: () => void;
  onCompleteSetup: () => void;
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
                <h2 className="truncate text-3xl font-semibold tracking-tight">
                  {getProjectDisplayName(activeProject)}
                </h2>
                <p className="text-sm text-muted-foreground">
                  <SaveStatusIndicator saveStatus={saveStatus} />
                </p>
              </div>
              <nav
                aria-label="Projektschritte"
                className="flex flex-wrap items-center gap-2 text-sm xl:justify-end"
              >
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-md border bg-background px-2.5 py-1 text-left cursor-pointer"
                  onClick={onReopenSetup}
                >
                  <Badge
                    className="px-1.5 py-0"
                    variant={activeProject.isSetupComplete ? "outline" : "default"}
                  >
                    1
                  </Badge>
                  <span className="hidden sm:inline">Balkon einrichten</span>
                </button>
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-md border bg-background px-2.5 py-1 text-left cursor-pointer"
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
                </button>
              </nav>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
