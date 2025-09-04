import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { queryClient, apiRequest } from "@/lib/queryClient";
import TicketDetailsModal from "@/components/TicketDetailsModal";
import type { TicketWithRelations } from "@shared/schema";

export default function Tickets() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();
  const [filters, setFilters] = useState({
    status: "",
    team: "",
    priority: "",
    category: "",
  });
  const [page, setPage] = useState(0);
  const [selectedTicket, setSelectedTicket] = useState<TicketWithRelations | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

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
    data: ticketsData,
    isLoading: ticketsLoading,
    error: ticketsError,
  } = useQuery<{ tickets: TicketWithRelations[]; total: number }>({
    queryKey: ["/api/tickets", { ...filters, limit: 10, offset: page * 10 }],
    retry: false,
  });

  const updateTicketMutation = useMutation({
    mutationFn: async ({ id, ...data }: { id: number; status?: string; assignedToId?: string; priority?: string }) => {
      await apiRequest("PATCH", `/api/tickets/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tickets"] });
      toast({
        title: "Success",
        description: "Ticket updated successfully",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error as Error)) {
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
      toast({
        title: "Error",
        description: "Failed to update ticket",
        variant: "destructive",
      });
    },
  });

  // Handle unauthorized errors
  useEffect(() => {
    if (ticketsError && isUnauthorizedError(ticketsError as Error)) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
    }
  }, [ticketsError, toast]);

  const handleFilterChange = (key: string, value: string) => {
    const filterValue = value === "all" ? "" : value;
    setFilters(prev => ({ ...prev, [key]: filterValue }));
    setPage(0);
  };

  const handleViewTicket = async (ticketId: number) => {
    try {
      const response = await fetch(`/api/tickets/${ticketId}`, {
        credentials: "include",
      });
      if (response.ok) {
        const ticket = await response.json();
        setSelectedTicket(ticket);
        setIsModalOpen(true);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load ticket details",
        variant: "destructive",
      });
    }
  };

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

  const getPriorityClass = (priority: string) => {
    switch (priority) {
      case "low": return "text-green-600";
      case "medium": return "text-yellow-600";
      case "high": return "text-red-600";
      case "urgent": return "text-red-700 font-semibold";
      default: return "text-gray-600";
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

  if (!user) return null;

  return (
    <div className="p-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0">
            <CardTitle>Support Tickets</CardTitle>
            <div className="flex items-center space-x-3">
              <Select value={filters.status} onValueChange={(value) => handleFilterChange("status", value)}>
                <SelectTrigger className="w-32" data-testid="select-status-filter">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in-progress">In Progress</SelectItem>
                  <SelectItem value="on-hold">On Hold</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>

              <Select value={filters.department} onValueChange={(value) => handleFilterChange("department", value)}>
                <SelectTrigger className="w-32" data-testid="select-department-filter">
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  <SelectItem value="field">Field Team</SelectItem>
                  <SelectItem value="ho">Head Office</SelectItem>
                </SelectContent>
              </Select>

              <Link href="/create-ticket">
                <Button className="bg-blue-600 hover:bg-blue-700" data-testid="button-new-ticket">
                  <i className="fas fa-plus mr-2"></i>
                  New Ticket
                </Button>
              </Link>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="p-0">
          {ticketsLoading ? (
            <div className="p-8 text-center text-gray-500">Loading tickets...</div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ticket ID</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Employee</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Assigned To</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ticketsData?.tickets?.map((ticket) => (
                      <TableRow key={ticket.id} className="hover:bg-gray-50" data-testid={`row-ticket-${ticket.id}`}>
                        <TableCell className="font-medium text-blue-600">{ticket.ticketId}</TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium text-sm">{ticket.title}</p>
                            <p className="text-gray-500 text-xs truncate max-w-xs">{ticket.description}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusClass(ticket.status)}`}>
                            {ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1).replace("-", " ")}
                          </span>
                        </TableCell>
                        <TableCell className={getPriorityClass(ticket.priority)}>
                          {ticket.priority.charAt(0).toUpperCase() + ticket.priority.slice(1)}
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium text-sm">{ticket.employeeName}</p>
                            <p className="text-gray-500 text-xs">{ticket.employeeId}</p>
                          </div>
                        </TableCell>
                        <TableCell>{ticket.department === "field" ? "Field Team" : "Head Office"}</TableCell>
                        <TableCell>
                          {ticket.assignedTo ? `${ticket.assignedTo.firstName} ${ticket.assignedTo.lastName}` : "Unassigned"}
                        </TableCell>
                        <TableCell className="text-gray-500">{formatTimeAgo(ticket.createdAt!)}</TableCell>
                        <TableCell>
                          <div className="flex space-x-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleViewTicket(ticket.id)}
                              className="text-blue-600 hover:text-blue-500"
                              data-testid={`button-view-ticket-${ticket.id}`}
                            >
                              View
                            </Button>
                            {(user.role === "admin" || user.role === "agent") && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => updateTicketMutation.mutate({ id: ticket.id, status: "in-progress" })}
                                className="text-green-600 hover:text-green-500"
                                disabled={updateTicketMutation.isPending}
                                data-testid={`button-update-ticket-${ticket.id}`}
                              >
                                Update
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
                <div className="flex-1 flex justify-between sm:hidden">
                  <Button
                    variant="outline"
                    onClick={() => setPage(p => Math.max(0, p - 1))}
                    disabled={page === 0}
                    data-testid="button-previous-page"
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setPage(p => p + 1)}
                    disabled={!ticketsData?.tickets || ticketsData.tickets.length < 10}
                    data-testid="button-next-page"
                  >
                    Next
                  </Button>
                </div>
                <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-gray-700">
                      Showing <span className="font-medium">{page * 10 + 1}</span> to{" "}
                      <span className="font-medium">
                        {Math.min((page + 1) * 10, ticketsData?.total || 0)}
                      </span>{" "}
                      of <span className="font-medium">{ticketsData?.total || 0}</span> results
                    </p>
                  </div>
                  <div>
                    <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(p => Math.max(0, p - 1))}
                        disabled={page === 0}
                        className="rounded-l-md"
                        data-testid="button-pagination-previous"
                      >
                        <i className="fas fa-chevron-left"></i>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="bg-blue-50 border-blue-500 text-blue-600"
                        data-testid="text-current-page"
                      >
                        {page + 1}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(p => p + 1)}
                        disabled={!ticketsData?.tickets || ticketsData.tickets.length < 10}
                        className="rounded-r-md"
                        data-testid="button-pagination-next"
                      >
                        <i className="fas fa-chevron-right"></i>
                      </Button>
                    </nav>
                  </div>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Ticket Details Modal */}
      {selectedTicket && (
        <TicketDetailsModal
          ticket={selectedTicket}
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedTicket(null);
          }}
          onUpdate={() => {
            queryClient.invalidateQueries({ queryKey: ["/api/tickets"] });
          }}
        />
      )}
    </div>
  );
}
