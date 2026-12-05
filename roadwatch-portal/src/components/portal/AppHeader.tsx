import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  Bell,
  ChevronDown,
  LogOut,
  MapPin,
  Menu,
  Shield,
  User,
  X,
} from "lucide-react";
import { useRole } from "@/lib/role-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const ADMIN_NAV = [
  { to: "/", label: "Dashboard" },
  { to: "/road-search", label: "Road Search" },
  { to: "/report", label: "Report a Problem" },
  { to: "/records", label: "Records" },
  { to: "/grievances", label: "Grievances" },
] as const;

const CITIZEN_NAV = [
  { to: "/report", label: "Report a Problem" },
  { to: "/grievances", label: "My Complaints" },
] as const;

export function AppHeader() {
  const { setRole, isAdmin, isAuthenticated } = useRole();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const NAV = isAdmin ? ADMIN_NAV : CITIZEN_NAV;

  const logOut = () => {
    setRole(null);
    navigate({ to: "/" });
  };

  return (
    <header className="sticky top-0 z-[900] border-b border-border bg-card/95 backdrop-blur">
      <div className="gov-stripe h-[3px] w-full" />
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-4 px-4 lg:px-6">
        <Link to="/" className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded bg-primary">
            <img src="/favicon.png" alt="" className="h-full w-full object-cover" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[15px] font-bold tracking-tight text-foreground">
              RoadWatch
            </span>
            <span className="hidden text-[11px] text-muted-foreground sm:block">
              Municipal Corporation · PWD (B&amp;R)
            </span>
          </span>
        </Link>

        <nav className="ml-6 hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              className="rounded px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              activeProps={{ className: "bg-primary-soft !text-primary font-semibold" }}
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground md:flex">
            <MapPin className="h-3.5 w-3.5 text-primary" />
            Patiala, Punjab
          </span>
          <button
            type="button"
            aria-label="Notifications"
            className="relative hidden rounded border border-border bg-card p-2 text-muted-foreground hover:bg-accent hover:text-foreground sm:block"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-sev-high" />
          </button>

          {isAuthenticated ? (
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 rounded border border-border bg-card px-2 py-1.5 text-left hover:bg-accent">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-primary-soft text-primary">
                  {isAdmin ? <Shield className="h-4 w-4" /> : <User className="h-4 w-4" />}
                </span>
                <span className="hidden leading-tight sm:block">
                  <span className="block text-xs font-semibold">
                    {isAdmin ? "Er. H. Singh" : "Citizen View"}
                  </span>
                  <span className="block text-[10px] text-muted-foreground">
                    {isAdmin ? "Junior Engineer · MC Patiala" : "Public access"}
                  </span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-xs">
                  Signed in as {isAdmin ? "government official" : "citizen"}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logOut}>
                  <LogOut className="mr-2 h-4 w-4" /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to="/login">Log in</Link>
              </Button>
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link to="/register">Register</Link>
              </Button>
            </div>
          )}

          <button
            type="button"
            aria-label="Toggle navigation"
            onClick={() => setOpen((v) => !v)}
            className="rounded border border-border bg-card p-2 lg:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-border bg-card px-4 pb-3 lg:hidden">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              onClick={() => setOpen(false)}
              className={cn("block rounded px-3 py-2.5 text-sm font-medium text-muted-foreground")}
              activeProps={{ className: "bg-primary-soft !text-primary font-semibold" }}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
