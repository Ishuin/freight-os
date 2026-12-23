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

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    {
      id: "marketplace",
      label: "Freight Marketplace",
      icon: <LayoutGrid className="w-4 h-4" />,
    },
    {
      id: "fleet",
      label: "Fleet Utility & AI Fuel",
      icon: <Fuel className="w-4 h-4" />,
    },
    {
      id: "trips",
      label: "Trip Vault & P&L Ledger",
      icon: <WalletCards className="w-4 h-4" />,
    },
    {
      id: "tms",
      label: "Enterprise TMS",
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      id: "kyc",
      label: "KYC & Trust Admin",
      icon: <ShieldCheck className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-bold">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg tracking-tight">
                  FreightOS
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Supabase Live
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Two-Sided Freight Marketplace · Fleet Utility · Enterprise TMS
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 bg-slate-800 rounded-lg px-2.5 py-1.5 text-xs">
              <span className="text-slate-400">Active Persona:</span>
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
              <span className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 text-amber-300 font-medium">
                Plan: {activeOrg.subscription_tier}
              </span>
            )}

            <button
              onClick={refreshAll}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Sync
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex overflow-x-auto gap-1 pb-2">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                  active
                    ? "bg-amber-500 text-slate-950 font-semibold"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-sm px-4 py-2.5 rounded-xl shadow-lg border border-slate-700">
          {toast}
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex-1">
        {activeOrg && activeTab === "marketplace" && (
          <MarketplaceModule
            loads={loads}
            bids={bids}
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
  );
}
