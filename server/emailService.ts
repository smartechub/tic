import nodemailer from 'nodemailer';
import { db } from './db';
import { smtpSettings, users } from '@shared/schema';
import { eq, and, or } from 'drizzle-orm';

interface EmailParams {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
}

export class EmailService {
  private async getSmtpConfig() {
    const [config] = await db.select().from(smtpSettings).where(eq(smtpSettings.isEnabled, true));
    return config;
  }

  async sendEmail(params: EmailParams): Promise<boolean> {
    try {
      const config = await this.getSmtpConfig();
      
      if (!config) {
        console.log('SMTP not configured or disabled');
        return false;
      }

      const transporter = nodemailer.createTransporter({
        host: config.smtpHost,
        port: config.smtpPort,
        secure: config.smtpPort === 465,
        auth: {
          user: config.smtpUser,
          pass: config.smtpPassword,
        },
      });

      await transporter.sendMail({
        from: `"${config.fromName}" <${config.fromEmail}>`,
        to: Array.isArray(params.to) ? params.to.join(', ') : params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
      });

      return true;
    } catch (error) {
      console.error('Email sending failed:', error);
      return false;
    }
  }

  async sendUrgentTicketNotification(ticket: any) {
    // Get all admin and agent users to notify
    const adminEmails = await db
      .select({ email: users.email })
      .from(users)
      .where(
        and(
          eq(users.isActive, true),
          or(eq(users.role, 'admin'), eq(users.role, 'agent'))
        )
      );

    if (adminEmails.length === 0) {
      console.log('No admin or agent users to notify');
      return false;
    }

    const emailAddresses = adminEmails
      .map(user => user.email)
      .filter(email => email) as string[];

    if (emailAddresses.length === 0) {
      console.log('No valid email addresses found');
      return false;
    }

    const emailHtml = `
      <h2 style="color: #dc2626;">🚨 Urgent Ticket Created</h2>
      <p>A new urgent ticket has been created and requires immediate attention.</p>
      
      <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <h3 style="margin-top: 0;">Ticket Details</h3>
        <p><strong>Ticket ID:</strong> ${ticket.ticketId}</p>
        <p><strong>Title:</strong> ${ticket.title}</p>
        <p><strong>Employee:</strong> ${ticket.employeeName} (${ticket.employeeId})</p>
        <p><strong>Email:</strong> ${ticket.emailId}</p>
        <p><strong>Mobile:</strong> ${ticket.mobileNumber}</p>
        <p><strong>Department:</strong> ${ticket.department}</p>
        <p><strong>Category:</strong> ${ticket.category}</p>
        <p><strong>Priority:</strong> <span style="color: #dc2626; font-weight: bold;">URGENT</span></p>
        <p><strong>Description:</strong></p>
        <div style="background: white; padding: 15px; border-radius: 4px; border-left: 4px solid #dc2626;">
          ${ticket.description.replace(/\n/g, '<br>')}
        </div>
      </div>
      
      <p>Please log in to the helpdesk system to view and assign this ticket.</p>
      <p style="color: #6b7280; font-size: 14px;">This is an automated notification from the IT Helpdesk System.</p>
    `;

    return await this.sendEmail({
      to: emailAddresses,
      subject: `🚨 URGENT: New Ticket ${ticket.ticketId} - ${ticket.title}`,
      html: emailHtml,
      text: `URGENT TICKET CREATED\n\nTicket ID: ${ticket.ticketId}\nTitle: ${ticket.title}\nEmployee: ${ticket.employeeName} (${ticket.employeeId})\nEmail: ${ticket.emailId}\nMobile: ${ticket.mobileNumber}\nDepartment: ${ticket.department}\nCategory: ${ticket.category}\nPriority: URGENT\n\nDescription:\n${ticket.description}\n\nPlease log in to the helpdesk system to view and assign this ticket.`
    });
  }

  async testEmail(testEmail: string): Promise<boolean> {
    return await this.sendEmail({
      to: testEmail,
      subject: 'Test Email from IT Helpdesk System',
      html: `
        <h2>✅ SMTP Configuration Test</h2>
        <p>This is a test email to verify your SMTP configuration is working correctly.</p>
        <p>If you received this email, your SMTP settings are properly configured!</p>
        <p style="color: #6b7280; font-size: 14px;">Sent from IT Helpdesk System</p>
      `,
      text: 'SMTP Configuration Test\n\nThis is a test email to verify your SMTP configuration is working correctly.\n\nIf you received this email, your SMTP settings are properly configured!\n\nSent from IT Helpdesk System'
    });
  }
}

export const emailService = new EmailService();