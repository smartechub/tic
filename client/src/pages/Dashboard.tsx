import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { DashboardStats, TeamPerformance } from "@/types";
import type { TicketWithRelations } from "@shared/schema";

export default function Dashboard() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  const {
    data: stats,
    isLoading: statsLoading,
    error: statsError,
  } = useQuery<DashboardStats>({
    queryKey: ["/api/stats"],
    retry: false,
  });

  const {
    data: teamPerformance,
    isLoading: teamLoading,
    error: teamError,
  } = useQuery<TeamPerformance[]>({
    queryKey: ["/api/team-performance"],
    retry: false,
  });

  const {
    data: recentTicketsData,
    isLoading: ticketsLoading,
    error: ticketsError,
  } = useQuery<{ tickets: TicketWithRelations[]; total: number }>({
    queryKey: ["/api/tickets"],
    retry: false,
  });

  // Handle unauthorized errors
  useEffect(() => {
    const errors = [statsError, teamError, ticketsError].filter(Boolean);
    errors.forEach((error) => {
      if (error && isUnauthorizedError(error as Error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
      }
    });
  }, [statsError, teamError, ticketsError, toast]);

  if (!user) return null;

  const getStatusClass = (status: string) => {
    switch (status) {
      case "open": return "bg-blue-100 text-blue-800 border border-blue-200";
      case "in-progress": return "bg-yellow-100 text-yellow-800 border border-yellow-200";
      case "on-hold": return "bg-orange-100 text-orange-800 border border-orange-200";
      case "resolved": return "bg-green-100 text-green-800 border border-green-200";
      case "closed": return "bg-gray-100 text-gray-800 border border-gray-200";
      default: return "bg-gray-100 text-gray-800 border border-gray-200";
    }
  };

  const formatTimeAgo = (date: Date | string) => {
    const now = new Date();
    const past = new Date(date);
    const diffInHours = Math.floor((now.getTime() - past.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return "Just now";
    if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  };

  return (
    <div className="p-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900" data-testid="text-dashboard-title">
          Welcome back, {user.firstName || user.email}
        </h1>
        <p className="text-gray-600">Here's what's happening with your IT support tickets today.</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-blue-100">
                <i className="fas fa-ticket-alt text-blue-600 text-xl"></i>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Tickets</p>
                <p className="text-2xl font-bold text-gray-900" data-testid="text-total-tickets">
                  {statsLoading ? "..." : stats?.totalTickets || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-yellow-100">
                <i className="fas fa-clock text-yellow-600 text-xl"></i>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Open Tickets</p>
                <p className="text-2xl font-bold text-gray-900" data-testid="text-open-tickets">
                  {statsLoading ? "..." : stats?.openTickets || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-green-100">
                <i className="fas fa-check-circle text-green-600 text-xl"></i>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Resolved Today</p>
                <p className="text-2xl font-bold text-gray-900" data-testid="text-resolved-today">
                  {statsLoading ? "..." : stats?.resolvedToday || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-red-100">
                <i className="fas fa-exclamation-triangle text-red-600 text-xl"></i>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">High Priority</p>
                <p className="text-2xl font-bold text-gray-900" data-testid="text-high-priority">
                  {statsLoading ? "..." : stats?.highPriority || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Tickets */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Tickets</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {ticketsLoading ? (
              <div className="p-4 text-center text-gray-500">Loading tickets...</div>
            ) : recentTicketsData?.tickets?.length ? (
              <div className="divide-y divide-gray-100">
                {recentTicketsData.tickets.slice(0, 5).map((ticket) => (
                  <div key={ticket.id} className="p-4 hover:bg-gray-50 transition-colors" data-testid={`ticket-item-${ticket.id}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="flex-shrink-0">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            {ticket.ticketId}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{ticket.title}</p>
                          <p className="text-xs text-gray-500">
                            {ticket.team === "field" ? "Field Team" : "Head Office"} • {formatTimeAgo(ticket.createdAt!)}
                          </p>
                        </div>
                      </div>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusClass(ticket.status)}`}>
                        {ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1).replace("-", " ")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 text-center text-gray-500">No tickets found</div>
            )}
            <div className="px-6 py-3 bg-gray-50 text-center">
              <Link href="/tickets">
                <div className="text-sm font-medium text-blue-600 hover:text-blue-500 cursor-pointer" data-testid="link-view-all-tickets">
                  View all tickets
                </div>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Team Performance */}
        <Card>
          <CardHeader>
            <CardTitle>Team Performance</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            {teamLoading ? (
              <div className="text-center text-gray-500">Loading performance data...</div>
            ) : teamPerformance?.length ? (
              <div className="space-y-4">
                {teamPerformance.slice(0, 3).map((agent) => (
                  <div key={agent.id} className="flex items-center justify-between" data-testid={`agent-performance-${agent.id}`}>
                    <div className="flex items-center space-x-3">
                      <div className="h-8 w-8 bg-green-100 rounded-full flex items-center justify-center">
                        <span className="text-sm font-medium text-green-600">
                          {`${agent.firstName?.[0] || ""}${agent.lastName?.[0] || ""}`.toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {agent.firstName && agent.lastName ? `${agent.firstName} ${agent.lastName}` : agent.email}
                        </p>
                        <p className="text-xs text-gray-500">IT Support Agent</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-gray-900">
                        {agent.resolvedTicketsCount || 0} resolved
                      </p>
                      <p className="text-xs text-gray-500">This week</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-gray-500">No performance data available</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
