# IT Helpdesk System

## Overview

This is a complete IT ticketing tool (helpdesk system) designed for organizations to manage support requests from both Field Team and Head Office (HO) Team members. The system provides role-based access control with three user types: Admin (full control), IT Support Agent (ticket management), and Employee (ticket creation and viewing). Built as a full-stack web application, it features a modern React frontend with a Node.js/Express backend, using PostgreSQL for data persistence and Replit Auth for user authentication.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript for type safety
- **Styling**: TailwindCSS with shadcn/ui component library for consistent, modern UI
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack Query (React Query) for server state management and caching
- **Forms**: React Hook Form with Zod validation for robust form handling
- **Build Tool**: Vite for fast development and optimized production builds

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules for modern JavaScript features
- **API Design**: RESTful API endpoints with proper HTTP status codes
- **File Uploads**: Multer middleware for handling ticket attachments
- **Session Management**: Express sessions with PostgreSQL store for persistence
- **Error Handling**: Centralized error handling with proper error responses

### Database Design
- **Database**: PostgreSQL with Neon serverless connection
- **ORM**: Drizzle ORM for type-safe database operations
- **Schema**: Well-structured tables for users, tickets, comments, and attachments
- **Migrations**: Drizzle Kit for database schema management
- **Key Tables**:
  - Users: Authentication and role management
  - Tickets: Core ticketing system with status tracking
  - Comments: Ticket communication history
  - Attachments: File storage references
  - Sessions: Authentication session persistence

### Authentication & Authorization
- **Provider**: Replit Auth integration with OpenID Connect
- **Session Storage**: PostgreSQL-backed sessions with automatic cleanup
- **Role-Based Access**: Three-tier permission system (Admin/Agent/Employee)
- **Security**: HTTP-only cookies, CSRF protection, secure session handling

### File Management
- **Storage**: Local file system with configurable upload directory
- **Validation**: File type and size restrictions for security
- **Supported Types**: Images, PDFs, documents, and log files
- **Size Limits**: 10MB maximum file size per upload

## External Dependencies

### Core Framework Dependencies
- **@neondatabase/serverless**: PostgreSQL database connectivity
- **drizzle-orm**: Type-safe database ORM
- **express**: Web application framework
- **react**: Frontend UI library
- **@tanstack/react-query**: Server state management

### UI Component System
- **@radix-ui/***: Comprehensive set of accessible UI primitives
- **tailwindcss**: Utility-first CSS framework
- **class-variance-authority**: Component variant styling
- **clsx**: Conditional class name utility

### Authentication & Security
- **openid-client**: OpenID Connect authentication
- **passport**: Authentication middleware
- **express-session**: Session management
- **connect-pg-simple**: PostgreSQL session store

### Development Tools
- **vite**: Build tool and development server
- **typescript**: Type checking and compilation
- **@replit/vite-plugin-***: Replit-specific development enhancements
- **esbuild**: Production build optimization

### Form & Validation
- **react-hook-form**: Form state management
- **@hookform/resolvers**: Form validation resolvers
- **zod**: Schema validation library

### File Handling
- **multer**: File upload middleware
- **@types/multer**: TypeScript definitions for file uploads