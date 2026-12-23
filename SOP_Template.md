# Standard Operating Procedure (SOP): Logistics Platform Discovery & R&D

**Status:** Draft / In Progress  
**Timeline:** Minimum 15 Days (Pre-POC Phase)  
**Owners:** Ishu (Lead), Suraj, Rupesh  
**Reference:** [research_and_discussion.md](research_and_discussion.md)

---

## 1. Team Task Checklists

### Ishu (Technical Architecture, SOP & R&D Lead)
- [ ] Draft and structure the SOP document (this file)
- [ ] Post initial R&D data/screenshot/app requirements in the WhatsApp group
- [ ] Reverse-engineer 2–4 competitor apps shared by Rupesh (e.g., BlackBuck, Pando, Freight Tiger)
- [ ] Map data & workflow requirements per trip stage (KYC, bidding, LR/e-way bill, 80% advance, POD, ledger)
- [ ] Document market structure, commoditization level, and open market gaps
- [ ] Research technical feasibility & compliance APIs (PAN/TIN/RC/Vahan/e-way bill/payment gateway)
- [ ] Synthesize findings to unblock **POC Version 1** & wireframes

### Suraj (Product Strategy & Coordination)
- [ ] Create the shared WhatsApp group for Ishu, Suraj, and Rupesh
- [ ] Coordinate sync/review checkpoints and keep R&D aligned with lean MVP goals
- [ ] Contribute to competitor reverse-engineering and high-level flow diagrams
- [ ] Define initial fleet utility / personal management feature scope (fuel/route/affordability calculator, AI UX)
- [ ] Review SOP & help identify 15–40 yr industry veterans for Draft 2 review

### Rupesh (Domain, Network & Market Inputs)
- [ ] Share 2–4 reference competitor apps (e.g., BlackBuck, Pando, Freight Tiger) and screenshots/UI flows
- [ ] Share initial industry keywords, terminology, and operational log/document formats (LR, e-way bill, POD)
- [ ] List baseline problem statements & minimum must-have features for Day 1
- [ ] Provide real-world freight pricing / lane examples & aggregator margin structures
- [ ] Line up initial trial customers (from ~4,000-broker / fleet owner network) & senior mentors for post-POC validation

---

## 2. Purpose & Product Definition (What & Why)

### 2.1 What We Are Building
- **Module A — Two-Sided Freight Marketplace & Fleet Utility App:**  
  *(Summarize core purpose: connecting demand/shippers with verified supply/fleet owners & aggregators + fleet cost/route management)*
- **Module B — Enterprise Transport Management System (TMS):**  
  *(Summarize core purpose: lane-based RFQ tendering, automated vehicle allotment, e-way bills, invoicing, and ledgers for demand generators)*

### 2.2 Why We Are Building It (Core Thesis)
- ~85% of Indian logistics still operates offline (*Transport Nagars* / local brokers).
- Existing commission-based platforms suffer from MAU drop-off due to price sensitivity.
- High fraud risk and 30–45 day enterprise credit cycles block small fleet owners from adopting digital platforms.

---

## 3. Market Structure & Requirements

### 3.1 Market Structure
- **Demand Generators:** *(e.g., FMCG, cement, manufacturing — Dabur, Tata, Pidilite)*
  - Spot (ad-hoc) requirements vs. Contracted (lane-based) requirements.
  - Payment behavior: Spot (24-hr norm) vs. Enterprise (30–45 day credit cycle).
- **Supply Side:** *(e.g., single/small fleet owners, large fleet owners, asset-light aggregators, Transport Nagar brokers)*
  - Cash flow constraints: Need 80% advance within 2–3 hours of dispatch (fuel, toll, EMI).
  - Return load & dry-run dynamics (A → B pricing vs. B → A availability).

### 3.2 Core Market Requirements
- [ ] Mandatory dual-side KYC & verification *(document exact required docs: PAN, TIN, GST, RC, DL, etc.)*
- [ ] Truck/load matching by Origin, Destination, Vehicle Type, and Tonnage
- [ ] Rate discovery & bidding mechanism
- [ ] Digital LR, e-way bill, and POD (front/back) audit trail
- [ ] Cash flow / advance facilitation (80% advance, 7-day POD settlement)

---

## 4. Competitive Landscape & Reverse Engineering

### 4.1 Competitor Matrix
| Competitor | Category (Marketplace / TMS) | Target Audience | Estimated Reach / Funding | Pricing Model | Key Strengths | Gaps / Weaknesses |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **BlackBuck** | | | ~₹9,000 Cr funding | | | |
| **Vahak** | | | ~₹1,200–1,300 Cr funding | | | |
| **Ezyhaul** | | | ~₹700 Cr funding | | | |
| **LetsTransport** | | | | | | |
| **Pando** | TMS | Enterprise Demand | | | | |
| **Freight Tiger** | Marketplace + TMS | | | | | |
| **Salesforce TMS** | Enterprise TMS | Large Enterprise | | ~₹50L–₹1 Cr/yr | | |

### 4.2 Commoditization vs. Open Market Assessment
- **What is already commoditized?** *(Fill after app teardown — e.g., basic load boards, basic GPS tracking)*
- **Where is the open market / whitespace?** *(Fill after R&D — e.g., flat-subscription MAU retention, aggregator-backed instant advance on enterprise credit, integrated fleet P&L + fuel/terrain calculator)*

### 4.3 Competitor App Teardown Notes
*(To be filled as Rupesh shares apps & screenshots)*
- **App 1:**
  - Onboarding & KYC flow:
  - Search / Post Load / Bid UX:
  - Data captured & displayed at each stage:
  - Pain points / friction observed:
- **App 2:**
  - Onboarding & KYC flow:
  - Search / Post Load / Bid UX:
  - Data captured & displayed at each stage:
  - Pain points / friction observed:

---

## 5. Data, Documentation & Workflow Specification (R&D Findings)

Map what information must be **collected**, **verified**, **stored**, and **revealed** (and to whom) at each stage:

| Trip Stage | Actor(s) | Inputs / Documents Required | Visible To | Hidden / Restricted | Notes / Edge Cases |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Onboarding / KYC** | | | | | |
| **2. Load / RFQ Posting** | | | | | |
| **3. Matching & Bidding** | | | | | |
| **4. Vehicle & Driver Allotment** | | | | | |
| **5. Loading & Dispatch (LR / E-Way)** | | | | | |
| **6. 80% Advance Disbursement** | | | | | |
| **7. In-Transit Tracking** | | | | | |
| **8. Delivery & POD Upload** | | | | | |
| **9. Deductions & 7-Day Settlement** | | | | | |
| **10. Monthly Ledger & P&L** | | | | | |

---

## 6. Baseline Scope for POC v1 (Exit Criteria)

Before moving from SOP to **POC Version 1**, confirm the following:
- [ ] All 3 members agree on the **minimum baseline features** for MVP
- [ ] Competitor teardown of at least 2–4 apps is complete
- [ ] Data/document lifecycle (Section 5) is validated by Rupesh
- [ ] Initial target geography/lane and customer segment are selected
- [ ] Go/No-Go sign-off to begin **POC v1 & Wireframes**
