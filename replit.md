# Trescent Lifestyles - Smart Home Architectural Intelligence

## Overview

Trescent Lifestyles is a luxury smart home website showcasing **Architectural Intelligence** — the philosophy that technology should behave as an extension of architecture itself (silent, seamless, intentional, invisible). The site integrates premium smart home brands (Lutron, Crestron, Basalte, C SEED, Sonos, Steinway Lyngdorf) into unified living experiences. The application features a modern, crypto-tech inspired design with glass morphism aesthetics, deep navy backgrounds, and electric blue accents.

**CRITICAL**: AURA (Autonomous Unified Response Agent) is Trescent's backend business intelligence platform for smart home configuration, customer service, and operations — NOT the customer-facing smart home AI. The customer-facing philosophy is "Architectural Intelligence."

## Recent Changes (November 22, 2025)

### Latest Updates (Session 2)
- **Header Enhancement**: Changed "Trescent" to "TRESCENT" in all caps for bolder brand presence
- **Navigation**: Logo and "Intelligence" link now route to homepage
- **About Page Optimizations**:
  - Reduced top gap (pt-40 → pt-24) for tighter, more polished layout
  - Added comprehensive **Press & Media Coverage** section featuring 8 marquee publications:
    - Robb Report, Architectural Digest, Elle Decor, GQ India
    - Bloomberg TV India, Economic Times, Electronic Lifestyles, What Hi-Fi Magazine
  - Renamed "Corporate Partners" → "Business Families" with clarifying subtitle
  - Added Reliance Group to business families list
  - Added matching descriptions to both client columns for perfect alignment
- **Hero Carousel Updates**:
  - Replaced Crestron image with premium glowing control panel (Marc's Office interface)
  - Removed problematic blank slide
  - Final 5-slide carousel: Lutron, C SEED (2 slides), Crestron, Basalte
- **Homepage Streamlining**: Removed "Luxury Meets Intelligence" and "Seamless Integration" sections for cleaner flow

### Earlier Session Updates
- Created comprehensive About Us page focused on **Trescent 2.0** at 20th anniversary
- Integrated real company milestones, awards, and celebrity/corporate clients from web research
- Added Solutions section showcasing 8 smart home subsystems with premium icons
- Updated 3 Pillars to properly represent Architectural Intelligence philosophy (not AURA as customer-facing AI)
- **Note**: Monica Sambharya excluded from all content per user request (separated from company)
- CEO and founder: Harshul Parikh

## Key Achievements Highlighted
- Best of Houzz Design (3 years), Lutron West India Champion (2 years)
- #1 Home Theatre Install by What Hi-Fi Magazine
- Featured in Robb Report (5 consecutive years)
- CEDIA India Founding Member
- India's largest 1,20,000 sq ft fully automated residence
- Trusted by India's wealthiest families, Forbes listers, and YPO members
- Celebrity clients: Shah Rukh Khan, Ranbir Kapoor, Alia Bhatt, Akshay Kumar, Shahid Kapoor, Shilpa Shetty, Twinkle Khanna
- Corporate clients: Orbit, Lupin Pharma, ISPAT, Kamala Group, Zee, Emami

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build System**
- React 18 with TypeScript for type-safe component development
- Vite as the build tool and development server for fast HMR and optimized production builds
- Wouter for lightweight client-side routing (single-page application)

**UI Component Library**
- shadcn/ui components built on Radix UI primitives for accessible, customizable interfaces
- Tailwind CSS for utility-first styling with custom design tokens
- Glass morphism design system with backdrop blur effects and semi-transparent surfaces
- Custom color palette centered around deep navy (#050911), electric blues, and cyan accents

**State Management & Data Fetching**
- TanStack React Query for server state management and caching
- Custom query client configured with infinite stale time and disabled auto-refetching
- Toast notifications via Radix UI Toast primitives

**Design System**
- Typography: Inter/Poppins for body text, with varied weights for hierarchy
- Spacing: Consistent 4px-based scale (4, 6, 8, 12, 16, 20, 24)
- Component library includes carousels (Embla), forms (React Hook Form), icons (Lucide React)
- Dark mode only with fractalized navy color scheme

### Backend Architecture

**Server Framework**
- Express.js running on Node.js with TypeScript
- Dual server setup: development (index-dev.ts) and production (index-prod.ts) modes
- Development mode integrates Vite middleware for HMR
- Production mode serves pre-built static assets

**Database Layer**
- Drizzle ORM configured for PostgreSQL dialect
- Schema defined with type-safe models using drizzle-zod for validation
- Connection via Neon Database serverless driver
- In-memory storage fallback (MemStorage class) for development/testing

**Data Models**
- Users table with UUID primary keys, unique usernames, and password storage
- Extensible schema structure ready for additional models

**API Architecture**
- RESTful API pattern with all routes prefixed with `/api`
- Centralized route registration in `server/routes.ts`
- Storage interface pattern for abstracting database operations
- Request logging middleware tracking path, duration, and response data

### External Dependencies

**Database & ORM**
- PostgreSQL (via Neon Database serverless connection)
- Drizzle ORM for type-safe database queries and migrations
- drizzle-kit for schema management and migrations

**UI Component Libraries**
- Radix UI primitives (23+ component packages) for accessible headless components
- Embla Carousel with autoplay plugin for image galleries
- cmdk for command palette interfaces
- Lucide React for consistent iconography

**Form & Validation**
- React Hook Form for performant form state management
- Zod for runtime type validation and schema definitions
- @hookform/resolvers for integrating Zod with React Hook Form

**Development Tools**
- Replit-specific plugins: runtime error overlay, cartographer, dev banner
- TypeScript with strict mode enabled
- ESBuild for production server bundling

**Styling & Theming**
- Tailwind CSS with PostCSS processing
- class-variance-authority (CVA) for variant-based component APIs
- clsx and tailwind-merge for conditional class composition
- Custom CSS variables for theming and elevation effects

**Assets & Content**
- Static images stored in `attached_assets` directory
- Google Fonts integration (Inter, Poppins, DM Sans, Fira Code, Geist Mono)
- Path aliases configured: `@/` for client src, `@shared/` for shared code, `@assets/` for attached assets