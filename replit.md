# Trescent Lifestyles - Smart Home Architectural Intelligence

## Overview

Trescent Lifestyles is a luxury smart home website showcasing **Architectural Intelligence** — the philosophy that technology should behave as an extension of architecture itself (silent, seamless, intentional, invisible). The site integrates premium smart home brands (Lutron, Crestron, Basalte, C SEED, Sonos, Steinway Lyngdorf) into unified living experiences. The application features a modern, crypto-tech inspired design with glass morphism aesthetics, deep navy backgrounds, and electric blue accents.

**CRITICAL**: AURA (Autonomous Unified Response Agent) is Trescent's backend business intelligence platform for smart home configuration, customer service, and operations — NOT the customer-facing smart home AI. The customer-facing philosophy is "Architectural Intelligence."

## Recent Changes (November 23, 2025)

### Latest Updates (Session 6 - Asset Repository Reorganization)
- **Directory Structure**: Separated website assets from product library for better organization
  - `attached_assets/website/` - Static website assets (hero carousel images, logos, brand materials)
  - `attached_assets/products/` - Product library images for admin management and moodboard
- **Admin Product Repository**: Admin panel now exclusively shows product library images
  - New `/api/product-images` endpoint dynamically lists files from products directory
  - Image gallery displays only product images, not website assets
  - Background removal (Photoroom API) integrated for product images
  - Before/after toggle to view original vs processed images
- **Hero Carousel Updates**: Updated all imports to reference website directory
  - 5 hero images moved to website directory with updated import paths
  - No mixing of static assets with product catalog
- **Database Migration**: All existing product records updated to use new paths
  - Product images now stored with `/attached_assets/products/` prefix
  - SQL migration updated 4 existing products successfully
  - Moodboard and preview components work correctly with new paths
- **Photoroom Background Removal**: Complete integration for automatic background removal
  - $0.02 per image processing via Photoroom API
  - Per-image processing state with user feedback toasts
  - Session persistence for processed images
  - Toggle between original and processed versions

### Earlier Updates (Session 5 - Adaptive Moodboard Layout)
- **Adaptive Layout System**: Moodboard automatically adjusts layout based on image orientations
  - First product displayed as "hero" with larger size (2x2 or 3x3 grid span)
  - Landscape images span wider (2-3 columns) for full-width display
  - Portrait images span taller (2 rows) for vertical emphasis
  - Square images use balanced 1x1 or 2x2 spans
  - Smart grid auto-flow with dense packing for professional appearance
- **Automatic Orientation Detection**: Admin computes image orientation on upload
  - Client-side aspect ratio calculation using Image API
  - Orientation classified as landscape (>1.2), portrait (<0.8), or square
  - Metadata stored in database: `orientation` and `aspectRatio` fields
  - Functional state updates prevent stale closure bugs
- **Layout Resolver Utility**: `client/src/lib/moodboardLayout.ts`
  - `getProductOrientation()` helper with fallback logic
  - Uses stored orientation OR computes from aspectRatio
  - Supports unlimited products (no 9-item cap)
  - Dynamic grid column/row spans based on orientation mix
- **Database Schema Extended**: Products table now includes `orientation` (text) and `aspect_ratio` (text)

### Earlier Updates (Session 4 - Product Management Admin Utility)
- **Admin Utility at `/admin`**: Built comprehensive product management system
  - Visual image gallery showing all uploaded files in `attached_assets/`
  - Create products by selecting images and filling in details (name, brand, category, description, tags)
  - Edit and delete existing products with inline form
  - Validation: All required fields enforced (name, brand, category, description, images)
  - Database-backed product catalog using PostgreSQL
  - Products table with UUID primary keys, text arrays for tags/images, and timestamps
- **Moodboard Integration**: Updated `/moodboard` to load products from database instead of hardcoded data
  - Dynamic category filtering based on actual product categories
  - Real-time product search across database catalog
  - Preview functionality shows how moodboard will look with selected products
- **Database Schema**: Added `products` table with fields: id, name, brand, category, description, images[], tags[], featured, orientation, aspectRatio, createdAt, updatedAt
- **API Routes**: Full CRUD operations for products at `/api/products` with Zod validation
- **Brand Consistency**: Moodboard preview component uses database Product type for type safety

### Earlier Updates (Session 3 - AI-Powered Showcase)
- **AI-Powered Showcase Page**: Created interactive portfolio gallery at `/showcase`
  - Natural language search using OpenAI GPT-4o-mini integration
  - 8 filterable project categories (Lighting, Home Theater, Audio, Climate, Security, etc.)
  - Glass morphism project cards with hover effects
  - Modal lightbox for full project details
  - Sample portfolio: 8 prestigious projects (Lutron, Steinway Lyngdorf, C SEED, Crestron, Basalte, Sonos)
  - AI understands queries like "luxury home theaters" or "complete automation for large estates"
- **Navigation**: Added "Showcase" link to main navbar
- **OpenAI Integration**: Set up Replit AI Integrations for cost-efficient AI features (billed to credits, no API key needed)

### Earlier Updates (Session 2)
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

## Color Scheme Documentation

### Fractalized Navy & Electric Blue Palette

**Primary Blues:**
- **Electric Cyan/Blue (Primary)**: `HSL(200, 100%, 60%)` - `#00C8FF`
  - Used for: Brand accents, interactive elements, gradients, glows
  - Appears as the vibrant cyan-blue in "Trescent 2.0" text and button highlights

**Navy Background Layers:**
- **Deep Navy (Background)**: `HSL(220, 45%, 8%)` - `#0A1120` (light mode) / `HSL(220, 25%, 3%)` - `#050911` (dark mode)
  - The darkest base layer
- **Card Navy**: `HSL(220, 40%, 10%)` - `#0D1528` (light) / `HSL(220, 20%, 5%)` - `#070B11` (dark)
  - Glass morphism cards and elevated surfaces
- **Border Navy**: `HSL(220, 35%, 15%)` - `#131F33` (light) / `HSL(220, 15%, 12%)` - `#0F1419` (dark)
  - Subtle borders and dividers

**Accent & Supporting Colors:**
- **Dark Accent Blue**: `HSL(200, 95%, 25%)` - `#013240` (light) / `HSL(195, 95%, 16%)` - `#012029` (dark)
  - Darker blue for hover states and backgrounds
- **Text Foreground**: `HSL(210, 30%, 96%)` - `#EFF3F7` (light) / `HSL(200, 15%, 95%)` - `#EEEFF1` (dark)
  - Off-white with subtle blue tint for main text
- **Muted Text**: `HSL(220, 20%, 60%)` - `#8A97AD` (light) / `HSL(220, 12%, 70%)` - `#ADB2BA` (dark)
  - Gray-blue for secondary text and descriptions

**Special Effects:**
- **Gradient Formula**: `from-primary via-cyan-300 to-primary`
  - Creates the signature electric shimmer on "Trescent 2.0" and "20 YEARS"
  - Blends electric cyan with lighter cyan in the middle
- **Glow Effect**: `rgba(0, 200, 255, 0.15)` to `rgba(0, 200, 255, 0.25)`
  - Soft cyan glow around interactive elements
  - Electric blue aura effect

**Glass Morphism:**
- Semi-transparent white overlays: `rgba(255, 255, 255, 0.03)` to `0.05`
- Backdrop blur: 24px-32px for premium depth
- Subtle white borders: `rgba(255, 255, 255, 0.1)` to `0.12`

This palette creates a futuristic, crypto-tech aesthetic with deep navy foundations and electric cyan accents, perfectly suited for luxury smart home technology.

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