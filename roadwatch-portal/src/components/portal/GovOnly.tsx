import { Link } from "@tanstack/react-router";
import { Camera, ClipboardCheck, Database, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRole } from "@/lib/role-context";

export function GovOnlyNotice({
  page,
  description,
}: {
  page: string;
  description?: string;
}) {
  const { isAuthenticated } = useRole();
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 lg:px-6">
      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
        <div className="border-b border-border bg-surface/60 px-6 py-5">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary-soft text-primary">
            <Database className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-xl font-bold">{page} is for authorised officials</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {description ??
              `This section holds detailed historical records and repair analytics maintained by
              Municipal Corporation Patiala / PWD (B&R). You're currently browsing with citizen
              access.`}
          </p>
        </div>
        <div className="px-6 py-5">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            What you can do as a citizen
          </p>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            <Link
              to="/report"
              className="flex items-start gap-2.5 rounded border border-border bg-surface p-3 text-left transition-colors hover:border-border-strong hover:bg-accent/40"
            >
              <Camera className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                <span className="block text-sm font-semibold">Report a road problem</span>
                <span className="block text-xs text-muted-foreground">
                  Share a location and photos of a pothole or damaged road.
                </span>
              </span>
            </Link>
            <Link
              to="/grievances"
              className="flex items-start gap-2.5 rounded border border-border bg-surface p-3 text-left transition-colors hover:border-border-strong hover:bg-accent/40"
            >
              <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                <span className="block text-sm font-semibold">Track my complaints</span>
                <span className="block text-xs text-muted-foreground">
                  Follow the status of reports you&rsquo;ve already filed.
                </span>
              </span>
            </Link>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
            <Button asChild>
              <Link to="/">Back to dashboard</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link to="/login">
                <LogIn className="mr-1.5 h-4 w-4" />
                {isAuthenticated ? "Log in as an official" : "Log in"}
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
