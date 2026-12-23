import { Suspense } from "react";
import { connection } from "next/server";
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
import { FreightOSApp } from "@/components/FreightOSApp";

async function FreightOSLoader() {
  await connection();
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

  return (
    <FreightOSApp
      initialOrgs={(oRes.data as Organization[]) ?? []}
      initialVehicles={(vRes.data as Vehicle[]) ?? []}
      initialLoads={(lRes.data as Load[]) ?? []}
      initialBids={(bRes.data as Bid[]) ?? []}
      initialTrips={(tRes.data as Trip[]) ?? []}
      initialLedgers={(sRes.data as SettlementLedger[]) ?? []}
      initialContracts={(cRes.data as TmsContract[]) ?? []}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
          Loading FreightOS from Supabase...
        </div>
      }
    >
      <FreightOSLoader />
    </Suspense>
  );
}
