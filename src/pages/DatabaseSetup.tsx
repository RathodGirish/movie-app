import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Database, CheckCircle2, XCircle, Loader2, Copy, ExternalLink } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  checkDatabaseTables,
  createTablesViaRPC,
  type TableStatus,
} from "@/lib/dbInit";
import { toast } from "@/hooks/use-toast";

export default function DatabaseSetup() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [initializing, setInitializing] = useState(false);
  const [tableStatus, setTableStatus] = useState<TableStatus[]>([]);
  const [allTablesExist, setAllTablesExist] = useState(false);
  const [sqlSchema, setSqlSchema] = useState<string>("");

  useEffect(() => {
    checkTables();
    loadSchema();
  }, []);

  const checkTables = async () => {
    setChecking(true);
    try {
      const status = await checkDatabaseTables();
      setTableStatus(status.tables);
      setAllTablesExist(status.allExist);
    } catch (error) {
      console.error("Error checking tables:", error);
      toast({
        title: "Error",
        description: "Failed to check database status. Please verify your Supabase connection.",
        variant: "destructive",
      });
    } finally {
      setChecking(false);
    }
  };

  const loadSchema = async () => {
    try {
      // Try to fetch the schema file
      const response = await fetch("/supabase-schema.sql");
      if (response.ok) {
        const text = await response.text();
        setSqlSchema(text);
      } else {
        // Fallback: provide instructions
        setSqlSchema("Please see SUPABASE_SETUP.md for the SQL schema.");
      }
    } catch (error) {
      console.error("Error loading schema:", error);
      setSqlSchema("Please see SUPABASE_SETUP.md for the SQL schema.");
    }
  };

  const handleInitialize = async () => {
    setInitializing(true);
    try {
      // Try RPC first
      const result = await createTablesViaRPC();
      
      if (result.success) {
        toast({
          title: "Success",
          description: result.message,
        });
        // Recheck tables with retries (schema cache can take a few seconds to refresh)
        for (let attempt = 0; attempt < 6; attempt++) {
          // eslint-disable-next-line no-await-in-loop
          await checkTables();
          // eslint-disable-next-line no-await-in-loop
          const status = await checkDatabaseTables();
          if (status.allExist) break;
          // eslint-disable-next-line no-await-in-loop
          await new Promise((r) => setTimeout(r, 1500));
        }
      } else {
        // If RPC doesn't work, show manual instructions
        toast({
          title: "Manual Setup Required",
          description: result.message,
          variant: "default",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to initialize database. Please use manual setup.",
        variant: "destructive",
      });
    } finally {
      setInitializing(false);
    }
  };

  const copySchemaToClipboard = () => {
    if (sqlSchema) {
      navigator.clipboard.writeText(sqlSchema);
      toast({
        title: "Copied!",
        description: "SQL schema copied to clipboard. Paste it in Supabase SQL Editor.",
      });
    }
  };

  const openSupabaseSQL = () => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    if (supabaseUrl) {
      const projectRef = supabaseUrl.replace("https://", "").replace(".supabase.co", "");
      window.open(`https://supabase.com/dashboard/project/${projectRef}/sql/new`, "_blank");
    } else {
      toast({
        title: "Error",
        description: "Supabase URL not configured.",
        variant: "destructive",
      });
    }
  };

  if (checking) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Checking database status...</p>
        </div>
      </div>
    );
  }

  if (allTablesExist) {
    return (
      <div className="space-y-6 animate-fade-in max-w-4xl mx-auto p-6">
        <Card className="border-0 shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 text-green-500" />
              <div>
                <CardTitle>Database Ready</CardTitle>
                <CardDescription>All required tables are set up and ready to use.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {tableStatus.map((table) => (
                <div key={table.name} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <span className="font-medium capitalize">{table.name.replace("_", " ")}</span>
                  <Badge variant="secondary" className="gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Exists
                  </Badge>
                </div>
              ))}
            </div>
            <Button onClick={() => navigate("/")} className="w-full">
              Go to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto p-6">
      <div className="text-center space-y-2">
        <Database className="h-12 w-12 mx-auto text-primary" />
        <h1 className="font-display text-3xl font-bold text-foreground">Database Setup Required</h1>
        <p className="text-muted-foreground">
          Some database tables are missing. Set them up to continue.
        </p>
      </div>

      {/* Table Status */}
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle>Table Status</CardTitle>
          <CardDescription>Current status of required database tables</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {tableStatus.map((table) => (
            <div
              key={table.name}
              className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
            >
              <span className="font-medium capitalize">{table.name.replace("_", " ")}</span>
              {table.exists ? (
                <Badge variant="secondary" className="gap-1">
                  <CheckCircle2 className="h-3 w-3" />
                  Exists
                </Badge>
              ) : (
                <Badge variant="destructive" className="gap-1">
                  <XCircle className="h-3 w-3" />
                  Missing
                </Badge>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Setup Options */}
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle>Setup Options</CardTitle>
          <CardDescription>Choose how to set up your database tables</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Automatic Setup */}
          <div className="p-4 border border-border rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Automatic Setup (Recommended)</h3>
                <p className="text-sm text-muted-foreground">
                  Attempts to create tables automatically using Supabase RPC
                </p>
              </div>
              <Button
                onClick={handleInitialize}
                disabled={initializing}
                className="gap-2"
              >
                {initializing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Initializing...
                  </>
                ) : (
                  <>
                    <Database className="h-4 w-4" />
                    Initialize Database
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Manual Setup */}
          <div className="p-4 border border-border rounded-lg space-y-3">
            <div>
              <h3 className="font-semibold mb-2">Manual Setup</h3>
              <p className="text-sm text-muted-foreground mb-4">
                If automatic setup doesn't work, manually run the SQL schema in Supabase SQL Editor
              </p>
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant="outline"
                  onClick={copySchemaToClipboard}
                  className="gap-2"
                  disabled={!sqlSchema}
                >
                  <Copy className="h-4 w-4" />
                  Copy SQL Schema
                </Button>
                <Button
                  variant="outline"
                  onClick={openSupabaseSQL}
                  className="gap-2"
                >
                  <ExternalLink className="h-4 w-4" />
                  Open Supabase SQL Editor
                </Button>
              </div>
            </div>
          </div>

          {/* Instructions */}
          <Alert>
            <AlertTitle>Setup Instructions</AlertTitle>
            <AlertDescription className="space-y-2 mt-2">
              <p><strong>If you're seeing a PGRST205 error:</strong> This means tables don't exist yet. Follow these steps:</p>
              <p>1. Click "Copy SQL Schema" to copy the database schema</p>
              <p>2. Click "Open Supabase SQL Editor" to open your Supabase dashboard</p>
              <p>3. Paste the SQL schema in the SQL Editor and click "Run"</p>
              <p>4. Return here and click "Recheck Database" to verify setup</p>
              <p className="text-sm text-muted-foreground mt-2">
                <strong>Note:</strong> After creating tables, it may take a few seconds for Supabase to update its schema cache.
              </p>
            </AlertDescription>
          </Alert>

          <div className="flex gap-2">
            <Button variant="outline" onClick={checkTables} className="flex-1">
              Recheck Database
            </Button>
            <Button onClick={() => navigate("/")} variant="ghost" className="flex-1">
              Skip (Not Recommended)
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

