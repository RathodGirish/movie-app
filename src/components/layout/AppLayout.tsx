import { useEffect, useState } from "react";
import { AppSidebar } from "./AppSidebar";
import { ExportDropdown } from "@/components/ExportDropdown";
import { Menu } from "lucide-react";

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [compact, setCompact] = useState(true); // Default to compact mode
  const [mobileOpen, setMobileOpen] = useState(false);
  const [height, setHeight] = useState(window.innerHeight);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1025);

  useEffect(() => {
    const handleResize = () => {
      setHeight(window.innerHeight);
      const mobile = window.innerWidth < 1025;
      setIsMobile(mobile);
      
      // Auto-collapse sidebar on tablet, auto-expand on desktop
      if (window.innerWidth >= 1024) {
        setCollapsed(false);
      } else if (window.innerWidth >= 1025 && window.innerWidth < 1024) {
        setCollapsed(true);
      }
    };

    handleResize(); // Initial check
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Close mobile menu when clicking outside
  useEffect(() => {
    if (mobileOpen && isMobile) {
      const handleClickOutside = () => setMobileOpen(false);
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [mobileOpen, isMobile]);

  return (
    <div className="flex w-full relative">
      {/* Mobile Overlay */}
      {isMobile && mobileOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div 
        className={`
          ${isMobile ? 'fixed left-0 top-0 z-50 transform transition-transform duration-300' : 'relative'}
          ${isMobile && !mobileOpen ? '-translate-x-full' : 'translate-x-0'}
        `}
        onClick={(e) => isMobile && e.stopPropagation()}
      >
        <AppSidebar 
          collapsed={isMobile ? false : collapsed} 
          setCollapsed={(val) => {
            if (isMobile) {
              setMobileOpen(false);
            } else {
              setCollapsed(val);
            }
          }} 
          compact={compact}
          setCompact={setCompact}
          height={height} 
        />
      </div>

      {/* Main Content */}
      <main 
        className={`
          flex-1 overflow-y-auto transition-all duration-300
          ${isMobile ? 'w-full' : collapsed ? 'w-[calc(100%-4rem)]' : compact ? 'w-[calc(100%-34rem)]' : 'w-[calc(100%-16rem)]'}
        `} 
        style={{ height: `${height}px` }}
      >
        <div className="p-4 sm:p-6 lg:p-8 space-y-4">
          <div className="flex justify-between items-center gap-4">
            {/* Mobile Menu Button */}
            {isMobile && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setMobileOpen(true);
                }}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <Menu className="h-6 w-6" />
              </button>
            )}
            
            <div className={`${isMobile ? 'flex-1 flex justify-end' : 'ml-auto'}`}>
              <ExportDropdown />
            </div>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}