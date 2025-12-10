import { Link, Outlet, useLocation } from "react-router-dom";
import { createContext, useContext, useState, useEffect } from "react";

interface BreadcrumbItem {
  label: string;
  path?: string;
}

interface BreadcrumbContextType {
  teamInfo: { id: string; name: string } | null;
  setTeamInfo: (info: { id: string; name: string } | null) => void;
  appInfo: { name: string } | null;
  setAppInfo: (info: { name: string } | null) => void;
}

const BreadcrumbContext = createContext<BreadcrumbContextType | null>(null);

export function useBreadcrumb() {
  const context = useContext(BreadcrumbContext);
  if (!context) {
    throw new Error("useBreadcrumb must be used within Layout");
  }
  return context;
}

function DarkModeToggle() {
  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("theme");
      if (saved) return saved === "dark";
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [isDark]);

  return (
    <button
      onClick={() => setIsDark(!isDark)}
      className="p-2 rounded-lg bg-tertiary hover:opacity-80 transition-opacity"
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? (
        <svg className="w-5 h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
          />
        </svg>
      ) : (
        <svg className="w-5 h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
          />
        </svg>
      )}
    </button>
  );
}

function Breadcrumbs() {
  const location = useLocation();
  const pathSegments = location.pathname.split("/").filter(Boolean);
  const { teamInfo, appInfo } = useBreadcrumb();

  const breadcrumbs: BreadcrumbItem[] = [{ label: "Home", path: "/" }];

  if (pathSegments[0] === "teams") {
    breadcrumbs.push({ label: "Teams", path: "/teams" });

    if (pathSegments[1]) {
      const teamLabel = teamInfo?.name || "Applications";
      breadcrumbs.push({ label: teamLabel });
    }
  }

  if (pathSegments[0] === "applications" && pathSegments[1]) {
    breadcrumbs.push({ label: "Teams", path: "/teams" });

    if (teamInfo) {
      breadcrumbs.push({ label: teamInfo.name, path: `/teams/${teamInfo.id}` });
    }

    const appLabel = appInfo?.name || "Application Details";
    breadcrumbs.push({ label: appLabel });
  }

  return (
    <nav className="flex items-center gap-2 text-sm text-secondary">
      {breadcrumbs.map((item, index) => (
        <span key={index} className="flex items-center gap-2">
          {index > 0 && (
            <svg
              className="w-4 h-4 text-muted"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          )}
          {item.path ? (
            <Link
              to={item.path}
              className="hover:text-magenta transition-colors"
            >
              {item.label}
            </Link>
          ) : (
            <span className="text-primary font-medium">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function Layout() {
  const [teamInfo, setTeamInfo] = useState<{ id: string; name: string } | null>(null);
  const [appInfo, setAppInfo] = useState<{ name: string } | null>(null);

  return (
    <BreadcrumbContext.Provider value={{ teamInfo, setTeamInfo, appInfo, setAppInfo }}>
      <div className="min-h-screen bg-secondary">
        <header className="bg-primary border-b border-default">
          <div className="max-w-7xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <Link to="/" className="group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-magenta rounded-lg flex items-center justify-center">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <div>
                    <h1 className="text-xl font-bold text-primary group-hover:text-magenta transition-colors">
                      API Portal
                    </h1>
                    <p className="text-xs text-muted">
                      Teams, Applications & Subscriptions
                    </p>
                  </div>
                </div>
              </Link>
              <DarkModeToggle />
            </div>
            <div className="mt-3">
              <Breadcrumbs />
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 py-8">
          <Outlet />
        </main>

        <footer className="border-t border-default py-6 mt-auto">
          <div className="max-w-7xl mx-auto px-4 text-center text-sm text-muted">
            GraphQL Demo Portal
          </div>
        </footer>
      </div>
    </BreadcrumbContext.Provider>
  );
}
