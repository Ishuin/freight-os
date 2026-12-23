# Proof of Concept (POC) v1: Logistics Platform

**Status:** Draft 1 (Pre-Validation — *No Live Code / No Cloud Spend Yet*)  
**Owners:** Ishu (Architecture & POC Lead), Suraj (Product Strategy), Rupesh (Domain & GTM)  
**References:** [research_and_discussion.md](research_and_discussion.md) | [SOP_Template.md](SOP_Template.md)

---

## 1. POC v1 Objectives & Guardrails

1. **Purpose:** Translate the agreed business model and operational workflows into a concrete **system blueprint, flow diagrams, and screen wireframes** for review by the founding team, senior industry veterans (15–40 yrs experience), and prospective investors/mentors.
2. **Scope Guardrail:** Per team agreement, **no production code, live prototype, or paid cloud infrastructure** will be started until Draft 2 of this POC is validated.
3. **Design Philosophy:** Solve the core trust, cash-flow, and return-load pain points with minimal baseline features first; avoid per-trip commissions that drive MAU churn.

---

## 2. User Personas & Roles

| Persona | Side | Primary Goal on Platform | Verification (KYC) Required |
| :--- | :--- | :--- | :--- |
| **Shipper / Enterprise** (e.g., FMCG, Cement, Manufacturing) | Demand | Book verified trucks reliably, run lane RFQs, automate LR/e-way/invoicing | PAN, TIN, GST, Company Docs |
| **Fleet Owner** (Small: 1–5 trucks; Large: 5+ trucks) | Supply | Find outbound + return loads, check trip profitability, get 80% advance fast | PAN, Owner ID, Vehicle RC, Insurance/Permit |
| **Aggregator / Mediator** (Non-asset broker/financier) | Supply / Bridge | Aggregate small fleets, fund 80% advances on 30–45 day enterprise contracts for 5–10% margin | PAN, TIN/GST, Financial/Firm Docs |
| **Driver** | Supply (Execution) | Receive trip details, upload physical/digital POD at unloading | Driving License, Phone Verification |
| **Platform Admin** | Internal | Verify KYC documents, monitor fraud flags, resolve disputes | Internal RBAC |

---

## 3. High-Level System Architecture

The product consists of **two integrated modules** sharing a common verification, matching, document, and ledger backbone:

```mermaid
flowchart TB
    subgraph Clients["Client Applications"]
        D["Demand Web/App (Shippers)"]
        S["Supply App (Fleet Owners / Drivers / Aggregators)"]
        T["Enterprise TMS Portal (Licensed)"]
    end

    subgraph Core["Shared Platform Core"]
        KYC["KYC & Fraud Verification Engine\n(PAN, TIN, RC, DL)"]
        Match["Matching & Bidding Engine\n(Spot Loads + Lane RFQs)"]
        Calc["Fleet Utility & AI Assistant\n(Fuel/Terrain Cost, NL Search)"]
        Docs["Trip Document Vault\n(LR, E-Way Bill, POD Front/Back)"]
        Ledger["Payment & Settlement Ledger\n(80% Advance, 7-Day POD, P&L)"]
    end

    D --> KYC & Match & Docs & Ledger
    S --> KYC & Match & Calc & Docs & Ledger
    T --> Match & Docs & Ledger
```

### Module Breakdown
- **Module A — Freight Marketplace & Fleet Utility App:**
  - *Monetization:* Free at launch to build verified user base → Flat monthly subscription (₹50–₹100/month) for unlimited search.
  - *Core Value:* Verified load/truck discovery, bidding, route/fuel profitability calculator, and trip P&L.
- **Module B — Enterprise TMS (Transport Management System):**
  - *Monetization:* Tiered annual/monthly license + maintenance (scaled by company turnover/seats/features).
  - *Core Value:* Lane-based RFQ tendering, automated vehicle allotment, e-way bill generation, automated invoicing, and ledger reconciliation.

---

## 4. End-to-End Operational Flows

### 4.1 Spot Trip Execution & Settlement Flow

```mermaid
sequenceDiagram
    participant Shipper as Demand (Shipper)
    participant Platform as Platform Core
    participant Fleet as Supply (Fleet Owner)
    participant Driver as Driver

    Note over Shipper,Fleet: Both sides pre-verified via KYC
    Shipper->>Platform: Post Load (From, To, Vehicle Type, MT)
    Platform->>Fleet: Display Load + Indicative Freight
    Fleet->>Platform: Accept Rate OR Submit Counter-Bid
    Platform->>Shipper: Pop-up Bid Notification
    Shipper->>Platform: Approve Rate / Bid
    Fleet->>Platform: Upload Vehicle RC & Driver Details
    Platform->>Shipper: Share Verified Driver & Vehicle Details
    Driver->>Shipper: Arrive at Loading Point
    Shipper->>Platform: Upload LR & E-Way Bill (Digital + Physical)
    Shipper->>Fleet: Disburse 80% Advance (within 2-3 hrs, max 24 hrs)
    Driver->>Driver: Transit & Unload at Destination
    Driver->>Platform: Upload POD (Front & Back with any Shortages/Damages)
    Shipper->>Platform: Verify POD & Deductions
    Shipper->>Fleet: Settle Remaining 20% Balance (within 7 days)
    Platform->>Fleet: Update Monthly Ledger & P&L
```

### 4.2 Enterprise Credit-Cycle Bypass (30–45 Day Terms)

```mermaid
flowchart LR
    E["Enterprise Shipper\n(30-45 Day Billing Cycle)"] -->|"1. Awards Contract"| A["Verified Aggregator / Financier\n(Sublets Contract)"]
    A -->|"2. Sources Small Fleet\n& Pays 80% Advance"| F["Small Fleet Owner\n(Needs Immediate Cash Flow)"]
    E -->|"3. Pays Full Invoice\nat Day 30-45"| A
    A -->|"4. Retains 5-10% Margin"| A
    A -->|"5. Pays 1-2% Platform Fee\n(of Profit)"| P["Platform"]
```

### 4.3 Return Load & Non-Hub Pricing Logic
- **Standard Hub Route (e.g., Mumbai → Ayodhya → Chennai):** After unloading at B, the Fleet App automatically surfaces active demand originating from B (or nearby hubs) to eliminate empty backhaul.
- **Low-Return-Load Zone (e.g., North-East / Warehouse-only hubs):** Since shippers only pay for A → B, the Fleet Utility Calculator factors in an estimated **100–150 km dry-run cost** to the nearest active hub so the transporter prices the initial A → B bid profitably (e.g., ₹1,10,000–₹1,20,000 instead of ₹1,00,000).

---

## 5. Wireframes & Screen Specifications (Baseline MVP)

### 5.1 Demand Side (Shipper)

#### Screen D1: Post Load & Search Verified Fleets
```text
+----------------------------------------------------------+
|  [Logo]  POST A LOAD / FIND FLEET          [Verified ✓]  |
+----------------------------------------------------------+
|  From Location : [ Mumbai, MH                      ▼ ]   |
|  To Location   : [ Ayodhya, UP                     ▼ ]   |
|  Vehicle Type  : [ 16-Wheeler / Multi-Axle         ▼ ]   |
|  Capacity (MT) : [ 30 Metric Tons                  ▼ ]   |
|  Pickup Date   : [ 28-Dec-2026 ]   Type: (•) Spot ( ) RFQ|
|                                                          |
|                  [  SEARCH / POST LOAD  ]                |
+----------------------------------------------------------+
|  AVAILABLE VERIFIED FLEETS / INDICATIVE FREIGHT          |
|  1. Sharma Logistics [KYC ✓] | 16W 30MT | Est: ₹95,000   |
|     [ Book Now ]  [ Invite Bid ]                         |
|  2. Patel Transport  [KYC ✓] | 16W 30MT | Est: ₹98,000   |
|     [ Book Now ]  [ Invite Bid ]                         |
+----------------------------------------------------------+
```

#### Screen D2: Bid Approval & Trip Documentation
- **Incoming Bid Pop-Up:** Shows Transporter Name, Verified Badge, Quoted Rate, and Payment Terms (Spot 80% Advance vs. 30-Day Aggregator-Backed).
- **Actions:** `[Approve Bid]` → triggers Supply side to upload RC & Driver details.
- **Dispatch Vault:** Upload fields for **Lorry Receipt (LR)** and **E-Way Bill**; triggers the **2–3 hour 80% Advance timer**.
- **POD Closure:** View uploaded **POD (Front & Back)**, log missing boxes/damages, auto-calculate net 20% payout due within 7 days.

---

### 5.2 Supply Side (Fleet Owner / Aggregator)

#### Screen S1: Load Board, AI Search & Return Loads
```text
+----------------------------------------------------------+
|  [Logo]  FIND LOADS                        [KYC ✓] [P&L] |
+----------------------------------------------------------+
|  AI Search: "30MT load from Ayodhya to Chennai tomorrow" |
|  ------------------------------------------------------  |
|  From: [ Ayodhya, UP ▼ ]   To: [ Anywhere / Chennai ▼ ]  |
|  [x] Show Return Loads near my unloading point (<=150km) |
+----------------------------------------------------------+
|  MATCHING LOADS                                          |
|  • Dabur India [KYC ✓] | Ayodhya → Chennai | 30MT 16W    |
|    Indicative: ₹1,15,000 | Pay: 80% Advance (2-3 hrs)    |
|    [ Check Profitability ]   [ Accept ]   [ Place Bid ]  |
+----------------------------------------------------------+
```

#### Screen S2: Trip Profitability & Fuel Calculator (Personal Management)
- **Inputs:** Route (A → B), Truck Mileage (km/L), Current Fuel Price, Expected Dry-Run Buffer (km, if non-hub destination).
- **System Outputs:**
  - Route breakdown (highway vs. ghat/terrain segments) & fuel stations en route.
  - Estimated Fuel Cost + Toll/Driver Allowance vs. Offered Freight.
  - **Net Estimated Margin (₹ and %)** → *"Affordable / Not Recommended"* indicator before placing a bid.

#### Screen S3: Active Trip & Monthly P&L Ledger
- **Active Trip Actions:** Upload Vehicle RC & Driver Details → Track Transit → Upload POD (Front + Back).
- **Monthly Ledger Dashboard:** Filter by Month/Truck → View Total Freight, Advances Received, Shortage/Damage Deductions, Pending 20% POD Balance, and **Downloadable P&L Report (PDF/Excel)**.

---

### 5.3 Enterprise TMS (Module B — Licensed)

#### Screen T1: Lane RFQ & Automated Operations
- **Lane Tendering Table:** Upload multiple lanes (e.g., Mumbai–Pune, Mumbai–Nagpur, Mumbai–Nashik, Mumbai–Hyderabad) with annual/monthly volume.
- **L1 Selection:** Auto-ranks verified transporter bids per lane; awards contract to lowest qualifying bidder (L1).
- **One-Click Automation:** Auto-allots vehicles against awarded lanes, generates **E-Way Bills**, raises **Invoices**, and syncs directly with the Enterprise **Ledger**.

---

## 6. Core Data Entities (Conceptual Schema)

| Entity | Key Attributes |
| :--- | :--- |
| **Organization / User** | `id`, `role` (Shipper / Fleet / Aggregator / Driver), `kyc_status`, `pan`, `tin_gst`, `subscription_tier` |
| **Vehicle** | `id`, `owner_id`, `rc_number`, `vehicle_type` (14W/16W/Single/Multi), `capacity_mt`, `mileage_kmpl` |
| **Load / RFQ** | `id`, `shipper_id`, `origin`, `destination`, `vehicle_type`, `capacity_mt`, `mode` (Spot / Lane_RFQ), `indicative_rate`, `payment_term` |
| **Bid** | `id`, `load_id`, `supplier_id`, `bid_amount`, `status` (Pending / Accepted / Rejected) |
| **Trip** | `id`, `load_id`, `vehicle_id`, `driver_id`, `status` (Allotted / Loaded / In_Transit / Delivered / Closed), `advance_due_at`, `pod_due_at` |
| **Trip_Documents** | `trip_id`, `lr_url`, `eway_bill_url`, `pod_front_url`, `pod_back_url`, `shortage_notes` |
| **Settlement_Ledger** | `trip_id`, `gross_freight`, `advance_80_paid`, `deductions`, `balance_20_paid`, `aggregator_margin`, `platform_fee` |

---

## 7. Validation Gate (Before Draft 2 & Coding)

- [ ] **Rupesh Review:** Validate all trip stages, document names, advance/POD timelines, and aggregator margin assumptions.
- [ ] **Suraj Review:** Confirm MVP baseline feature cut (which screens ship in Sprint 1 vs. later) and Fleet Utility Calculator scope.
- [ ] **Industry Veteran Review (15–40 yrs exp):** Stress-test fraud prevention, credit-cycle bypass, and TMS enterprise pricing.
- [ ] **Draft 2 & Investor Pitch:** Incorporate feedback into Draft 2 and present to mentors/investors for initial support validation.
