import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest } from "@/lib/queryClient";
import type { TicketWithRelations } from "@shared/schema";

interface TicketDetailsModalProps {
  ticket: TicketWithRelations;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

export default function TicketDetailsModal({ ticket, isOpen, onClose, onUpdate }: TicketDetailsModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [comment, setComment] = useState("");
  const [status, setStatus] = useState(ticket.status);
  const [priority, setPriority] = useState(ticket.priority);
  const [assignedToId, setAssignedToId] = useState(ticket.assignedToId || "");

  useEffect(() => {
    setStatus(ticket.status);
    setPriority(ticket.priority);
    setAssignedToId(ticket.assignedToId || "");
  }, [ticket]);

  const addCommentMutation = useMutation({
    mutationFn: async (content: string) => {
      await apiRequest("POST", `/api/tickets/${ticket.id}/comments`, { content });
    },
    onSuccess: () => {
      setComment("");
      onUpdate();
      toast({
        title: "Success",
        description: "Comment added successfully",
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
        description: "Failed to add comment",
        variant: "destructive",
      });
    },
  });

  const updateTicketMutation = useMutation({
    mutationFn: async () => {
      const updateData: any = {};
      if (status !== ticket.status) updateData.status = status;
      if (priority !== ticket.priority) updateData.priority = priority;
      if (assignedToId !== ticket.assignedToId) updateData.assignedToId = assignedToId || null;
      
      if (Object.keys(updateData).length > 0) {
        await apiRequest("PATCH", `/api/tickets/${ticket.id}`, updateData);
      }
    },
    onSuccess: () => {
      onUpdate();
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

  const handleAddComment = () => {
    if (!comment.trim()) return;
    addCommentMutation.mutate(comment);
  };

  const handleUpdate = () => {
    updateTicketMutation.mutate();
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

  const formatTimeAgo = (date: Date | string) => {
    const now = new Date();
    const past = new Date(date);
    const diffInHours = Math.floor((now.getTime() - past.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return "Just now";
    if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  };

  const getInitials = (firstName?: string, lastName?: string) => {
    if (!firstName && !lastName) return "U";
    return `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase();
  };

  const canEdit = user?.role === "admin" || user?.role === "agent" || ticket.createdById === user?.id;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="modal-ticket-details">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Ticket Details - {ticket.ticketId}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              data-testid="button-close-modal"
            >
              <i className="fas fa-times"></i>
            </Button>
          </DialogTitle>
        </DialogHeader>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6">
          {/* Main Ticket Info */}
          <div className="lg:col-span-2 space-y-6">
            <div>
              <h4 className="text-lg font-medium text-gray-900 mb-2" data-testid="text-ticket-title">
                {ticket.title}
              </h4>
              <div className="flex items-center space-x-4 text-sm text-gray-600 mb-4">
                <span data-testid="text-ticket-creator">
                  Created by <strong>{ticket.createdBy.firstName} {ticket.createdBy.lastName}</strong>
                </span>
                <span>•</span>
                <span data-testid="text-ticket-created-time">{formatTimeAgo(ticket.createdAt!)}</span>
              </div>
              <p className="text-gray-700 leading-relaxed" data-testid="text-ticket-description">
                {ticket.description}
              </p>
            </div>
            
            {/* Comments Section */}
            <div>
              <h5 className="text-md font-medium text-gray-900 mb-4">Comments & Updates</h5>
              <div className="space-y-4">
                {ticket.comments?.map((comment) => (
                  <Card key={comment.id} className="border border-gray-200">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          <div className="h-6 w-6 bg-blue-100 rounded-full flex items-center justify-center">
                            <span className="text-xs font-medium text-blue-600">
                              {getInitials(comment.user.firstName || "", comment.user.lastName || "")}
                            </span>
                          </div>
                          <span className="text-sm font-medium text-gray-900">
                            {comment.user.firstName || ""} {comment.user.lastName || ""}
                          </span>
                          <span className="text-xs text-gray-500">
                            {formatTimeAgo(comment.createdAt!)}
                          </span>
                        </div>
                      </div>
                      <p className="text-sm text-gray-700">{comment.content}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
              
              {/* Add Comment Form */}
              <Card className="mt-4 border border-gray-200">
                <CardContent className="p-4">
                  <Textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add a comment or update..."
                    className="border-0 resize-none focus:ring-0 focus:outline-none"
                    rows={3}
                    data-testid="textarea-add-comment"
                  />
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-200">
                    <div className="flex items-center space-x-2">
                      <Button variant="ghost" size="sm" className="text-gray-400 hover:text-gray-600">
                        <i className="fas fa-paperclip"></i>
                      </Button>
                      <Button variant="ghost" size="sm" className="text-gray-400 hover:text-gray-600">
                        <i className="fas fa-image"></i>
                      </Button>
                    </div>
                    <Button
                      onClick={handleAddComment}
                      disabled={!comment.trim() || addCommentMutation.isPending}
                      className="bg-blue-600 hover:bg-blue-700"
                      data-testid="button-add-comment"
                    >
                      {addCommentMutation.isPending ? "Adding..." : "Add Comment"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
          
          {/* Sidebar */}
          <div className="space-y-6">
            {/* Status & Actions */}
            {canEdit && (
              <Card className="bg-gray-50">
                <CardContent className="p-4">
                  <h5 className="text-sm font-medium text-gray-900 mb-3">Status & Actions</h5>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                      <Select value={status} onValueChange={setStatus}>
                        <SelectTrigger data-testid="select-ticket-status">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">Open</SelectItem>
                          <SelectItem value="in-progress">In Progress</SelectItem>
                          <SelectItem value="on-hold">On Hold</SelectItem>
                          <SelectItem value="resolved">Resolved</SelectItem>
                          <SelectItem value="closed">Closed</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Priority</label>
                      <Select value={priority} onValueChange={setPriority}>
                        <SelectTrigger data-testid="select-ticket-priority">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="urgent">Urgent</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <Button
                      onClick={handleUpdate}
                      disabled={updateTicketMutation.isPending}
                      className="w-full bg-blue-600 hover:bg-blue-700"
                      data-testid="button-update-ticket"
                    >
                      {updateTicketMutation.isPending ? "Updating..." : "Update Ticket"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* Ticket Info */}
            <Card className="bg-gray-50">
              <CardContent className="p-4">
                <h5 className="text-sm font-medium text-gray-900 mb-3">Ticket Information</h5>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Status:</span>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getStatusClass(ticket.status)}`}>
                      {ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1).replace("-", " ")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Category:</span>
                    <span className="font-medium capitalize" data-testid="text-ticket-category">
                      {ticket.category}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Department:</span>
                    <span className="font-medium" data-testid="text-ticket-department">
                      {ticket.department === "field" ? "Field Team" : "Head Office"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Employee:</span>
                    <span className="font-medium" data-testid="text-ticket-employee">
                      {ticket.employeeName} ({ticket.employeeId})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Contact:</span>
                    <div className="text-right">
                      <div className="font-medium" data-testid="text-ticket-email">
                        {ticket.emailId}
                      </div>
                      <div className="text-xs text-gray-500" data-testid="text-ticket-mobile">
                        {ticket.mobileNumber}
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Priority:</span>
                    <span className="font-medium capitalize" data-testid="text-ticket-priority">
                      {ticket.priority}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Assigned To:</span>
                    <span className="font-medium" data-testid="text-ticket-assigned">
                      {ticket.assignedTo ? `${ticket.assignedTo.firstName} ${ticket.assignedTo.lastName}` : "Unassigned"}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            {/* Attachments */}
            {ticket.attachments && ticket.attachments.length > 0 && (
              <Card className="bg-gray-50">
                <CardContent className="p-4">
                  <h5 className="text-sm font-medium text-gray-900 mb-3">Attachments</h5>
                  <div className="space-y-2">
                    {ticket.attachments.map((attachment) => (
                      <div key={attachment.id} className="flex items-center space-x-2 p-2 bg-white rounded border">
                        <i className={`fas ${attachment.mimeType.includes('image') ? 'fa-file-image text-blue-500' : 'fa-file-alt text-green-500'}`}></i>
                        <span className="text-sm text-gray-700 flex-1">{attachment.originalName}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => window.open(`/api/attachments/${attachment.id}/download`)}
                          className="text-gray-400 hover:text-gray-600"
                          data-testid={`button-download-attachment-${attachment.id}`}
                        >
                          <i className="fas fa-download text-xs"></i>
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
