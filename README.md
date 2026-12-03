<div align="center">

# OpenARP

### 🧠 Agentic Resource Planning: The Governed Decision Cockpit & AI Execution Gateway above Legacy ERPs

<p align="center">
  <b>Don't replace your audited ERP. Overlay an AI-native Dual-Graph Decision Brain, 5-Tier Permission Guardrail, and Enterprise MCP Gateway in 4–8 weeks.</b>
</p>

[![Website](https://img.shields.io/badge/Website-openarp.io-4F46E5?logo=google-chrome&logoColor=white)](https://openarp.io)
[![License: Apache 2.0 with Commons Clause](https://img.shields.io/badge/License-Apache%202.0%20w%2F%20Commons%20Clause-blue.svg)](LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/harnesscode/openarp?style=social)](https://github.com/harnesscode/openarp)
[![Node.js Version](https://img.shields.io/badge/Node.js-%3E%3D20.0.0-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![pnpm Version](https://img.shields.io/badge/pnpm-%3E%3D9.0.0-F69220?logo=pnpm&logoColor=white)](https://pnpm.io)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

[**Website**](https://openarp.io) • [**Why OpenARP**](#-why-openarp) • [**Core Capabilities**](#-core-capabilities) • [**Quick Start**](#-quick-start) • [**Docs**](./docs)

<br/>

<img src="./assets/openarp_hero_banner.jpg" alt="OpenARP Autonomous Enterprise Command Center" width="100%" style="border-radius: 8px; box-shadow: 0 8px 30px rgba(0,0,0,0.3);" />

</div>

---

## 💡 Why OpenARP?

For decades, enterprises have relied on **ERP systems** (SAP, Oracle, NetSuite, Kingdee, Yonyou) as their **System of Record**. Replacing an audited ERP takes 6–18 months and carries unacceptable operational risk. Meanwhile, modern **desktop & workplace AI agents** (WorkBuddy, Claude Cowork, Microsoft Copilot) excel at documents and chat, but lack relational ACID ledgers, row/column ABAC masking, and transactional rollback—no CIO will let a generic AI write directly to core business databases.

**OpenARP bridges this exact gap as a non-invasive Decision & Governance Overlay:**

| Dimension | Legacy ERP *(System of Record)* | Generic Desktop Agents *(WorkBuddy / Cowork)* | **OpenARP *(Governed Decision Brain & MCP Gateway)*** |
| :--- | :--- | :--- | :--- |
| **Core Role** | Post-incident accounting & audit archive | Personal/team chat, docs & email assistant | **Proactive Decision Cockpit + AI Execution Guardrail** |
| **Information Scope** | Siloed internal transactions | Local files, emails, IM & web | **Dual-Graph Perception**: Internal ERP/BOM + Real-time external market signals |
| **Primary Output** | Lagging static reports & forms | Unstructured summaries & single-turn answers | **3-Option Quantified P&L Action Cards + Controlled Execution** |
| **AI Security & Control** | No semantic guardrail for external AI | File/chat-level access; no row/column masking | **5-Tier Permission Pipeline + ABAC Masking + RFC 8785 Provenance** |
| **Deployment Model** | 6–18 month core system replacement | Unconnected to audited relational ledgers | **4–8 week non-invasive overlay** (Read-Only Mirror → Outbox Write-Back) |

---

## 🎯 Three High-ROI Beachhead Scenarios

1. **Cross-Border Trade & Bulk Supply Chain — *Dynamic Margin Guard & FX/Freight Hedging***
   Monitors ERP orders against live FX rates, ocean freight indices, and commodity prices; pushes 3-option stop-loss P&L cards before margin erosion hits the bottom line.
2. **Discrete Manufacturing & Distribution — *Multi-Level BOM Shortage & Inventory Hedging***
   Penetrates multi-level BOMs, open POs, and supplier lead-time drift to quantify line-stoppage loss vs. air-freight expedite vs. engineering substitutes.
3. **Legacy ERP Compliance & Governed MCP — *7×24 Audit & Safe Desktop AI Access***
   Connects WorkBuddy / Claude Cowork to legacy ERPs via a governed MCP gateway with automatic ABAC cost-floor masking, high-risk write interception, and immutable SHA-256 audit trails.

---

## ✨ Core Capabilities

### 1. 🌐 Dual-Graph Perception: Connecting Internal Operations with the World

OpenARP dynamically reconciles two interconnected knowledge graphs in real time:
- **Internal Enterprise Graph:** Live inventory levels, multi-level BOMs, open purchase orders, order margins, and credit limits mapped via MDL semantics.
- **External World Dynamic Graph:** Commodity spot prices, FX rates, shipping routes & port congestion, supplier lead-time drift, and macroeconomic signals.

---

### 2. 🎯 Action-First Decision Cockpit & 1-Click Approval Loop

ERP systems generate charts for meetings; **OpenARP generates quantified actions for execution**:
- **7×24 Proactive Monitoring (`ProactiveAgentManager`):** Continuously scans the dual graph for margin erosion, stockout risks, and compliance anomalies.
- **Multi-Path P&L Simulation (`DecisionSimulationEngine`):** Evaluates counter-strategies side-by-side (*Do Nothing* vs. *Alternative Sourcing* vs. *Forward Hedging*) with projected P&L, confidence, and time-to-impact.
- **Human-in-the-Loop Approval:** Delivers complete action payloads in the Web Decision Cockpit and IM interactive cards (Feishu / WeCom / DingTalk) with **RFC 8785 SHA-256 `ProvenanceLedger`** receipts.

---

### 3. 🧩 Blueprint Compiler Studio & Generative A2UI Engine

Enterprise policies evolve faster than release cycles. OpenARP's **Intent-to-Constraint Studio** turns domain rules into governed runtime models:
- **Visual ER & MDL Topology:** Inspect database collections, foreign keys, and governing rules in a unified 3-pane IDE.
- **Intent-to-Constraint Compilation:** Describe business invariants in natural language to generate Git-style schema/rule diffs validated by `ConstraintSolver` and `SemanticDriftGuard`.
- **A2UI Live Preview:** Preview runtime forms, risk-tiered actions, and approval cards before hot-publishing with zero downtime.

---

### 4. 🛡️ 5-Tier AI Permission Pipeline, Semantic SQL & Enterprise MCP Gateway

- **5-Tier Defense-in-Depth (`EnterprisePermissionPipeline`):** Enforces immutable protected asset boundaries, tenant deny rules, decoupled risk classification (`DecoupledRiskClassifier`), **ABAC row-level filtering & column-level dynamic masking** (e.g., masking cost floors for sales roles), and mandatory human escrow for high-risk writes.
- **Semantic SQL Engine (`SemanticAskPipeline`):** Uses MDL shortest-path JOIN resolution (`MdlGraphResolver`), read-only `SELECT` guards, and parameterized validation to eliminate multi-table LLM hallucinations.
- **Bidirectional MCP Gateway *(Rolling out 2027 Q2)*:** Exposes governed business queries to **WorkBuddy, Claude Cowork, and Cursor** with employee identity passthrough and ABAC masking, while suspending sensitive write intents for executive sign-off.

---

## 🛠 Tech Stack

- **Monorepo Architecture:** Turborepo + pnpm workspaces
- **Frontend Stack:** React 18 + Vite + Ant Design 5 + ReactFlow + Schema Engine
- **Backend Core:** Node.js (>=20) + Koa + Dynamic Resourcer (REST/GraphQL routing)
- **Database & Vectors:** PostgreSQL 16 (`pgvector`) + Sequelize ORM + Redis 7
- **AI & Agent Runtime:** Multi-provider LLM Layer (OpenAI, Anthropic, DeepSeek, Qwen, local vLLM/Ollama), Semantic SQL, and MCP
- **Security & Governance:** JWT + 5-Tier Permission Pipeline + ABAC Row/Column Masking + RFC 8785 Provenance
- **DevOps & Containers:** Docker & Docker Compose

---

## 🚀 Quick Start

### 1. Prerequisites
- **Node.js** >= 20.0.0
- **pnpm** >= 9.0.0
- **Docker & Docker Compose**

### 2. Clone & Install
```bash
git clone https://github.com/harnesscode/openarp.git
cd openarp
pnpm install
```

### 3. Environment Configuration
Create a `.env` file from the provided example:
```bash
cp .env.example .env
```
Provide your database connection details and LLM API keys:
```env
OPENAI_API_KEY=your_openai_api_key_here
# or ANTHROPIC_API_KEY=your_anthropic_api_key_here
```

### 4. Start Infrastructure & Development Server
```bash
# Start PostgreSQL & Redis services
pnpm docker:up

# Launch server (:3000) and web app (:5173) in dev mode
pnpm dev
```

Open **`http://localhost:5173`** in your browser.

---

## 📦 Monorepo Structure

```text
openarp/
├── apps/
│   ├── server/               # OpenARP Core Server (Koa + Plugin Engine)
│   └── web/                  # Web Client (Decision Cockpit, Dual-Graph Mesh & Studio IDE)
├── packages/
│   ├── core/
│   │   ├── ai/               # PermissionPipeline, SemanticSQL, Simulation, Blueprint Compiler
│   │   ├── database/         # Dynamic Collection Manager & ORM adapter
│   │   ├── resourcer/        # Dynamic resource endpoint router
│   │   ├── schema-engine/    # Runtime JSON Schema / A2UI renderer
│   │   └── server/           # OpenARP application container & lifecycle
│   └── plugins/              # Modular plugins (AI, ACL, Workflows, Audit, etc.)
├── ee/
│   └── packages/             # Enterprise Edition modules (Connectors, Governance, Security, Marketplace)
├── assets/                   # Architecture & UI showcase imagery
├── docs/                     # Product specifications & 2027–2029 strategic roadmap
└── docker-compose.yml        # Infrastructure container orchestration
```

---

## 🐳 Production Deployment

Run the complete production stack with Docker:

```bash
# Build and run containers
pnpm docker:up

# Or build the application container directly:
docker build -t openarp .
```

---

## 📄 License

This project is licensed under the **Apache License 2.0 with Commons Clause Condition v1.0**.

Under the Commons Clause condition, you are free to download, run, modify, and distribute the code for personal or internal use, but you **may not sell the software or use it to provide commercial hosting, cloud, or Software-as-a-Service (SaaS) platforms** to third parties.

See the [LICENSE](LICENSE) file for complete terms and details.
