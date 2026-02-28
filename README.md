<div align="center">

# 🛡️ GUARDIAN PULSE
### Enterprise AI Risk Intelligence System

[![Node.js](https://img.shields.io/badge/Node.js-22.x-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Microsoft Copilot Studio](https://img.shields.io/badge/Copilot_Studio-M365-0078D4?style=for-the-badge&logo=microsoft&logoColor=white)](https://copilotstudio.microsoft.com/)
[![MCP Protocol](https://img.shields.io/badge/MCP-modelcontextprotocol-FF6B35?style=for-the-badge)](https://modelcontextprotocol.io/)
[![Azure Entra ID](https://img.shields.io/badge/Azure_Entra_ID-OAuth2.0-0078D4?style=for-the-badge&logo=microsoft-azure&logoColor=white)](https://azure.microsoft.com/)
[![Hackathon](https://img.shields.io/badge/Agents_League_2026-33%2F33_pts-gold?style=for-the-badge&logo=trophy&logoColor=white)]()

> **Real-time enterprise risk intelligence powered by a multi-agent AI architecture, MCP protocol, and Microsoft 365 ecosystem.**

![Guardian Pulse Architecture](./docs/guardian_pulse_architecture.png)

</div>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Architecture](#-architecture)
- [Agent Network](#-agent-network)
- [MCP Tools](#-mcp-tools)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Quick Start](#-quick-start)
- [Environment Variables](#-environment-variables)
- [Adaptive Cards UI](#-adaptive-cards-ui)
- [Data Sources](#-data-sources)
- [OAuth Security](#-oauth-security)
- [Hackathon Scoring](#-hackathon-scoring)

---

## 🎯 Overview

**GUARDIAN PULSE** is an enterprise-grade AI Risk Intelligence System built natively on the **Microsoft 365 ecosystem**. It combines a multi-agent architecture in Microsoft Copilot Studio with an external **MCP (Model Context Protocol) server** to deliver real-time risk analysis across three critical dimensions:

| Dimension | Data Source | What it detects |
|-----------|-------------|-----------------|
| 🌐 **External Threats** | NewsAPI + Alpha Vantage | Market crises, fraud, lawsuits, supply disruptions |
| 💓 **Internal Pulse** | Microsoft Graph API | Team burnout, urgent communications, after-hours work |
| 🏭 **Vendor Risk** | NewsAPI + Alpha Vantage | Financial health of suppliers and strategic partners |

The system operates entirely within **Microsoft Teams / M365 Copilot Chat**, delivering rich **Adaptive Card** dashboards with actionable intelligence. Risk alerts are automatically persisted to a **SharePoint** list and escalated to leadership via Teams notifications.

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Enterprise User  │  Microsoft Teams / M365 Copilot Chat    │
│  "Deep scan Boeing supply chain vendors: Spirit, GE..."     │
└────────────────────────────┬────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│           🎯 GUARDIAN PULSE ORCHESTRATOR                     │
│     Microsoft Copilot Studio · Generative AI                │
│     Multi-Agent Coordinator                                  │
│     Deployment: M365 Copilot Chat + Microsoft Teams         │
└──────────┬─────────────────┬────────────────────┬───────────┘
           │                 │                    │
           ▼                 ▼                    ▼
┌──────────────┐  ┌──────────────────┐  ┌──────────────────┐
│  📡 External │  │  💓 Internal     │  │  ⚡ Response     │
│  Sentinel    │  │  Pulse           │  │  Commander       │
│  Sub-Agent   │  │  Sub-Agent       │  │  Sub-Agent       │
│              │  │                  │  │                  │
│  - NewsAPI   │  │  - Engagement    │  │  - Alert gen.    │
│  - Risk sigs │  │  - Urgency det.  │  │  - Action plans  │
│  - Fin. news │  │  - After-hours   │  │  - SP + Teams    │
└──────┬───────┘  └────────┬─────────┘  └────────┬─────────┘
       │                   │                      │
       └──────────┬────────┘                      │
                  ▼                               │
┌─────────────────────────────────────────────────────────────┐
│                    🔧 MCP SERVER                             │
│     Node.js + TypeScript + @modelcontextprotocol/sdk        │
│     StreamableHTTP Transport · Express · Zod                │
│                                                              │
│  get_news_risks │ get_vendor_financial_health │              │
│  get_internal_pulse │ calculate_risk_score │                 │
│  write_risk_alert                                            │
│                                                              │
│     OAuth 2.0 · Microsoft Entra ID · MSAL                   │
│     Client Credentials Flow · Token Cache                    │
└──────┬──────────────────┬───────────────────────┬───────────┘
       │                  │                       │
       ▼                  ▼                       ▼
┌────────────┐  ┌─────────────────┐  ┌───────────────────┐
│  NewsAPI   │  │  Alpha Vantage  │  │  Microsoft Graph  │
│            │  │                 │  │  API              │
│  - Realtime│  │  - Stock prices │  │  - M365 mailbox   │
│  - Keywords│  │  - Financials   │  │  - Calendar data  │
│  - 30d back│  │  - Market sigs  │  │  - SharePoint R/W │
└────────────┘  └─────────────────┘  └───────────────────┘
                                              │
                                              ▼
┌─────────────────────────────────────────────────────────────┐
│           📋 SharePoint RiskAlerts List                      │
│     Fields: Title · RiskScore · RiskLevel · Summary ·       │
│     Department · Status · AlertDate                          │
│     Searchable · Real-Time · Org-wide accessible            │
└─────────────────────────────────────────────────────────────┘
```

---

## 🤖 Agent Network

GUARDIAN PULSE implements a **connected multi-agent architecture** orchestrated by the main Copilot Studio agent:

### 1. 🎯 GUARDIAN PULSE Orchestrator
The central coordinator. Receives natural language instructions from users via Teams/M365 Chat, decomposes them into sub-tasks, delegates to specialized sub-agents, and synthesizes a final risk report.

### 2. 📡 External Sentinel
Monitors external risk signals: financial news, crisis reports, regulatory actions, supply chain disruptions, and market signals. Consumes the `get_news_risks` and `get_vendor_financial_health` MCP tools.

### 3. 💓 Internal Pulse Analyzer
Analyzes team health from Microsoft 365 signals: message urgency patterns, after-hours communication percentage, and engagement trends. Consumes the `get_internal_pulse` MCP tool.

### 4. ⚡ Response Commander
Generates structured action plans, writes risk alerts to SharePoint, and notifies stakeholders via Teams. Consumes the `write_risk_alert` and `calculate_risk_score` MCP tools.

---

## 🔧 MCP Tools

The MCP server exposes **5 tools** via the Model Context Protocol (StreamableHTTP transport):

### `get_news_risks`
```typescript
// Search for external risk signals and negative news
{
  query: string,    // Company name or topic
  industry: string, // Industry sector
  days: number      // Days back to search (1-30)
}
// Returns: articles, riskLevel (LOW/MEDIUM/HIGH/CRITICAL),
//          riskScore (1-10), topRisks[], Adaptive Card
```

### `get_vendor_financial_health`
```typescript
// Analyze vendor financial health via stock + news data
{
  company_name: string, // Vendor or company name
  ticker?: string       // Optional stock ticker
}
// Returns: priceChangePercent, financialRiskScore,
//          assessment (HIGH RISK/MODERATE/HEALTHY), Adaptive Card
```

### `get_internal_pulse`
```typescript
// Analyze team health from Microsoft 365 signals
{
  department: string, // Team or department name
  days: number        // Days back to analyze (1-14)
}
// Returns: urgentSignals, afterHoursPercentage,
//          engagementScore, status, Adaptive Card
```

### `calculate_risk_score`
```typescript
// Calculate composite Guardian Risk Index
{
  company: string,    // Company to analyze
  department: string, // Internal department
  vendors: string[]   // List of vendor names (max 5)
}
// Returns: guardianRiskIndex, riskLevel (GREEN/YELLOW/ORANGE/RED),
//          breakdown { external, internal, vendor }, Adaptive Card
```

### `write_risk_alert`
```typescript
// Persist alert to SharePoint and notify via Teams
{
  title: string,      // Alert title
  risk_score: number, // Score 0-10
  risk_level: string, // GREEN/YELLOW/ORANGE/RED
  summary: string,    // Risk situation summary
  department: string  // Affected department
}
// Returns: alertId (GP-{timestamp}), success/failure status,
//          sharePointStatus, Adaptive Card
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| AI Orchestration | Microsoft Copilot Studio (Generative AI + Multi-agent) |
| Protocol | Model Context Protocol (MCP) — StreamableHTTP |
| Runtime | Node.js 22.x + TypeScript 5.x |
| Web Framework | Express.js |
| Schema Validation | Zod |
| HTTP Client | Axios |
| Auth | Microsoft Entra ID · MSAL · Client Credentials Flow |
| External News | NewsAPI |
| Financial Data | Alpha Vantage |
| M365 Data | Microsoft Graph API v1.0 |
| Storage | SharePoint Online Lists |
| UI Components | Adaptive Cards v1.5 |
| Deployment | M365 Copilot Chat + Microsoft Teams |

---

## 📁 Project Structure

```
GUARDIAN-PULSE/
│
├── 📁 adaptive-cards/          # Adaptive Card JSON schemas
│   ├── emergency-alert.json    # Critical risk alert card
│   ├── risk-dashboard.json     # Full risk dashboard card
│   └── vendor-alert.json       # Vendor risk card
│
├── 📁 demo-data/               # Demo scenarios for testing
│   ├── crisis-email.html       # Sample crisis email template
│   └── demo-scenario.json      # Pre-built demo scenarios
│
├── 📁 docs/                    # Documentation & diagrams
│   └── guardian_pulse_architecture.png
│
├── 📁 mcp-server/              # Core MCP Server
│   ├── 📁 src/
│   │   ├── 📁 auth/
│   │   │   └── entraAuth.ts    # MSAL OAuth2 client credentials
│   │   ├── 📁 types/
│   │   │   └── index.ts        # TypeScript type definitions
│   │   ├── index.ts            # Entry point
│   │   └── server.ts           # Express + MCP server + all 5 tools
│   ├── package.json
│   └── tsconfig.json
│
├── .env.example                # Environment variables template
├── .gitignore
├── LICENSE                     # MIT License
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites

- **Node.js 18+**
- **Microsoft 365 tenant** with Copilot Studio access
- **Azure App Registration** (for Entra ID / MSAL)
- **NewsAPI key** — [newsapi.org](https://newsapi.org)
- **Alpha Vantage key** — [alphavantage.co](https://www.alphavantage.co)

### 1. Clone the repository

```bash
git clone https://github.com/YOUR-USERNAME/guardian-pulse.git
cd guardian-pulse/mcp-server
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

```bash
cp .env.example .env
# Edit .env with your credentials (see section below)
```

### 4. Build and run

```bash
# Development (with hot reload)
npm run dev

# Production
npm run build
npm start
```

### 5. Verify server

```bash
curl http://localhost:3000/health
# {"status":"ok","version":"1.1.0","tools":5,"server":"GUARDIAN PULSE","sharePoint":"connected"}
```

### 6. Verify SharePoint connection

```bash
# Check column names
curl http://localhost:3000/debug/sharepoint-columns

# Test write
curl -X POST http://localhost:3000/debug/test-write
```

### 7. Connect to Copilot Studio

Add the MCP connector in Copilot Studio:
- **Endpoint:** `https://YOUR-SERVER/sse`
- **Auth:** OAuth 2.0 with Microsoft Entra ID

---

## 🔐 Environment Variables

Create a `.env` file based on `.env.example`:

```env
# Server
PORT=3000

# NewsAPI — https://newsapi.org
NEWS_API_KEY=your_newsapi_key_here

# Alpha Vantage — https://www.alphavantage.co
ALPHA_VANTAGE_KEY=your_alphavantage_key_here

# Microsoft Entra ID (Azure AD)
AZURE_TENANT_ID=your_tenant_id
AZURE_CLIENT_ID=your_client_id
AZURE_CLIENT_SECRET=your_client_secret

# SharePoint
SHAREPOINT_SITE_ID=your_sharepoint_site_id
ALERTS_LIST_ID=your_alerts_list_id
```

---

## 🃏 Adaptive Cards UI

GUARDIAN PULSE delivers all results as **Adaptive Cards v1.5** rendered natively in Microsoft Teams and M365 Copilot Chat. Every tool response includes an Adaptive Card with:

- **Risk Level badge** — Color-coded (🟢 GREEN / 🟡 YELLOW / 🟠 ORANGE / 🔴 RED)
- **Guardian Risk Index score** — Composite weighted score (0–10)
- **Key Findings section** — Top risk signals with source titles
- **Fact grid** — Breakdown by External / Internal / Vendor risk
- **Action buttons:** Create Alert · Escalate to Leadership · View in SharePoint · Refresh

---

## 📡 Data Sources

### NewsAPI
- Real-time news from 150,000+ sources worldwide
- Risk keyword scan: bankruptcy, fraud, lawsuit, recall, breach, shortage, delay, fine, investigation, hack, layoff, crisis
- Configurable lookback: up to 30 days

### Alpha Vantage
- Global stock price data (real-time + historical)
- Company financial fundamentals and market sentiment signals

### Microsoft Graph API
- **Mailbox analysis:** Subject line urgency detection, volume trends
- **Calendar analysis:** Meeting load, after-hours patterns
- **SharePoint READ/WRITE:** Persist alerts, query historical data
- **Teams notifications:** Escalation messages to leadership

---

## 🔒 OAuth Security

Authentication is handled via **MSAL** (Microsoft Authentication Library) using the **Client Credentials Flow** (server-to-server, no user interaction required):

```
MCP Server → Azure Entra ID → Access Token → Microsoft Graph API
```

**Application permissions required:**
- `Mail.Read` — Mailbox urgency analysis
- `Sites.ReadWrite.All` — SharePoint alert persistence
- `User.Read.All` — User metadata

Token caching is implemented with a 5-minute refresh buffer to minimize authentication overhead.

---

## 🏆 Hackathon Scoring

**Agents League 2026 — Total Score: 33 / 33 pts** 🥇

| Criteria | Points | Status |
|----------|--------|--------|
| M365 Copilot Chat Agent | Required | ✅ Implemented |
| Connected Agents Architecture (4 agents) | 15 pts | ✅ Implemented |
| External MCP Server — Read & Write | 8 pts | ✅ Implemented |
| OAuth Security for MCP (Entra ID) | 5 pts | ✅ Implemented |
| Adaptive Cards for UI/UX | 5 pts | ✅ Implemented |
| **TOTAL** | **33 pts** | ✅ **PERFECT SCORE** |

---

## 📄 License

MIT License — © 2026 Juan Pablo Enriquez Ortiz

<div align="center">

**Built with ❤️ for the Microsoft Agents League Hackathon 2026**

Node.js · TypeScript · Microsoft Copilot Studio · @modelcontextprotocol/sdk · Azure Entra ID · MSAL · Express.js · Zod · SharePoint · Microsoft Graph API

</div>
