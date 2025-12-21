# MetricOS - Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [0.3.0] - 2025-12-19 "The UX Polish Update"

### Added
- **Supabase Connector UX**: Individual field form (Host, Port, User, Password, Database) instead of connection string
  - Session Pooler support for IPv4 compatibility
  - Automatic handling of special characters in passwords
- **Paginated Data Tables**: Browse large datasets with Prev/Next navigation (10 rows per page)
- **Chat History Loading**: Click recent chats in sidebar to load full conversation with all messages
- **Active Chat Highlighting**: Selected chat highlighted in Recents sidebar

### Changed
- **Collapsible Execution Steps**: Click step headers to expand/collapse
  - Analysis and Visualization expanded by default
  - Understanding, SQL Query, Query Results collapsed by default
- **Fixed First-Click Toggle**: Collapse/expand now works correctly on first click

### Fixed
- Query executor now uses connection object for PostgreSQL queries (was using undefined connection string)
- Path parameter access fixed for `/conversations/:id` API (req.pathParams.id instead of req.params.id)

---

## [Unreleased]

### Planned
- Python visualization step
- Advanced chart types

## [0.2.0] - 2025-12-17 "The Pastel Update"

### Added
- **Infinite Canvas**: Full Pan & Zoom support for Ontology Graph.
    - Drag background to pan.
    - Scroll wheel to zoom (0.2x - 3.0x).
    - Auto-scaling grid background.
- **Visual Programming Tools**: Draggable nodes, dynamic link routing.

### Changed
- **Total Rebranding**: Switched from "TextQL Green" to "MetricOS Pastel".
    - **Background**: Cream (`#FCF9EA`).
    - **Sidebar**: Teal (`#BADFDB`).
    - **Accents**: Salmon (`#FFA4A4`) with Dark Text (`#1f2937`) for high-contrast accessibility.
- **Micro-Interactions**: Added custom focus rings, hover states, and smooth scroll behaviors.

---

## [0.1.0] - 2025-12-17 "Core UI"

### Added
- **Frontend Core**: Next.js App Router structure.
- **Components**: Sidebar, Chat Interface, Settings, Connectors.
- **Mock Data**: Simulated streaming responses and data tables.

---

## [0.0.1] - 2025-12-17

### Added

#### Documentation
- `README.md` - Project overview and quick start guide
- `IMPLEMENTATION.md` - Full technical architecture and build guide
- `UI-DESIGN.md` - Frontend design specifications based on TextQL UI
- `TASKS.md` - Development task tracking
- `DEVLOG.md` - Engineering decisions log
- `CHANGELOG.md` - This file

#### Research
- Analyzed 74 TextQL documentation files
- Reviewed 12 Motia documentation files
- Captured 9 TextQL UI screenshots for design reference

#### Architecture
- Defined 5-step event pipeline:
  1. Chat API (TypeScript)
  2. Intent Extractor (TypeScript + Claude)
  3. SQL Compiler (TypeScript - deterministic)
  4. Query Executor (TypeScript + PostgreSQL)
  5. Python Visualizer (Python + matplotlib)
  6. Response Builder (TypeScript)

#### Design Decisions
- Chose deterministic SQL compilation over LLM-generated SQL
- Selected Motia as backend framework
- Defined dark theme color palette
- Mapped 12 Motia features to MetricOS components

### Technical Insights
- Discovered TextQL uses deterministic SQL compilation, not LLM
- Identified ontology structure: Objects, Attributes, Metrics, Links
- Confirmed Motia's event-driven architecture maps 1:1 to TextQL

---

## Version History

| Version | Date | Summary |
|---------|------|---------|
| 0.0.1 | 2025-12-17 | Project inception, documentation, architecture |

---

## Upcoming Milestones

| Milestone | Target | Status |
|-----------|--------|--------|
| v0.1.0 | - | Project setup + ontology layer |
| v0.2.0 | - | SQL compiler working |
| v0.3.0 | - | Full pipeline (API to viz) |
| v0.4.0 | - | Frontend chat UI |
| v1.0.0 | - | MVP complete, demo ready |

---

*Maintained by the MetricOS team*
