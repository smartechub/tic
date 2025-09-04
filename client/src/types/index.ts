export interface DashboardStats {
  totalTickets: number;
  openTickets: number;
  resolvedToday: number;
  highPriority: number;
}

export interface TeamPerformance {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  assignedTicketsCount: number;
  resolvedTicketsCount: number;
}

export interface CategoryStats {
  category: string;
  totalTickets: number;
  resolved: number;
  avgResolutionTime: number;
  successRate: number;
}

export type TicketStatus = "open" | "in-progress" | "on-hold" | "resolved" | "closed";
export type TicketPriority = "low" | "medium" | "high" | "urgent";
export type TicketCategory = "hardware" | "software" | "network" | "security" | "email" | "access" | "other";
export type UserRole = "admin" | "agent" | "employee";
export type Team = "field" | "ho";
