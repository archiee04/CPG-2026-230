import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "../styles.css?url";
import { AppHeader } from "@/components/portal/AppHeader";
import { Toaster } from "@/components/ui/sonner";
import { ComplaintProvider } from "@/lib/complaint-store";
import { RoleProvider } from "@/lib/role-context";
import { PotholeProvider } from "@/lib/pothole-store";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "author", content: "Municipal Corporation Patiala" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function PortalFooter() {
  return (
    <footer className="mt-10 border-t border-border bg-card">
      <div className="mx-auto grid max-w-[1600px] gap-6 px-4 py-8 text-sm lg:grid-cols-3 lg:px-6">
        <div>
          <p className="text-sm font-bold">RoadWatch</p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            AI-assisted road condition monitoring and pothole grievance redressal platform,
            operated jointly by the Municipal Corporation Patiala and PWD (B&amp;R), Punjab.
          </p>
        </div>
        <div className="text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">Detection sources</p>
          <p className="mt-1.5">
            AI vehicle-mounted vision · IMU / vibration sensing · Multi-pass observations ·
            Citizen complaints · Manual field inspection
          </p>
        </div>
        <div className="text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">Helpline</p>
          <p className="mt-1.5">Municipal control room · 0175-2XXXXXX</p>
          <p>roadwatch-patiala@punjab.gov.in</p>
          <p className="mt-3">Prototype deployment · data limited to Patiala district.</p>
        </div>
      </div>
    </footer>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <RoleProvider>
        <ComplaintProvider>
          <PotholeProvider>
          <div className="flex min-h-screen flex-col bg-background">
            <AppHeader />
            <main className="flex-1">
              {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
              <Outlet />
            </main>
            <PortalFooter />
          </div>
          <Toaster position="top-right" />
        </PotholeProvider>
          </ComplaintProvider>
      </RoleProvider>
    </QueryClientProvider>
  );
}

