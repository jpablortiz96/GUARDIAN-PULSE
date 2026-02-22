<div align="center">

# 🛡️ GUARDIAN PULSE

### Enterprise AI Risk Intelligence System

[![Node.js](https://img.shields.io/badge/Node.js-22.x-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Microsoft Copilot Studio](https://img.shields.io/badge/Copilot_Studio-M365-0078D4?style=for-the-badge&logo=microsoft&logoColor=white)](https://copilotstudio.microsoft.com/)
[![MCP Protocol](https://img.shields.io/badge/MCP-modelcontextprotocol-FF6B35?style=for-the-badge)](https://modelcontextprotocol.io/)
[![Azure Entra ID](https://img.shields.io/badge/Azure_Entra_ID-OAuth2.0-0078D4?style=for-the-badge&logo=microsoft-azure&logoColor=white)](https://azure.microsoft.com/)
[![Score](https://img.shields.io/badge/Agents_League_2026-33%2F33_pts-FFD700?style=for-the-badge)](https://github.com)

> **Real-time enterprise risk intelligence powered by a multi-agent AI architecture, MCP protocol, and the full Microsoft 365 ecosystem.**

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
┌──────────────────────────────────────────────────────────────┐
│        Enterprise User │ Microsoft Teams / M365 Copilot Chat │
│   "Deep scan Boeing supply chain vendors: Spirit, GE..."     │
└───────────────────────────┬──────────────────────────────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────────┐
│             🎯 GUARDIAN PULSE ORCHESTRATOR                    │
│          Microsoft Copilot Studio · Generative AI            │
│               Multi-Agent Coordinator                         │
│          Deployment: M365 Copilot Chat + Teams               │
└────────┬──────────────────┬──────────────────┬──────────────┘
         │                  │                  │
         ▼                  ▼                  ▼
┌─────────────┐   ┌─────────────────┐   ┌──────────────────┐
│ 📡 External │   │  💓 Internal    │   │  ⚡ Response     │
│  Sentinel   │   │     Pulse       │   │   Commander      │
│  Sub-Agent  │   │   Sub-Agent     │   │   Sub-Agent      │
│             │   │                 │   │                  │
│ -  NewsAPI   │   │ -  Engagement    │   │ -  Alert gen.     │
│ -  Risk sigs │   │ -  Urgency detect│   │ -  Action plans   │
│ -  Fin. news │   │ -  After-hours   │   │ -  SP + Teams     │
└──────┬──────┘   └───────┬─────────┘   └────────┬─────────┘
       │                  │                       │
       └────────┬─────────┘                       │
                ▼                                 │
┌──────────────────────────────────────────────────────────────┐
│                      🔧 MCP SERVER                            │
│         Node.js + TypeScript + @modelcontextprotocol/sdk     │
│        SSE Transport · StreamableHTTP · Express · Zod        │
│                                                              │
│  [get_news_risks] [get_vendor_financial_health]              │
│  [get_internal_pulse] [calculate_risk_score]                 │
│  [write_risk_alert]                                          │
│                                                              │
│        OAuth 2.0 · Microsoft Entra ID · MSAL                │
│            Client Credentials Flow · Token Cache             │
└──────┬─────────────────┬──────────────────────┬─────────────┘
       │                 │                      │
       ▼                 ▼                      ▼
┌───────────┐   ┌────────────────┐   ┌──────────────────────┐
│  NewsAPI  │   │ Alpha Vantage  │   │  Microsoft Graph API │
│           │   │                │   │                      │
│ -  Realtime│   │ -  Stock prices │   │ -  M365 mailbox       │
│ -  Keywords│   │ -  Financials   │   │ -  Calendar data      │
│ -  30d back│   │ -  Market sigs  │   │ -  SharePoint R/W     │
└───────────┘   └────────────────┘   └──────────────────────┘
                         │
                         ▼
┌──────────────────────────────────────────────────────────────┐
│              📋 SharePoint RiskAlerts List                    │
│   Fields: Title · RiskScore · RiskLevel · Summary ·          │
│           Department · Status · AlertDate                     │
│   Searchable · Real-Time · Org-wide accessible               │
└──────────────────────────────────────────────────────────────┘
```

---

## 🤖 Agent Network

GUARDIAN PULSE implements a **5-agent connected architecture** orchestrated by the main Copilot Studio agent.

### 1. 🎯 GUARDIAN PULSE Orchestrator
The central coordinator. Receives natural language instructions from users via Teams/M365 Chat, decomposes them into sub-tasks, delegates to specialized sub-agents, and synthesizes a final risk report. Powered by generative AI in Microsoft Copilot Studio.

### 2. 📡 External Sentinel
Monitors external risk signals: financial news, crisis reports, regulatory actions, supply chain disruptions, and market signals for any company or industry. Consumes the `get_news_risks` and `get_vendor_financial_health` MCP tools.

### 3. 💓 Internal Pulse Analyzer
Analyzes team health from Microsoft 365 signals: message urgency patterns, after-hours communication percentage, and engagement trends. Consumes the `get_internal_pulse` MCP tool via the Graph API.

### 4. ⚡ Response Commander
Generates structured action plans, writes risk alerts to SharePoint, and notifies stakeholders via Teams. Consumes the `write_risk_alert` MCP tool.

### 5. 🧮 Risk Score Synthesizer
Calculates the composite **Guardian Risk Index (GRI)** — a weighted score combining external (40%), internal (30%), and vendor (30%) dimensions. Consumes the `calculate_risk_score` MCP tool.

---

## 🔧 MCP Tools

The MCP server exposes **5 tools** via the Model Context Protocol (StreamableHTTP transport):

### `get_news_risks`
Searches for external risk signals and negative news about a company or industry.

| Parameter | Type | Description |
|-----------|------|-------------|
| `query` | `string` | Company name or topic to search |
| `industry` | `string` | Industry sector |
| `days` | `number` | Days back to search (1–30) |

**Returns:** `articles[]`, `riskLevel` (LOW/MEDIUM/HIGH/CRITICAL), `riskScore` (1–10), `topRisks[]`, Adaptive Card

---

### `get_vendor_financial_health`
Analyzes a vendor's financial health using stock data and recent news.

| Parameter | Type | Description |
|-----------|------|-------------|
| `company_name` | `string` | Name of the vendor or company |
| `ticker` | `string?` | Optional stock ticker symbol |

**Returns:** `priceChangePercent`, `financialRiskScore`, `assessment` (HIGH RISK / MODERATE / HEALTHY)

---

### `get_internal_pulse`
Analyzes internal team health and engagement signals from Microsoft 365 data.

| Parameter | Type | Description |
|-----------|------|-------------|
| `department` | `string` | Department or team name |
| `days` | `number` | Days back to analyze (1–14) |

**Returns:** `urgentSignals`, `afterHoursPercentage`, `engagementScore`, `status` (HEALTHY / MONITOR / WARNING / CRITICAL)

---

### `calculate_risk_score`
Calculates the composite **Guardian Risk Index** combining external, internal, and vendor signals.

| Parameter | Type | Description |
|-----------|------|-------------|
| `company` | `string` | Company name to analyze |
| `department` | `string` | Internal department to analyze |
| `vendors` | `string[]` | List of vendor names (max 5) |

**Returns:** `guardianRiskIndex`, `riskLevel` (GREEN/YELLOW/ORANGE/RED), `breakdown { external, internal, vendor }`, Adaptive Card

---

### `write_risk_alert`
Writes a risk alert to SharePoint and notifies stakeholders via Teams.

| Parameter | Type | Description |
|-----------|------|-------------|
| `title` | `string` | Alert title |
| `risk_score` | `number` | Risk score (0–10) |
| `risk_level` | `string` | GREEN / YELLOW / ORANGE / RED |
| `summary` | `string` | Summary of the risk situation |
| `department` | `string` | Affected department |

**Returns:** `alertId` (format: `GP-{timestamp}`), `success` status, Adaptive Card

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **AI Orchestration** | Microsoft Copilot Studio (Generative AI + Multi-agent) |
| **Agent Protocol** | Model Context Protocol (MCP) — StreamableHTTP |
| **Runtime** | Node.js 22.x + TypeScript 5.x |
| **Web Framework** | Express.js |
| **Schema Validation** | Zod |
| **HTTP Client** | Axios |
| **Authentication** | Microsoft Entra ID · MSAL · Client Credentials Flow |
| **External News** | NewsAPI |
| **Financial Data** | Alpha Vantage |
| **M365 Integration** | Microsoft Graph API v1.0 |
| **Storage** | SharePoint Online Lists |
| **Notifications** | Microsoft Teams (via Graph API) |
| **UI Components** | Adaptive Cards v1.5 |
| **Deployment** | M365 Copilot Chat + Microsoft Teams |

---

## 📁 Project Structure

```
GUARDIAN-PULSE/
│
├── adaptive-cards/
│   ├── emergency-alert.json      # Critical risk alert card
│   ├── risk-dashboard.json       # Full risk dashboard card
│   └── vendor-alert.json         # Vendor risk card
│
├── demo-data/
│   ├── crisis-email.html         # Sample crisis email template
│   └── demo-scenario.json        # Pre-built demo scenarios
│
├── mcp-server/
│   ├── src/
│   │   ├── auth/
│   │   │   └── entraAuth.ts      # MSAL OAuth2 client credentials
│   │   ├── types/                # TypeScript type definitions
│   │   ├── index.ts              # Entry point
│   │   └── server.ts             # Express + MCP + all 5 tools
│   ├── dist/                     # Compiled JS (auto-generated)
│   ├── package.json
│   └── tsconfig.json
│
├── .env.example
├── .gitignore
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- Microsoft 365 tenant with Copilot Studio access
- Azure App Registration (Entra ID / MSAL)
- [NewsAPI](https://newsapi.org) API key
- [Alpha Vantage](https://www.alphavantage.co) API key

### 1. Clone the repository

```bash
git clone https://github.com/TU-USUARIO/guardian-pulse.git
cd guardian-pulse/mcp-server
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

```bash
cp .env.example .env
# Fill in your credentials
```

### 4. Build and run

```bash
# Development (hot reload)
npm run dev

# Production
npm run build && npm start
```

### 5. Verify the server

```bash
curl http://localhost:3000/health
# {"status":"ok","version":"1.0.0","tools":5,"server":"GUARDIAN PULSE"}
```

### 6. Connect to Copilot Studio

Add the MCP connector in Copilot Studio:
- **Endpoint:** `https://YOUR-SERVER/sse`
- **Auth:** OAuth 2.0 with Microsoft Entra ID

---

## 🔐 Environment Variables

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

Every tool response in GUARDIAN PULSE renders as a native **Adaptive Card v1.5** inside Microsoft Teams and M365 Copilot Chat. Each card includes:

- 🟢🟡🟠🔴 **Risk Level badge** — Color-coded (GREEN / YELLOW / ORANGE / RED)
- **Guardian Risk Index** — Composite weighted score displayed prominently (0–10)
- **Key Findings** — Top 3 risk signals with titles
- **Fact grid** — Breakdown by External / Internal / Vendor risk
- **Action buttons:**
  - ✅ Create Alert in SharePoint
  - 🚨 Escalate to Leadership
  - 🔗 View Alerts in SharePoint
  - 🔄 Refresh Analysis

---

## 📡 Data Sources

### NewsAPI
Real-time news from 150,000+ global sources. Risk keyword scanning includes: `bankruptcy`, `fraud`, `lawsuit`, `recall`, `breach`, `shortage`, `delay`, `fine`, `investigation`, `hack`. Configurable lookback window up to 30 days.

### Alpha Vantage
Global stock price data (real-time + historical), company financial fundamentals, and market sentiment signals across all major exchanges.

### Microsoft Graph API
- **Mailbox analysis** — Subject line urgency detection, volume trends
- **Calendar analysis** — Meeting load, after-hours patterns
- **SharePoint READ/WRITE** — Persist alerts, query historical data
- **Teams notifications** — Escalation messages to leadership

---

## 🔒 OAuth Security

Authentication is handled via **MSAL (Microsoft Authentication Library)** using the **Client Credentials Flow** (server-to-server, no user interaction required).

```
MCP Server → Azure Entra ID → Access Token → Microsoft Graph API
```

**Required Microsoft Graph scopes:**

```
https://graph.microsoft.com/Mail.Read
https://graph.microsoft.com/Sites.ReadWrite.All
https://graph.microsoft.com/User.Read.All
```

Token caching is implemented to minimize authentication overhead on repeated tool calls within the same session.

## 📄 License

MIT License © 2026 [Eduky](https://github.com/TU-USUARIO)

---

<div align="center">

**Built with ❤️ for the Microsoft Agents League Hackathon 2026**

`Node.js` · `TypeScript` · `Microsoft Copilot Studio` · `@modelcontextprotocol/sdk` · `Azure Entra ID` · `MSAL` · `Express.js` · `Zod` · `SharePoint` · `Microsoft Graph API`

</div>
