# FreightOS — Indian Logistics Marketplace, Fleet Utility & Enterprise TMS

A full-stack, Supabase-backed logistics platform built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS**, and **Supabase PostgreSQL**.

## Modules Implemented

1. **Two-Sided Freight Marketplace (`MarketplaceModule`)**
   - **Demand Side (Shippers):** Post spot loads (Origin, Destination, Vehicle Type, Tonnage MT, Terrain, Distance, Spot 80/20 vs. 30–45d Credit), view verified fleets, and approve incoming bids to allot trips.
   - **Supply Side (Fleet Owners & Aggregators):** AI natural-language load search (e.g., `"30MT load from Ayodhya to Chennai"`), return-load filtering, and bidding with optional **non-hub dry-run buffer** (+125 km).
2. **Fleet Utility & AI Fuel Calculator (`FleetUtilityModule`)**
   - Interactive **Trip Profitability & Fuel Calculator** accounting for distance, terrain multipliers (`highway` 1.0x, `mixed` 1.12x, `ghat_hilly` 1.28x), dry-run buffer, diesel stops, tolls, and driver allowance.
   - **Fleet & Driver Registry** synced with Supabase.
3. **Trip Vault & Settlement Ledger (`TripLedgerModule`)**
   - Full trip lifecycle: `Allotted` → `Loaded (LR & E-Way Bill)` → `In Transit (80% Advance)` → `Delivered (POD Front/Back + Shortage Deductions)` → `Settled (20% Balance)`.
   - **Aggregator Credit-Bridge:** Supports 30–45 day enterprise credit contracts bridged by an aggregator (80% upfront advance, aggregator margin, and 1–2% platform fee).
   - **Monthly P&L Ledger** with CSV export.
4. **Enterprise TMS (`EnterpriseTmsModule`)**
   - Lane-based RFQ tendering (`Mumbai → Pune`, `Mumbai → Nagpur`, `Mumbai → Nashik`, `Mumbai → Hyderabad`), L1 transporter selection, and one-click **Auto-Dispatch & E-Way Bill** generation.
5. **KYC & Trust Admin (`KycAdminModule`)**
   - Dual-side KYC verification queue (PAN, TIN/GST) and partner onboarding.

## Local Development & Testing

```bash
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY

npm install
npm test        # Run Vitest unit tests
npm run lint    # Run ESLint
npm run build   # Production build
npm run dev     # Start local dev server
```
