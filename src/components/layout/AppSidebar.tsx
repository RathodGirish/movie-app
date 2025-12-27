import { LayoutDashboard, FileText, Building2, Users, Menu, LogOut, Package, Settings, Shield, Building, ShoppingCart, Maximize2, Minimize2 } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export function AppSidebar({ 
  collapsed, 
  setCollapsed, 
  compact, 
  setCompact, 
  height 
}: { 
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  compact: boolean;
  setCompact: (compact: boolean) => void;
  height: number;
}) {
  const { logout, profile, user } = useAuth();
  const navigate = useNavigate();

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const navItems = [
    { title: "Dashboard", url: "/", icon: LayoutDashboard },
    { title: "Bills", url: "/bills", icon: FileText },
    { title: "Clients", url: "/clients", icon: Users },
    { title: "Bank Details", url: "/bank-details", icon: Building2 },
    { title: "Items", url: "/items", icon: Package },
    { title: "Shop", url: "/shop", icon: ShoppingCart },
    ...(isAdmin
      ? [{ title: "Companies", url: "/admin/companies", icon: Building }]
      : []),
    ...(profile?.role === "super_admin"
      ? [{ title: "User Management", url: "/admin/users", icon: Shield }]
      : []),
  ];

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <aside
      className={cn(
        "flex flex-col bg-sidebar text-sidebar-foreground transition-all duration-300",
        compact ? collapsed ? "w-16" : "w-34" : "w-64"
      )}
      style={{ height: `${height}px` }}
    >
      {/* Header */}
      <div className={cn(
        "flex items-center border-b border-sidebar-border transition-all duration-300",
        compact ? "justify-between px-4" : "justify-between p-4"
      )}>
        {!collapsed && !compact && (
          <h1 className="font-display text-xl font-bold text-sidebar-primary">
            Customer Billing
          </h1>
        )}
        {!collapsed && compact && (
          <h1 className="font-display text-lg font-bold text-sidebar-primary">
            CB
          </h1>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setCollapsed(!collapsed)}
          className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </div>

      {/* Navigation */}
      <nav className={cn(
        "flex-1 space-y-1 transition-all duration-300",
        compact ? "p-2" : "p-3"
      )}>
        {navItems.map((item) => (
          <NavLink
            key={item.title}
            to={item.url}
            end={item.url === "/"}
            className={cn(
              "flex items-center rounded-lg text-sidebar-foreground/80 transition-all duration-200",
              "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              compact ? "gap-2 px-2 py-2" : "gap-3 px-3 py-2.5",
              collapsed && "justify-center px-2"
            )}
            activeClassName="bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary hover:text-sidebar-primary-foreground"
          >
            <item.icon className={cn("flex-shrink-0", compact ? "h-4 w-4" : "h-5 w-5")} />
            {!collapsed && (
              <span className={cn("font-medium", compact ? "text-xs" : "text-sm")}>
                {item.title}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Compact Mode Toggle */}
      {!collapsed && (
        <div className={cn(
          "border-t border-sidebar-border transition-all duration-300",
          compact ? "p-2" : "p-3"
        )}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCompact(!compact)}
            className={cn(
              "w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              compact ? "gap-2 px-2 py-1.5 h-8" : "gap-3 px-3 py-2"
            )}
          >
            {compact ? (
              <>
                <Maximize2 className="h-4 w-4 flex-shrink-0" />
                <span className="text-xs font-medium">Normal</span>
              </>
            ) : (
              <>
                <Minimize2 className="h-5 w-5 flex-shrink-0" />
                <span className="text-sm font-medium">Compact</span>
              </>
            )}
          </Button>
        </div>
      )}

      {/* User Section & Logout */}
      <div className={cn(
        "border-t border-sidebar-border transition-all duration-300",
        compact ? "p-2" : "p-3"
      )}>
        {collapsed ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            className="w-full text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            title="Logout"
          >
            <LogOut className="h-5 w-5" />
          </Button>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className={cn(
                  "w-full justify-start h-auto text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  compact ? "gap-2 px-2 py-1.5" : "gap-3 px-3 py-2.5"
                )}
              >
                <Avatar className={compact ? "h-6 w-6" : "h-8 w-8"}>
                  <AvatarFallback className={cn(
                    "bg-sidebar-primary text-sidebar-primary-foreground",
                    compact ? "text-xs" : "text-sm"
                  )}>
                    {(user?.email?.[0] || profile?.username?.[0] || "U").toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col items-start text-left">
                  <span className={cn("font-medium", compact ? "text-xs" : "text-sm")}>
                    {profile?.role === "super_admin"
                      ? "Super Admin"
                      : profile?.role === "admin"
                        ? "Admin"
                        : "User"}
                  </span>
                  <span className={cn(
                    "text-sidebar-foreground/60 truncate max-w-[150px]",
                    compact ? "text-[10px]" : "text-xs"
                  )}>
                    {user?.email ?? ""}
                  </span>
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {!isAdmin && (
                <DropdownMenuItem onClick={() => navigate("/profile")}>
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Settings</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem 
                onClick={handleLogout} 
                className="cursor-pointer text-red-600 focus:text-red-600 hover:bg-red-600/10"
              >
                <LogOut className="mr-2 h-4 w-4" />
                <span>Logout</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Footer Info */}
      {!collapsed && !compact && (
        <div className="px-4 pb-4">
          <p className="text-xs text-sidebar-foreground/60 text-center">
            Bill Management System
          </p>
        </div>
      )}
    </aside>
  );
}