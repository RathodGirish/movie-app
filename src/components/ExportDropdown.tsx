import { useState } from "react";
import { Download, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/hooks/use-toast";
import { exportData } from "@/lib/exportAll";

type ModuleOption = { key: "bills" | "clients" | "bank" | "items"; label: string };
type FormatOption = { key: "pdf" | "excel"; label: string };

const modules: ModuleOption[] = [
  { key: "bills", label: "Bills" },
  { key: "clients", label: "Clients" },
  { key: "bank", label: "Bank Details" },
  { key: "items", label: "Items" },
];

const formats: FormatOption[] = [
  { key: "pdf", label: "PDF" },
  { key: "excel", label: "Excel (CSV)" },
];

export function ExportDropdown() {
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [selectedModule, setSelectedModule] = useState<ModuleOption | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<FormatOption | null>(null);

  const handleExport = async () => {
    if (!selectedModule || !selectedFormat) return;
    
    try {
      setLoading(true);
      await exportData(selectedModule.key, selectedFormat.key);
      toast({
        title: "Export started",
        description: `${selectedModule.label} exported as ${selectedFormat.label}.`,
      });
      setOpen(false);
      setSelectedModule(null);
      setSelectedFormat(null);
    } catch (error) {
      toast({
        title: "Export failed",
        description: "Unable to export data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const canExport = selectedModule && selectedFormat;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="gap-2" disabled={loading}>
          <Download className="h-4 w-4" />
          Export Data
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Select Module</DropdownMenuLabel>
        {modules.map((mod) => (
          <DropdownMenuItem
            key={mod.key}
            onClick={(e) => {
              e.preventDefault();
              setSelectedModule(mod);
            }}
            className="flex items-center justify-between"
          >
            <span>{mod.label}</span>
            {selectedModule?.key === mod.key && <Check className="h-4 w-4" />}
          </DropdownMenuItem>
        ))}
        
        <DropdownMenuSeparator />
        
        <DropdownMenuLabel>Select Format</DropdownMenuLabel>
        {formats.map((fmt) => (
          <DropdownMenuItem
            key={fmt.key}
            onClick={(e) => {
              e.preventDefault();
              setSelectedFormat(fmt);
            }}
            className="flex items-center justify-between"
          >
            <span>{fmt.label}</span>
            {selectedFormat?.key === fmt.key && <Check className="h-4 w-4" />}
          </DropdownMenuItem>
        ))}
        
        <DropdownMenuSeparator />
        
        <div className="p-2">
          <Button
            onClick={handleExport}
            disabled={!canExport || loading}
            className="w-full"
            size="sm"
          >
            {loading ? "Exporting..." : "Export"}
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}