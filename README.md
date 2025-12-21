<p align="center">
  <h1 align="center">⚡ MetricOS</h1>
  <p align="center">
    <strong>Talk to Your Data. Get Answers Instantly.</strong>
  </p>
  <p align="center">
    AI-powered analytics that transforms natural language into SQL, insights, and action.
  </p>
  <p align="center">
    <a href="#demo">Demo</a> •
    <a href="#features">Features</a> •
    <a href="#why-motia">Why Motia</a> •
    <a href="#quick-start">Quick Start</a>
  </p>
</p>

---

## 🎯 The Problem

**Data is locked behind SQL expertise.**

Every organization sits on valuable data, but asking simple questions requires:
- Writing complex SQL queries
- Waiting for engineering bandwidth
- Navigating confusing BI dashboards
- Context-switching between multiple tools

**The result?** Decisions delayed. Insights missed. Opportunities lost.

---

## 💡 The Solution

**MetricOS democratizes data access.**

Connect your database. Ask questions in plain English. Get answers in seconds.

```
You: "How many users signed up last month by subscription tier?"

MetricOS
```

No SQL. No waiting. No complexity.

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🗣️ **Natural Language Queries** | Ask questions like you'd ask a colleague |
| 🧠 **Auto Ontology Generation** | Learns your schema, maps to business concepts |
| 💬 **Conversation Memory** | Context-aware follow-ups: "Break that down by month" |
| 🔌 **Multi-Source Connectors** | Supabase, PostgreSQL, CSV files - with individual field configuration |
| ⚡ **Real-Time Streaming** | Watch query progress live with collapsible execution steps |
| 💾 **Persistent Chat History** | SQLite-backed conversations with full history loading |
| 📊 **Paginated Results** | Browse large datasets with prev/next navigation (10 rows per page) |
| 📈 **Auto Visualizations** | Intelligent chart suggestions with Recharts rendering |

---

## 🏆 Built with Motia — Backend Reloaded

> *"Modern backends shouldn't require juggling frameworks, queues, and services."*

MetricOS is built entirely on **[Motia](https://motia.dev)** — the unified backend runtime that powers everything with a single primitive: **Steps**.

### How We Leverage Motia's Core Features

#### � Event-Driven Pipeline (Steps + Events)

Our entire query pipeline is a chain of Motia Steps communicating via events:

```
[API Step: /chat]
       ↓ emit('chat.start')
[Event Step: ExtractIntent] 
       ↓ emit('intent.extracted')
[Event Step: CompileSQL]
       ↓ emit('sql.compiled')
[Event Step: ExecuteQuery]
       ↓ emit('query.complete')
[Event Step: BuildResponse]
       ↓ Final answer to user
```

Each Step is **independent**, **testable**, and **observable**. No monolithic query handler.

#### 📡 Real-Time Streams

Users see live progress as their query executes:

```typescript
// Update stream in any Step
await streams.chatResponse.set(chatId, traceId, {
  status: 'understanding',
  statusMessage: 'Parsing your question...'
});
```

Frontend polls stream → instant UI updates. No WebSocket boilerplate.

#### � Built-in State Management

Conversation history persists across Steps without external Redis/DB setup:

```typescript
// Save conversation context
await state.set('conversations', chatId, messageHistory);

// Retrieve in any subsequent Step
const history = await state.get('conversations', chatId);
```

#### � Observability First

Every request is traced through Motia Workbench:
- **Flow visualization** — See exactly how Steps connect
- **Real-time logs** — Debug issues as they happen
- **State inspector** — View data flowing between Steps

#### 🌐 Multi-Language Ready

Our SQL generation could easily extend to Python Steps for advanced analytics, R for statistical modeling — all running in the same Motia process.

---

### Why Motia Was Perfect for This Project

| Traditional Approach | With Motia |
|---------------------|------------|
| Express.js API + Bull queue + Redis | Single Motia runtime |
| Manual WebSocket setup | Built-in Streams |
| Custom session store | Built-in State |
| Separate observability tools | Workbench included |
| Complex deployment | `motia dev` → production |

**Lines of infrastructure code saved: ~500+**

We focused on building the product, not plumbing.

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        MOTIA RUNTIME                        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│   ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐  │
│   │  Chat   │───▶│ Extract │───▶│ Compile │───▶│ Execute │  │
│   │  API    │    │ Intent  │    │   SQL   │    │  Query  │  │
│   └─────────┘    └────┬────┘    └─────────┘    └────┬────┘  │
│        │              │                             │       │
│        │         ┌────▼────┐                   ┌────▼────┐  │
│        │         │ Claude  │                   │Postgres │  │
│        │         │   LLM   │                   │ SQLite  │  │
│        │         └─────────┘                   └─────────┘  │
│        │                                             │      │
│        └─────────────── streams ◀────────────────────┘      │
│                                                             │
│   ┌─────────────────────────────────────────────────────┐   │
│   │                    STATE LAYER                      │   │
│   │  conversations │ connectors │ ontologies            │   │
│   └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │   Next.js UI     │
                    │   (Frontend)     │
                    └──────────────────┘
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- [OpenRouter API Key](https://openrouter.ai)

### Run Locally

```bash
# Clone
git clone https://github.com/yourusername/metricsops.git && cd metricsops

# Backend
cd app
cp .env.example .env    # Add OPENROUTER_API_KEY
npm install && npm run dev

# Frontend (new terminal)
cd frontend
cp .env.example .env.local
npm install && npm run dev
```

Open **http://localhost:3000** 🚀

### Connect Your Database

#### Supabase (Recommended)

1. Go to **Connectors** page → Click **Supabase**
2. In Supabase Dashboard: **Settings → Database → Session Pooler**
3. Fill in the form:
   - **Connector Name**: My Database
   - **Host URL**: `aws-0-us-east-1.pooler.supabase.com`
   - **Port**: `5432`
   - **User**: `postgres.xxxx` (from Session Pooler)
   - **Password**: Your database password
   - **Database**: `postgres`
4. Click **Connect** ✓

> 💡 **Tip**: Use Session Pooler for IPv4 compatibility. The form handles special characters in passwords automatically.

#### CSV Upload

1. Go to **Connectors** → Click **CSV**
2. Upload your file
3. Start querying immediately!

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Backend Runtime** | [Motia](https://motia.dev) |
| **Frontend** | Next.js 14, React 18, Tailwind |
| **LLM** | Claude 3.5 Sonnet via OpenRouter |
| **Database** | SQLite (internal), PostgreSQL (connectors) |

---

## � Hackathon Alignment

| Criteria | How MetricOS Delivers |
|----------|----------------------|
| **Real-World Impact** | Solves actual data accessibility problem for non-technical teams |
| **Creativity & Innovation** | Novel use of event-driven LLM pipeline with streaming |
| **Technical Excellence** | Clean Step architecture, proper error handling, full observability |
| **Developer Experience** | Connect DB → Ask questions → Get answers. Zero config. |
| **Motia Utilization** | Steps, Events, Streams, State — all core primitives in use |

---

## 📄 License

MIT License

---

<p align="center">
  <strong>Built with ❤️ on Motia for Backend Reloaded Hackathon</strong>
  <br>
  <em>"One primitive. Infinite possibilities."</em>
</p>
