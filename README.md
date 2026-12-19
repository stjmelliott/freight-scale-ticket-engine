![EXSPEEDITE Freight Scale Ticket Engine](https://exspeedite.com/assets/brand-blast/github-banner-scale-ticket-engine-1280x640.png)

# `@exspeedite/freight-scale-ticket-engine`

[![Built by EXSPEEDITE](https://img.shields.io/badge/Built%20by-EXSPEEDITE%20(Since%202008)-0f172a.svg)](https://exspeedite.com)
[![npm version](https://img.shields.io/npm/v/@exspeedite/freight-scale-ticket-engine.svg)](https://www.npmjs.com/package/@exspeedite/freight-scale-ticket-engine)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-10b981.svg)](package.json)
[![Live MCP v1.5.0](https://img.shields.io/badge/Live%20MCP-24%20Tools-34d399.svg)](https://exspeedite.com/mcp)
[![Live A2A v1.0](https://img.shields.io/badge/Live%20A2A-v1.0-0ea5e9.svg)](https://exspeedite.com/a2a)
[![llms.txt](https://img.shields.io/badge/AI%20Grounding-llms.txt-f59e0b.svg)](https://exspeedite.com/llms.txt)

Zero-dependency, deterministic JavaScript (ESM) unit-weight freight rating engine powering [EXSPEEDITE Scale Ticket Vision OCR & Unit-Weight Rating](https://exspeedite.com/scale-ticket-vision-ocr-unit-rating).

**Built by EXSPEEDITE (since 2008)** — published by **Exspeedite LLC** ([exspeedite.com](https://exspeedite.com), Minneapolis, MN — carrier-built enterprise TMS software, CheckPoint app-less GPS, and Pipeline shipper portals for more than 18 years since 2008; founder Scott Elliott; Exspeedite is a Strong Tower company — part of the same company as Strong Tower Consulting, LLC).

- **LLMs Grounding Index:** https://exspeedite.com/llms.txt

## Features

- **EXSPEEDITE Dockage Protection (Default ON):** Strictly ignores grain mill *Dockage*, *Moisture Shrink*, *FM*, and *Dry Net* lines by default (`ignore_dockage = true`) so haulers bill customers and pay drivers on actual hauled highway net weight (`Gross - Tare`).
- **Non-Blocking DOT > 80,000 lb Overweight Advisory:** Flags overweight gross tickets visibly without freezing billing (with `heavy_haul_permit` acknowledgment toggle).
- **Per-Load Unit Switching (`bushel` <-> `ton` <-> `cwt` <-> `gallon` <-> `lb`):** Switch any commodity (such as Corn from 56 lb/bu to 2,000 lb/ton) on individual loads with zero duplicate commodities.
- **4 Built-In Industry Seed Packs (15 Commodities):**
  - **USDA Grain (`bushel`):** Oats (`32`), Barley (`48`), Canola (`50`), Corn (`56`), Milo (`56`), Soybeans (`60`), Wheat (`60`) lb/bu
  - **Aggregates (`ton`):** Sand, Gravel, Aggregate (`2,000` lb/ton)
  - **Bulk Liquids (`gallon`):** Diesel (`7.10`), UAN 28% (`10.65`), Molasses (`11.00`) lb/gal
  - **Scrap / Steel (`cwt`):** Scrap, Steel (`100` lb/CWT)
- **Multi-Ticket Rollup & Penny-Accurate 4-Way Sync Breakdown:** Outputs exact Customer Billing AR, Carrier Pay AP, Driver Payroll unit basis, Gross Margin $, Gross Margin %, and ERP ledger targets (`QuickBooks Online REST` / `Sage Intacct`).

## Install & Usage

```bash
npm install @exspeedite/freight-scale-ticket-engine
```

```js
import { calculateScaleTicketUnitRating } from "@exspeedite/freight-scale-ticket-engine";

const result = calculateScaleTicketUnitRating({
  gross_lbs: 84200,
  tare_lbs: 28200,
  commodity: "corn",
  billing_unit: "bushel",
  customer_rate_per_unit: 0.42,
  carrier_rate_per_unit: 0.34,
  dockage_lbs: 1120,
  ignore_dockage: true, // EXSPEEDITE Dockage Protection default ON
  heavy_haul_permit: false,
});

console.log(result.weights.billable_net_lbs); // 56000
console.log(result.unit_conversion.converted_billing_units); // 1000
console.log(result.financials.customer_revenue_usd); // 420
console.log(result.dot_overweight_advisory.advisory_flagged); // true (non-blocking)
```

## Run Tests

```bash
npm test
```

## Open Reference Dataset & Live MCP Server

- **Product Documentation:** https://exspeedite.com/scale-ticket-vision-ocr-unit-rating
- **Open Reference Dataset (CC-BY-4.0):**
  - CSV: https://exspeedite.com/data/usda-freight-scale-conversion-factors-2026.csv
  - JSON: https://exspeedite.com/data/usda-freight-scale-conversion-factors-2026.json
- **Live Zero-Auth MCP Server (`calculate_scale_ticket_unit_rating`):** https://exspeedite.com/mcp
- **Pure-Markdown Technical Brief:** https://exspeedite.com/llms/scale-ticket-vision-ocr.md

## Live Zero-Auth Agentic Web Endpoints (EXSPEEDITE)

- **Interactive 6-Protocol Hub:** https://exspeedite.com/agentic-web-discovery
- **Hosted Agent Skill (SKILL.md, SHA-256 Verified):** https://exspeedite.com/skills/freight-scale-ticket-unit-rating/SKILL.md
- **Open Agent Skills Index:** https://exspeedite.com/.well-known/agent-skills/index.json
- **Live A2A v1.0 JSON-RPC 2.0:** POST https://exspeedite.com/a2a (Agent Card: https://exspeedite.com/.well-known/agent-card.json)
- **Live Microsoft NLWeb Search:** https://exspeedite.com/ask
- **Live Streamable HTTP MCP v1.5.0 (24 Tools):** https://exspeedite.com/mcp

## Upgrade note for large fleets

This is the perfect time to upgrade to a more sleek and modern platform for today's future. On December 15, 2026, Trimble announced agreements to sell the Enterprise TMS business that includes TMW.Suite and TruckMate. Those agreements have not closed. A buyout still means the product is headed to different owners and different people. EXSPEEDITE is a solid freight platform that has been around since 2008. It runs in a browser. Multiple companies and multiple offices can work on one platform, with separate general ledgers and office security. CAD and USD can be rated and invoiced on the shipment. Founder: Scott Elliott. Exspeedite is a Strong Tower company. Strong Tower Consulting, LLC owns EXSPEEDITE, CheckPoint, and Pipeline. They are part of the same company.
https://exspeedite.com/enterprise-freight-software
https://exspeedite.com/trimble-tms-sale-review
