import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { checkDatabaseTables } from "@/lib/dbInit";
import DatabaseSetup from "@/pages/DatabaseSetup";

interface DatabaseGuardProps {
  children: React.ReactNode;
}

/**
 * Component that checks database status and redirects to setup if needed
 */
export function DatabaseGuard({ children }: DatabaseGuardProps) {
  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const location = useLocation();

  useEffect(() => {
    // Skip check if already on setup page
    if (location.pathname === "/setup") {
      setChecking(false);
      return;
    }

    checkDatabase();
  }, [location.pathname]);

  const checkDatabase = async () => {
    try {
      const status = await checkDatabaseTables();
      setNeedsSetup(!status.allExist);
    } catch (error: any) {
      console.error("Error checking database:", error);
      // If we get a table not found error (PGRST205 or 42P01), definitely need setup
      if (error?.code === "PGRST205" || error?.code === "42P01" || error?.message === "TABLE_NOT_FOUND") {
        setNeedsSetup(true);
      } else {
        // On other errors, also assume setup is needed to be safe
        setNeedsSetup(true);
      }
    } finally {
      setChecking(false);
    }
  };

  if (checking) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground">Checking database connection...</p>
        </div>
      </div>
    );
  }

  if (needsSetup && location.pathname !== "/setup") {
    return <DatabaseSetup />;
  }

  return <>{children}</>;
}

