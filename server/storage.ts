import {
  users,
  tickets,
  ticketComments,
  ticketAttachments,
  smtpSettings,
  type User,
  type UpsertUser,
  type Ticket,
  type InsertTicket,
  type UpdateTicket,
  type TicketWithRelations,
  type TicketComment,
  type InsertComment,
  type TicketAttachment,
  type InsertAttachment,
  type UserWithStats,
  type UpdateUser,
  type SmtpSettings,
  type InsertSmtpSettings,
  type UpdateSmtpSettings,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, like, count, sql } from "drizzle-orm";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Additional user operations
  getAllUsers(): Promise<UserWithStats[]>;
  updateUser(userData: UpdateUser): Promise<User>;
  deactivateUser(id: string): Promise<void>;
  
  // Ticket operations
  createTicket(ticket: InsertTicket): Promise<Ticket>;
  getTicket(id: number): Promise<TicketWithRelations | undefined>;
  getTickets(filters?: {
    status?: string;
    department?: string;
    assignedToId?: string;
    createdById?: string;
    priority?: string;
    category?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ tickets: TicketWithRelations[]; total: number }>;
  updateTicket(ticketData: UpdateTicket): Promise<Ticket>;
  assignTicket(ticketId: number, assignedToId: string): Promise<void>;
  
  // Comment operations
  addComment(comment: InsertComment): Promise<TicketComment>;
  getTicketComments(ticketId: number): Promise<(TicketComment & { user: User })[]>;
  
  // Attachment operations
  addAttachment(attachment: InsertAttachment): Promise<TicketAttachment>;
  getTicketAttachments(ticketId: number): Promise<TicketAttachment[]>;
  deleteAttachment(id: number): Promise<void>;
  
  // Statistics
  getTicketStats(): Promise<{
    totalTickets: number;
    openTickets: number;
    resolvedToday: number;
    highPriority: number;
  }>;
  getTeamPerformance(): Promise<UserWithStats[]>;
  getCategoryStats(): Promise<{
    category: string;
    totalTickets: number;
    resolved: number;
    avgResolutionTime: number;
    successRate: number;
  }[]>;
  
  // SMTP Settings
  getSmtpSettings(): Promise<SmtpSettings | undefined>;
  saveSmtpSettings(settings: InsertSmtpSettings): Promise<SmtpSettings>;
  updateSmtpSettings(settings: UpdateSmtpSettings): Promise<SmtpSettings>;
}

export class DatabaseStorage implements IStorage {
  // User operations (required for Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Additional user operations
  async getAllUsers(): Promise<UserWithStats[]> {
    return await db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        profileImageUrl: users.profileImageUrl,
        role: users.role,
        team: users.department,
        isActive: users.isActive,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        assignedTicketsCount: count(tickets.id),
      })
      .from(users)
      .leftJoin(tickets, eq(users.id, tickets.assignedToId))
      .groupBy(users.id)
      .orderBy(users.firstName);
  }

  async updateUser(userData: UpdateUser): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ ...userData, updatedAt: new Date() })
      .where(eq(users.id, userData.id))
      .returning();
    return user;
  }

  async deactivateUser(id: string): Promise<void> {
    await db
      .update(users)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(users.id, id));
  }

  // Ticket operations
  async createTicket(ticket: InsertTicket): Promise<Ticket> {
    // Generate ticket ID
    const year = new Date().getFullYear();
    const count = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(tickets)
      .where(sql`DATE_PART('year', created_at) = ${year}`);
    
    const ticketNumber = String(count[0].count + 1).padStart(3, '0');
    const ticketId = `TK-${year}-${ticketNumber}`;

    const [newTicket] = await db
      .insert(tickets)
      .values({ ...ticket, ticketId })
      .returning();
    return newTicket;
  }

  async getTicket(id: number): Promise<TicketWithRelations | undefined> {
    const [ticket] = await db
      .select()
      .from(tickets)
      .where(eq(tickets.id, id))
      .leftJoin(users, eq(tickets.createdById, users.id));

    if (!ticket) return undefined;

    const assignedUser = ticket.tickets.assignedToId
      ? await this.getUser(ticket.tickets.assignedToId)
      : undefined;

    const comments = await this.getTicketComments(id);
    const attachments = await this.getTicketAttachments(id);

    return {
      ...ticket.tickets,
      createdBy: ticket.users!,
      assignedTo: assignedUser,
      comments,
      attachments,
    };
  }

  async getTickets(filters: {
    status?: string;
    team?: string;
    assignedToId?: string;
    createdById?: string;
    priority?: string;
    category?: string;
    search?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ tickets: TicketWithRelations[]; total: number }> {
    const {
      status,
      team,
      assignedToId,
      createdById,
      priority,
      category,
      search,
      limit = 10,
      offset = 0,
    } = filters;

    let query = db.select().from(tickets);
    let conditions: any[] = [];

    if (status) conditions.push(eq(tickets.status, status));
    if (team) conditions.push(eq(tickets.team, team));
    if (assignedToId) conditions.push(eq(tickets.assignedToId, assignedToId));
    if (createdById) conditions.push(eq(tickets.createdById, createdById));
    if (priority) conditions.push(eq(tickets.priority, priority));
    if (category) conditions.push(eq(tickets.category, category));
    if (search) {
      conditions.push(
        or(
          like(tickets.ticketId, `%${search}%`),
          like(tickets.title, `%${search}%`),
          like(tickets.description, `%${search}%`)
        )
      );
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    const totalQuery = await db
      .select({ count: count() })
      .from(tickets)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    const ticketsData = await (query as any)
      .orderBy(desc(tickets.createdAt))
      .limit(limit)
      .offset(offset);

    // Fetch related data
    const ticketsWithRelations: TicketWithRelations[] = await Promise.all(
      ticketsData.map(async (ticket) => {
        const createdBy = await this.getUser(ticket.createdById);
        const assignedTo = ticket.assignedToId
          ? await this.getUser(ticket.assignedToId)
          : undefined;
        const comments = await this.getTicketComments(ticket.id);
        const attachments = await this.getTicketAttachments(ticket.id);

        return {
          ...ticket,
          createdBy: createdBy!,
          assignedTo,
          comments,
          attachments,
        };
      })
    );

    return {
      tickets: ticketsWithRelations,
      total: totalQuery[0].count,
    };
  }

  async updateTicket(ticketData: UpdateTicket): Promise<Ticket> {
    const updateData: any = { ...ticketData, updatedAt: new Date() };
    
    if (ticketData.status === "resolved") {
      updateData.resolvedAt = new Date();
    }

    const [ticket] = await db
      .update(tickets)
      .set(updateData)
      .where(eq(tickets.id, ticketData.id))
      .returning();
    return ticket;
  }

  async assignTicket(ticketId: number, assignedToId: string): Promise<void> {
    await db
      .update(tickets)
      .set({ assignedToId, updatedAt: new Date() })
      .where(eq(tickets.id, ticketId));
  }

  // Comment operations
  async addComment(comment: InsertComment): Promise<TicketComment> {
    const [newComment] = await db
      .insert(ticketComments)
      .values(comment)
      .returning();
    return newComment;
  }

  async getTicketComments(ticketId: number): Promise<(TicketComment & { user: User })[]> {
    return await db
      .select({
        id: ticketComments.id,
        ticketId: ticketComments.ticketId,
        userId: ticketComments.userId,
        content: ticketComments.content,
        createdAt: ticketComments.createdAt,
        user: users,
      })
      .from(ticketComments)
      .innerJoin(users, eq(ticketComments.userId, users.id))
      .where(eq(ticketComments.ticketId, ticketId))
      .orderBy(ticketComments.createdAt);
  }

  // Attachment operations
  async addAttachment(attachment: InsertAttachment): Promise<TicketAttachment> {
    const [newAttachment] = await db
      .insert(ticketAttachments)
      .values(attachment)
      .returning();
    return newAttachment;
  }

  async getTicketAttachments(ticketId: number): Promise<TicketAttachment[]> {
    return await db
      .select()
      .from(ticketAttachments)
      .where(eq(ticketAttachments.ticketId, ticketId))
      .orderBy(ticketAttachments.createdAt);
  }

  async deleteAttachment(id: number): Promise<void> {
    await db.delete(ticketAttachments).where(eq(ticketAttachments.id, id));
  }

  // Statistics
  async getTicketStats(): Promise<{
    totalTickets: number;
    openTickets: number;
    resolvedToday: number;
    highPriority: number;
  }> {
    const totalTickets = await db.select({ count: count() }).from(tickets);
    
    const openTickets = await db
      .select({ count: count() })
      .from(tickets)
      .where(eq(tickets.status, "open"));

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const resolvedToday = await db
      .select({ count: count() })
      .from(tickets)
      .where(
        and(
          eq(tickets.status, "resolved"),
          sql`DATE(resolved_at) = DATE(${today})`
        )
      );

    const highPriority = await db
      .select({ count: count() })
      .from(tickets)
      .where(
        and(
          or(eq(tickets.priority, "high"), eq(tickets.priority, "urgent")),
          or(eq(tickets.status, "open"), eq(tickets.status, "in-progress"))
        )
      );

    return {
      totalTickets: totalTickets[0].count,
      openTickets: openTickets[0].count,
      resolvedToday: resolvedToday[0].count,
      highPriority: highPriority[0].count,
    };
  }

  async getTeamPerformance(): Promise<UserWithStats[]> {
    return await db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        profileImageUrl: users.profileImageUrl,
        role: users.role,
        team: users.department,
        isActive: users.isActive,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        assignedTicketsCount: count(tickets.id),
        resolvedTicketsCount: sql<number>`COUNT(CASE WHEN ${tickets.status} = 'resolved' THEN 1 END)`,
      })
      .from(users)
      .leftJoin(tickets, eq(users.id, tickets.assignedToId))
      .where(eq(users.role, "agent"))
      .groupBy(users.id)
      .orderBy(desc(sql`COUNT(CASE WHEN ${tickets.status} = 'resolved' THEN 1 END)`));
  }

  async getCategoryStats(): Promise<{
    category: string;
    totalTickets: number;
    resolved: number;
    avgResolutionTime: number;
    successRate: number;
  }[]> {
    return await db
      .select({
        category: tickets.category,
        totalTickets: count(tickets.id),
        resolved: sql<number>`COUNT(CASE WHEN ${tickets.status} = 'resolved' THEN 1 END)`,
        avgResolutionTime: sql<number>`COALESCE(AVG(EXTRACT(EPOCH FROM (resolved_at - created_at))/3600), 0)`,
        successRate: sql<number>`COALESCE(COUNT(CASE WHEN ${tickets.status} = 'resolved' THEN 1 END) * 100.0 / COUNT(*), 0)`,
      })
      .from(tickets)
      .groupBy(tickets.category)
      .orderBy(desc(count(tickets.id)));
  }

  // SMTP Settings
  async getSmtpSettings(): Promise<SmtpSettings | undefined> {
    const [settings] = await db.select().from(smtpSettings);
    return settings;
  }

  async saveSmtpSettings(settingsData: InsertSmtpSettings): Promise<SmtpSettings> {
    const [settings] = await db
      .insert(smtpSettings)
      .values(settingsData)
      .onConflictDoUpdate({
        target: smtpSettings.id,
        set: {
          ...settingsData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return settings;
  }

  async updateSmtpSettings(settingsData: UpdateSmtpSettings): Promise<SmtpSettings> {
    const [settings] = await db
      .update(smtpSettings)
      .set({ ...settingsData, updatedAt: new Date() })
      .where(eq(smtpSettings.id, 1))
      .returning();
    return settings;
  }
}

export const storage = new DatabaseStorage();
