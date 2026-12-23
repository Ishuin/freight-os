"use client";

import { useCallback, useState } from "react";
import {
  Building2,
  Fuel,
  LayoutGrid,
  RefreshCw,
  ShieldCheck,
  Truck,
  WalletCards,
} from "lucide-react";
import {
  supabase,
  type Bid,
  type Load,
  type Organization,
  type SettlementLedger,
  type TmsContract,
  type Trip,
  type Vehicle,
} from "@/lib/supabase";
import { MarketplaceModule } from "./MarketplaceModule";
import { FleetUtilityModule } from "./FleetUtilityModule";
import { TripLedgerModule } from "./TripLedgerModule";
import { EnterpriseTmsModule } from "./EnterpriseTmsModule";
import { KycAdminModule } from "./KycAdminModule";

type TabId = "marketplace" | "fleet" | "trips" | "tms" | "kyc";

interface Props {
  initialOrgs: Organization[];
  initialVehicles: Vehicle[];
  initialLoads: Load[];
  initialBids: Bid[];
  initialTrips: Trip[];
  initialLedgers: SettlementLedger[];
  initialContracts: TmsContract[];
}

export function FreightOSApp({
  initialOrgs,
  initialVehicles,
  initialLoads,
  initialBids,
  initialTrips,
  initialLedgers,
  initialContracts,
}: Props) {
  const [organizations, setOrganizations] =
    useState<Organization[]>(initialOrgs);
  const [vehicles, setVehicles] = useState<Vehicle[]>(initialVehicles);
  const [loads, setLoads] = useState<Load[]>(initialLoads);
  const [bids, setBids] = useState<Bid[]>(initialBids);
  const [trips, setTrips] = useState<Trip[]>(initialTrips);
  const [ledgers, setLedgers] = useState<SettlementLedger[]>(initialLedgers);
  const [contracts, setContracts] = useState<TmsContract[]>(initialContracts);

  const [activeTab, setActiveTab] = useState<TabId>("marketplace");
  const [activeOrgId, setActiveOrgId] = useState<string>(
    initialOrgs[0]?.id ?? ""
  );
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const activeOrg =
    organizations.find((o) => o.id === activeOrgId) ?? organizations[0];

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }, []);

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    const [oRes, vRes, lRes, bRes, tRes, sRes, cRes] = await Promise.all([
      supabase.from("organizations").select("*").order("created_at"),
      supabase.from("vehicles").select("*").order("created_at"),
      supabase
        .from("loads")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("bids")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("trips")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("settlement_ledger")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("tms_contracts")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    if (oRes.data) setOrganizations(oRes.data as Organization[]);
    if (vRes.data) setVehicles(vRes.data as Vehicle[]);
    if (lRes.data) setLoads(lRes.data as Load[]);
    if (bRes.data) setBids(bRes.data as Bid[]);
    if (tRes.data) setTrips(tRes.data as Trip[]);
    if (sRes.data) setLedgers(sRes.data as SettlementLedger[]);
    if (cRes.data) setContracts(cRes.data as TmsContract[]);
    setRefreshing(false);
  }, []);

  const navGroups: {
    heading: string;
    items: { id: TabId; label: string; desc: string; icon: React.ReactNode }[];
  }[] = [
    {
      heading: "Module A · Freight & Fleet",
      items: [
        {
          id: "marketplace",
          label: "Freight Marketplace",
          desc: "Spot loads & bidding",
          icon: <LayoutGrid className="w-4 h-4" />,
        },
        {
          id: "fleet",
          label: "Fleet & Fuel Studio",
          desc: "Profitability & trucks",
          icon: <Fuel className="w-4 h-4" />,
        },
        {
          id: "trips",
          label: "Trip Vault & P&L",
          desc: "5-stage propagation",
          icon: <WalletCards className="w-4 h-4" />,
        },
      ],
    },
    {
      heading: "Module B · Enterprise TMS",
      items: [
        {
          id: "tms",
          label: "Lane RFQ & Contracts",
          desc: "L1 tenders & e-way",
          icon: <Building2 className="w-4 h-4" />,
        },
      ],
    },
    {
      heading: "Platform Trust",
      items: [
        {
          id: "kyc",
          label: "KYC & Partners",
          desc: "PAN / GST verification",
          icon: <ShieldCheck className="w-4 h-4" />,
        },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Slim Top Context Header */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-bold">
              <Truck className="w-4 h-4" />
            </div>
            <span className="font-bold text-base tracking-tight">
              FreightOS
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Live
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 bg-slate-800 rounded-lg px-2.5 py-1.5 text-xs">
              <span className="text-slate-400">Persona:</span>
              <select
                value={activeOrgId}
                onChange={(e) => setActiveOrgId(e.target.value)}
                className="bg-transparent text-white font-medium focus:outline-none"
              >
                {organizations.map((org) => (
                  <option
                    key={org.id}
                    value={org.id}
                    className="text-slate-900"
                  >
                    {org.company_name} ({org.role})
                  </option>
                ))}
              </select>
            </div>

            {activeOrg && (
              <span className="hidden sm:inline-block text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 text-amber-300 font-medium">
                {activeOrg.subscription_tier}
              </span>
            )}

            <button
              onClick={refreshAll}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Sync
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace: Grouped Sidebar + Active Module Canvas */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 flex flex-col md:flex-row gap-6">
        <aside className="w-full md:w-64 shrink-0 space-y-5">
          {navGroups.map((group) => (
            <div key={group.heading}>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-1.5">
                {group.heading}
              </div>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-2.5 transition ${
                        active
                          ? "bg-slate-900 text-white shadow-sm"
                          : "text-slate-700 hover:bg-white hover:shadow-sm"
                      }`}
                    >
                      <span
                        className={`mt-0.5 ${
                          active ? "text-amber-400" : "text-slate-400"
                        }`}
                      >
                        {item.icon}
                      </span>
                      <div>
                        <div className="text-xs font-semibold leading-tight">
                          {item.label}
                        </div>
                        <div
                          className={`text-[11px] mt-0.5 ${
                            active ? "text-slate-300" : "text-slate-500"
                          }`}
                        >
                          {item.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        <main className="flex-1 min-w-0">
          {activeOrg && activeTab === "marketplace" && (
            <MarketplaceModule
              loads={loads}
              bids={bids}
              trips={trips}
              vehicles={vehicles}
              organizations={organizations}
              activeOrg={activeOrg}
              onRefresh={refreshAll}
              onNotify={notify}
              onOpenTripVault={() => setActiveTab("trips")}
            />
          )}

          {activeOrg && activeTab === "fleet" && (
            <FleetUtilityModule
              vehicles={vehicles}
              organizations={organizations}
              activeOrg={activeOrg}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}

          {activeTab === "trips" && (
            <TripLedgerModule
              trips={trips}
              loads={loads}
              ledgers={ledgers}
              organizations={organizations}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}

          {activeOrg && activeTab === "tms" && (
            <EnterpriseTmsModule
              contracts={contracts}
              organizations={organizations}
              vehicles={vehicles}
              activeOrg={activeOrg}
              onRefresh={refreshAll}
              onNotify={notify}
              onOpenTripVault={() => setActiveTab("trips")}
            />
          )}

          {activeTab === "kyc" && (
            <KycAdminModule
              organizations={organizations}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg border border-slate-700">
          {toast}
        </div>
      )}
    </div>
  );
}
