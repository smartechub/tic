import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import {
  insertTicketSchema,
  updateTicketSchema,
  insertCommentSchema,
  updateUserSchema,
  insertSmtpSettingsSchema,
  updateSmtpSettingsSchema,
} from "@shared/schema";
import { emailService } from "./emailService";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";

// Setup multer for file uploads
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /\.(jpg|jpeg|png|pdf|doc|docx|txt|log)$/i;
    if (allowedTypes.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type"));
    }
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // User management routes (Admin only)
  app.get("/api/users", isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== "admin") {
        return res.status(403).json({ message: "Forbidden" });
      }
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.patch("/api/users/:id", isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== "admin") {
        return res.status(403).json({ message: "Forbidden" });
      }
      
      const userData = updateUserSchema.parse({
        ...req.body,
        id: req.params.id,
      });
      const updatedUser = await storage.updateUser(userData);
      res.json(updatedUser);
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  app.delete("/api/users/:id", isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== "admin") {
        return res.status(403).json({ message: "Forbidden" });
      }
      await storage.deactivateUser(req.params.id);
      res.json({ message: "User deactivated successfully" });
    } catch (error) {
      console.error("Error deactivating user:", error);
      res.status(500).json({ message: "Failed to deactivate user" });
    }
  });

  // Ticket routes
  app.get("/api/tickets", isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      const filters: any = { ...req.query };
      
      // Role-based filtering
      if (user?.role === "employee") {
        filters.createdById = user.id;
      } else if (user?.role === "agent") {
        filters.assignedToId = user.id;
      }

      const result = await storage.getTickets(filters);
      res.json(result);
    } catch (error) {
      console.error("Error fetching tickets:", error);
      res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  app.get("/api/tickets/:id", isAuthenticated, async (req: any, res) => {
    try {
      const ticket = await storage.getTicket(parseInt(req.params.id));
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      const user = await storage.getUser(req.user.claims.sub);
      
      // Check permissions
      if (
        user?.role === "employee" &&
        ticket.createdById !== user.id
      ) {
        return res.status(403).json({ message: "Forbidden" });
      }

      res.json(ticket);
    } catch (error) {
      console.error("Error fetching ticket:", error);
      res.status(500).json({ message: "Failed to fetch ticket" });
    }
  });

  app.post("/api/tickets", isAuthenticated, async (req: any, res) => {
    try {
      const ticketData = insertTicketSchema.parse({
        ...req.body,
        createdById: req.user.claims.sub,
      });
      const ticket = await storage.createTicket(ticketData);
      
      // Send email notification for urgent tickets
      if (ticket.priority === "urgent" && req.body.urgentNotification) {
        await emailService.sendUrgentTicketNotification(ticket);
      }
      
      res.json(ticket);
    } catch (error) {
      console.error("Error creating ticket:", error);
      res.status(500).json({ message: "Failed to create ticket" });
    }
  });

  app.patch("/api/tickets/:id", isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      const ticket = await storage.getTicket(parseInt(req.params.id));
      
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Check permissions
      if (
        user?.role === "employee" &&
        ticket.createdById !== user.id
      ) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const ticketData = updateTicketSchema.parse({
        ...req.body,
        id: parseInt(req.params.id),
      });
      
      const updatedTicket = await storage.updateTicket(ticketData);
      res.json(updatedTicket);
    } catch (error) {
      console.error("Error updating ticket:", error);
      res.status(500).json({ message: "Failed to update ticket" });
    }
  });

  app.post("/api/tickets/:id/assign", isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== "admin" && user?.role !== "agent") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const { assignedToId } = req.body;
      await storage.assignTicket(parseInt(req.params.id), assignedToId);
      res.json({ message: "Ticket assigned successfully" });
    } catch (error) {
      console.error("Error assigning ticket:", error);
      res.status(500).json({ message: "Failed to assign ticket" });
    }
  });

  // Comment routes
  app.post("/api/tickets/:id/comments", isAuthenticated, async (req: any, res) => {
    try {
      const commentData = insertCommentSchema.parse({
        ...req.body,
        ticketId: parseInt(req.params.id),
        userId: req.user.claims.sub,
      });
      const comment = await storage.addComment(commentData);
      res.json(comment);
    } catch (error) {
      console.error("Error adding comment:", error);
      res.status(500).json({ message: "Failed to add comment" });
    }
  });

  // File upload routes
  app.post("/api/tickets/:id/attachments", isAuthenticated, upload.array("files"), async (req: any, res) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ message: "No files uploaded" });
      }

      const attachments = await Promise.all(
        files.map(async (file) => {
          return await storage.addAttachment({
            ticketId: parseInt(req.params.id),
            filename: file.filename,
            originalName: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
            uploadedById: req.user.claims.sub,
          });
        })
      );

      res.json(attachments);
    } catch (error) {
      console.error("Error uploading files:", error);
      res.status(500).json({ message: "Failed to upload files" });
    }
  });

  app.get("/api/attachments/:id/download", isAuthenticated, async (req: any, res) => {
    try {
      const attachment = await storage.getTicketAttachments(0); // Get by attachment id instead
      // TODO: Implement getAttachmentById in storage
      const attachmentId = parseInt(req.params.id);
      
      // For now, get all attachments and find by ID - should be optimized
      const allAttachments = await storage.getTicketAttachments(0);
      const foundAttachment = allAttachments.find(a => a.id === attachmentId);

      if (!foundAttachment) {
        return res.status(404).json({ message: "Attachment not found" });
      }

      const filePath = path.join(uploadDir, foundAttachment.filename);
      res.download(filePath, foundAttachment.originalName);
    } catch (error) {
      console.error("Error downloading file:", error);
      res.status(500).json({ message: "Failed to download file" });
    }
  });

  // Statistics routes
  app.get("/api/stats", isAuthenticated, async (req: any, res) => {
    try {
      const stats = await storage.getTicketStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  app.get("/api/team-performance", isAuthenticated, async (req: any, res) => {
    try {
      const performance = await storage.getTeamPerformance();
      res.json(performance);
    } catch (error) {
      console.error("Error fetching team performance:", error);
      res.status(500).json({ message: "Failed to fetch team performance" });
    }
  });

  app.get("/api/category-stats", isAuthenticated, async (req: any, res) => {
    try {
      const stats = await storage.getCategoryStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching category stats:", error);
      res.status(500).json({ message: "Failed to fetch category stats" });
    }
  });

  // Export routes
  app.get("/api/export/tickets", isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== "admin") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const { tickets } = await storage.getTickets({ limit: 10000, offset: 0 });
      
      // Convert to CSV
      const headers = [
        "Ticket ID",
        "Title",
        "Status",
        "Priority",
        "Category",
        "Team",
        "Created By",
        "Assigned To",
        "Created At",
        "Resolved At"
      ];
      
      const csvData = tickets.map(ticket => [
        ticket.ticketId,
        ticket.title,
        ticket.status,
        ticket.priority,
        ticket.category,
        ticket.department,
        `${ticket.createdBy.firstName} ${ticket.createdBy.lastName}`,
        ticket.assignedTo ? `${ticket.assignedTo.firstName} ${ticket.assignedTo.lastName}` : "",
        ticket.createdAt?.toISOString(),
        ticket.resolvedAt?.toISOString() || ""
      ]);

      const csv = [headers, ...csvData]
        .map(row => row.map(cell => `"${cell}"`).join(","))
        .join("\n");

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=tickets.csv");
      res.send(csv);
    } catch (error) {
      console.error("Error exporting tickets:", error);
      res.status(500).json({ message: "Failed to export tickets" });
    }
  });

  // SMTP Settings routes (Admin only)
  app.get("/api/smtp-settings", isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== "admin") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const settings = await storage.getSmtpSettings();
      res.json(settings);
    } catch (error) {
      console.error("Error fetching SMTP settings:", error);
      res.status(500).json({ message: "Failed to fetch SMTP settings" });
    }
  });

  app.post("/api/smtp-settings", isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== "admin") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const settingsData = insertSmtpSettingsSchema.parse(req.body);
      const settings = await storage.saveSmtpSettings(settingsData);
      res.json(settings);
    } catch (error) {
      console.error("Error saving SMTP settings:", error);
      res.status(500).json({ message: "Failed to save SMTP settings" });
    }
  });

  app.put("/api/smtp-settings", isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== "admin") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const settingsData = updateSmtpSettingsSchema.parse(req.body);
      const settings = await storage.updateSmtpSettings(settingsData);
      res.json(settings);
    } catch (error) {
      console.error("Error updating SMTP settings:", error);
      res.status(500).json({ message: "Failed to update SMTP settings" });
    }
  });

  app.post("/api/smtp-settings/test", isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== "admin") {
        return res.status(403).json({ message: "Forbidden" });
      }

      if (!user.email) {
        return res.status(400).json({ message: "User email not found" });
      }

      const success = await emailService.testEmail(user.email);
      if (success) {
        res.json({ message: "Test email sent successfully" });
      } else {
        res.status(500).json({ message: "Failed to send test email" });
      }
    } catch (error) {
      console.error("Error sending test email:", error);
      res.status(500).json({ message: "Failed to send test email" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
