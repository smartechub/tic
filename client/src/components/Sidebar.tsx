import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Settings } from "lucide-react";

export default function Sidebar() {
  const [location] = useLocation();
  const { user } = useAuth();

  const navigation = [
    { name: "Dashboard", href: "/", icon: "fas fa-tachometer-alt", current: location === "/" },
    { name: "Tickets", href: "/tickets", icon: "fas fa-ticket-alt", current: location === "/tickets" },
    { name: "Create Ticket", href: "/create-ticket", icon: "fas fa-plus", current: location === "/create-ticket" },
    ...(user?.role === "admin" ? [
      { name: "User Management", href: "/users", icon: "fas fa-users", current: location === "/users" }
    ] : []),
    { name: "Reports", href: "/reports", icon: "fas fa-chart-bar", current: location === "/reports" },
  ];

  const getInitials = (firstName?: string, lastName?: string) => {
    if (!firstName && !lastName) return "U";
    return `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase();
  };

  return (
    <div className="flex flex-col w-64 bg-white shadow-sm border-r border-gray-200">
      <div className="flex items-center h-16 px-4 border-b border-gray-200">
        <div className="flex items-center">
          <div className="h-8 w-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <i className="fas fa-ticket-alt text-white text-sm"></i>
          </div>
          <h1 className="ml-3 text-lg font-semibold text-gray-900">IT Helpdesk</h1>
        </div>
      </div>
      
      <nav className="flex-1 px-4 py-4 space-y-1" data-testid="sidebar-navigation">
        {navigation.map((item) => (
          <Link key={item.name} href={item.href}>
            <div
              className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                item.current
                  ? "bg-blue-50 text-blue-700 border-r-2 border-blue-700"
                  : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }`}
              data-testid={`link-${item.name.toLowerCase().replace(/\s+/g, "-")}`}
            >
              <i className={`${item.icon} mr-3`}></i>
              {item.name}
            </div>
          </Link>
        ))}
        
        {user.role === "admin" && (
          <div className="pt-4 mt-4 border-t border-gray-200">
            <Link href="/settings">
              <div className={`flex items-center px-3 py-2 rounded-md text-sm font-medium cursor-pointer ${
                location.startsWith("/settings") ? "bg-blue-100 text-blue-700" : "text-gray-700 hover:bg-gray-100"
              }`}>
                <Settings className="w-4 h-4 mr-3" />
                Settings
              </div>
            </Link>
          </div>
        )}
      </nav>
      
      <div className="p-4 border-t border-gray-200">
        <div className="flex items-center">
          <div className="h-8 w-8 bg-blue-100 rounded-full flex items-center justify-center">
            <span className="text-sm font-medium text-blue-600" data-testid="text-user-initials">
              {getInitials(user?.firstName, user?.lastName)}
            </span>
          </div>
          <div className="ml-3 flex-1">
            <p className="text-sm font-medium text-gray-700" data-testid="text-user-name">
              {user?.firstName && user?.lastName ? `${user.firstName} ${user.lastName}` : user?.email}
            </p>
            <p className="text-xs text-gray-500 capitalize" data-testid="text-user-role">{user?.role}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => window.location.href = "/api/logout"}
            className="text-gray-400 hover:text-gray-600 p-1"
            data-testid="button-logout"
          >
            <i className="fas fa-sign-out-alt"></i>
          </Button>
        </div>
      </div>
    </div>
  );
}
