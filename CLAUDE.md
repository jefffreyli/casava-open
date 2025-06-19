# CLAUDE.md - CASAVA v2 Project Guidelines

## Project Overview
CASAVA is a web application that aggregates sublet listings from Facebook Groups and Craigslist across multiple cities. It uses LLM-powered NLP to parse and structure raw listing data.

## Quick Start Commands

### Frontend (Next.js)
```bash
cd frontend
yarn dev        # Start development server
yarn build      # Build for production
yarn start      # Start production server
yarn lint       # Run linter
```

### Backend (Node.js + Express)
```bash
cd backend
yarn dev        # Start development server
yarn build      # Build for production (includes prisma generate)
yarn start      # Start production server
yarn test       # Run tests with Vitest
yarn watch      # Run with auto-reload (nodemon)
yarn cron       # Run cron job manually
```

## Tech Stack

### Frontend
- **Next.js 15.2.4** - React framework
- **TypeScript** - Type safety
- **TailwindCSS 4.0** - Utility-first CSS
- **shadcn/ui** - Component library built on Radix UI
- **NextAuth** - Authentication
- **SWR** - Data fetching
- **Posthog** - Analytics

### Backend
- **Node.js 20.9.0+** with ES modules
- **Express** - REST API framework
- **TypeScript** - Type safety
- **Prisma** - ORM with PostgreSQL (Neon)
- **Winston** - Logging
- **Cron** - Scheduled tasks
- **Puppeteer** - Web scraping
- **Google Gemini/OpenAI** - LLM integration

## Architecture

### Backend Structure
```
backend/
├── src/
│   ├── app.ts              # Express app setup
│   ├── server.ts           # Server entry point
│   ├── config/             # Configuration files
│   ├── controllers/        # API route handlers
│   ├── middleware/         # Express middleware
│   ├── routes/             # API route definitions
│   ├── services/           # Business logic
│   ├── types/              # TypeScript types
│   ├── utils/              # Utility functions
│   └── cron/               # Scheduled tasks
```

### Frontend Structure
```
frontend/src/
├── app/                    # Next.js app directory
│   ├── api/                # API routes
│   ├── explore/            # Main listing page
│   ├── feeds/              # Feed management
│   └── saved/              # Saved listings
├── components/             # React components
├── contexts/               # React contexts
├── hooks/                  # Custom React hooks
├── lib/                    # Utility libraries
└── types/                  # TypeScript types
```

## Key Features & Services

### Backend Services
- **auth.service.ts** - JWT authentication
- **scraping.service.ts** - Web scraping logic
- **processing.service.ts** - LLM processing
- **listing.service.ts** - Listing CRUD operations
- **feed.service.ts** - RSS feed management
- **email.service.ts** - Email notifications

### Data Flow
1. **Scraping**: Cron job runs every 12 hours
2. **Processing**: LLM extracts structured data from scraped content
3. **Storage**: Processed data stored in PostgreSQL via Prisma
4. **API**: Express serves data to frontend
5. **Frontend**: Next.js displays listings with filtering

## Prisma Database Commands
```bash
# Generate Prisma Client after schema changes
npx prisma generate

# Create migration (development)
npx prisma migrate dev --name migration_name

# Apply migrations to production
npx prisma migrate deploy

# View database in Prisma Studio
npx prisma studio

# Reset database (CAUTION: deletes all data)
npx prisma migrate reset
```

## Development Guidelines

### TypeScript Best Practices
- Use `strict: true` in tsconfig
- Avoid `any` types - use `unknown` with type guards
- Use interfaces and type aliases
- Implement proper error handling
- Use async/await over callbacks

### Security Considerations
- Input validation and sanitization
- Use environment variables for secrets
- Implement CORS and secure headers
- Prevent XSS, CSRF, SQL injection
- Use JWT for authentication
- Encrypt sensitive data

### Code Style
- Use early returns for readability
- Descriptive variable/function names
- Event handlers prefixed with "handle"
- Use `const` arrow functions
- Implement accessibility features
- Use Tailwind classes for styling

### Frontend Specific
- Always use absolute imports
- Prefer editing existing files over creating new ones
- Use SWR for data fetching
- Implement proper loading states
- Handle errors gracefully

### Backend Specific
- Use ES modules (`type: "module"`)
- Implement proper middleware
- Use Winston for logging
- Handle async errors properly
- Validate request data with Zod

## Legal Considerations
The project follows established legal precedents for web scraping:
- Only scrapes public data without authentication
- Extracts non-copyrightable facts
- Maintains attribution to original sources
- Implements immediate compliance for cease-and-desist requests

## Environment Variables
Required environment variables (see .env.example in each directory):
- Database connection (Neon PostgreSQL)
- Authentication secrets
- API keys (Google, OpenAI, etc.)
- Email service credentials
- Stripe configuration

## Important Notes
- Node.js 20.9.0+ required for ES modules
- Use `NODE_OPTIONS='--experimental-loader=ts-node/esm'` for TypeScript execution
- Neon requires `?sslmode=require` in connection string
- Frontend uses Next.js 15 with React 19
- Always run `prisma generate` after schema changes

---

# CASAVA Decision Intelligence Engine

CASAVA is a modular, agentic decision intelligence platform that aggregates, analyzes, and ranks options from fragmented, high-regret markets—starting with subletting, but architected for rapid expansion into any domain where information overload and poor decision-making are costly.

## Vision
Empower users to make smarter, regret-free decisions in chaotic markets by surfacing the best, safest, and most relevant options—no matter how fragmented the data or how complex the task.

Build a generic, reusable infrastructure for search, aggregation, and decision support that can be quickly adapted to new verticals (e.g., used cars, rentals, freelance hiring, complex travel).

## Architecture Overview
### Core Components
| Component        | Description                                                                 |
|------------------|-----------------------------------------------------------------------------|
| search           | Unified search interface for querying web and custom sources (Google, Reddit, niche sites). |
| scrape           | Modular scraping engine for extracting structured data from prioritized sources. |
| sources_priority | Configurable ranking of data sources by trust, freshness, and relevance.     |
| dealrank         | AI-driven scoring and ranking engine for surfacing best-fit, bias-aware, and safe options. |
| browser_agent    | (Planned) Automated browser instance launcher for dynamic web tasks and agentic workflows. |

### How It Works
#### User Query Intake
- Users describe their needs in natural language (e.g., “sublets near Amazon SEA33 under $1800”).
- The search module generates multiple targeted queries (e.g., “Seattle sublets”, “sublets near UDistrict”, “sublets Facebook groups”).

#### Source Aggregation
- scrape module fetches results from top Google results and fine-tuned, vertical-specific sources (e.g., Craigslist, Facebook Marketplace, Reddit).
- Sources are prioritized using the sources_priority config for freshness, trust, and relevance.

#### Data Processing & Standardization
- Extracted data is preprocessed (regex, NLP) and standardized using LLMs for consistency and deduplication.
- All listings are attributed to their original sources.

#### Deal Ranking & Personalization
- The dealrank engine scores options based on user preferences, value, risk (e.g., scam likelihood), and cognitive bias mitigation.
- Results are ranked and presented in a transparent, grid-style UI.

#### Agentic Automation (Planned)
- Future integration of browser_agent will enable launching browser instances for complex, dynamic tasks (e.g., joining groups, filling forms), similar to Perplexity Comet or Manus.

## Key Features
- **Generic, Pluggable Modules:** All core components (search, scrape, sources_priority, dealrank) are designed to be easily extended or swapped for new markets.
- **Bias-Aware Guidance:** AI highlights cognitive traps and regret risks, not just best prices.
- **Legal & Ethical Scraping:** Only public, non-authenticated data is scraped; immediate compliance with takedown requests; all facts attributed to sources.
- **Resilient to Data Loss:** System gracefully degrades if a source is lost, always seeking new sources and maintaining value through intelligence, not just access.
- **Ready for Expansion:** Built to support new verticals with minimal code changes—just update queries, sources, and ranking logic.

## Example: Subletting Workflow
**Input:**
User enters: “Quiet sublets near Amazon SEA33 under $1800, walkable to groceries”

**Search:**
- Google: “Seattle sublets”, “sublets near UDistrict”, “sublets Facebook groups”
- Direct: Craigslist, Facebook Marketplace, Reddit threads

**Scrape & Aggregate:**
- Top 3-5 Google results per query
- High-priority vertical sources

**Process:**
- Regex/NLP extraction, LLM standardization
- Deduplication, source attribution

**DealRank:**
- Score by proximity, price, amenities, scam risk, freshness
- Highlight cognitive bias warnings (“Don't overpay for urgency!")

**Present:**
- Grid layout, filters, transparent tradeoffs

## Future Roadmap
- **Browser Agent Integration:** Launch headless browser sessions for dynamic scraping, form filling, and agentic web actions.
- **Multi-Vertical Support:** Rapidly deploy in used cars, rentals, freelance hiring, complex travel, and more.
- **API & SDK:** Expose core modules for integration into partner platforms.

## Quick Start
```bash
# Backend
cd backend
yarn install
yarn dev

# Frontend
cd frontend
yarn install
yarn dev
```

## Legal & Compliance
- Scrapes only public, non-authenticated data
- Extracts non-copyrightable facts, attributes sources
- Immediate compliance with cease-and-desist requests
- Follows legal precedents (hiQ v. LinkedIn, Meta v. Bright Data)

## Contributing
- Add new sources by updating sources_priority and scrape modules
- Extend dealrank logic for new verticals or ranking factors
- Help build out the browser_agent for agentic automation

---

**CASAVA: Never Regret Your Next Move.**
Built for sublets, designed for every high-stakes, high-regret market.