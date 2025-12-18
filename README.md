# MetricOS

> **AI-Powered Analytics Platform** - Connect your data, ask questions in plain English, get SQL + insights instantly.

![MetricOS Demo](docs/images/demo.gif)

## ✨ Features

- **Natural Language to SQL** - Ask questions like "How many users signed up last month?"
- **Connect Any Data Source** - Supabase, PostgreSQL, CSV files (more coming)
- **Semantic Ontology Layer** - Auto-generates data models from your schema
- **Conversation Memory** - Follow-up questions with full context
- **Real-time Streaming** - See query progress as it happens

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- npm or yarn
- OpenRouter API key (for LLM access)

### Local Development

```bash
# Clone the repo
git clone https://github.com/yourusername/metricsops.git
cd metricsops

# Setup environment
cp .env.example .env
# Edit .env and add your OPENROUTER_API_KEY

# Install & run backend
cd app
npm install
npm run dev

# In another terminal - run frontend
cd frontend
npm install
npm run dev
```

Open [http://localhost:3001](http://localhost:3001) to see the UI.

## 🐳 Docker Deployment

```bash
# Build and run both services
docker-compose up --build

# Or run in background
docker-compose up -d
```

- Frontend: http://localhost:3001
- Backend API: http://localhost:3000

## ☁️ Vercel Deployment (Frontend)

1. Push to GitHub
2. Import project in Vercel
3. Set root directory to `frontend`
4. Add environment variable: `NEXT_PUBLIC_API_URL=https://your-backend-url.com`
5. Deploy!

For the backend, use Railway, Render, or any Docker-compatible host.

## 📁 Project Structure

```
metricsops/
├── app/                    # Motia Backend (Event-driven)
│   ├── src/
│   │   ├── api/           # HTTP endpoints
│   │   ├── events/        # Event handlers (pipeline steps)
│   │   ├── lib/           # Core libraries
│   │   │   ├── db/        # SQLite + chat persistence
│   │   │   ├── llm/       # LLM integration (OpenRouter)
│   │   │   └── ontology/  # Semantic layer
│   │   └── streams/       # Real-time data streams
│   ├── ontologies/        # Data model definitions
│   └── data/              # Runtime data (gitignored)
│
├── frontend/              # Next.js 14 Frontend
│   ├── src/
│   │   ├── app/          # App router pages
│   │   ├── components/   # React components
│   │   └── lib/          # API client
│   └── public/           # Static assets
│
└── docs/                  # Additional documentation
```

## 🔧 Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENROUTER_API_KEY` | Yes | API key for LLM access |
| `LLM_MODEL` | No | Override default model (default: claude-3.5-sonnet) |
| `NEXT_PUBLIC_API_URL` | Yes | Backend URL for frontend |

## 🛠️ Tech Stack

- **Backend**: [Motia](https://motia.dev) - Event-driven TypeScript framework
- **Frontend**: Next.js 14 + React 18
- **Database**: SQLite (embedded) + PostgreSQL (via connectors)
- **LLM**: Claude 3.5 Sonnet via OpenRouter
- **Styling**: Tailwind CSS

## 📖 Documentation

- [Implementation Details](IMPLEMENTATION.md)
- [Integration Guide](INTEGRATION.md)
- [Changelog](CHANGELOG.md)

## 🤝 Contributing

Contributions welcome! Please read our contributing guidelines first.

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

---

Built with ❤️ for hackathons
