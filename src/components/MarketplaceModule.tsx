"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Gavel,
  PackagePlus,
  Search,
  Sparkles,
} from "lucide-react";
import {
  supabase,
  type Bid,
  type Load,
  type Organization,
  type TerrainType,
  type Vehicle,
} from "@/lib/supabase";
import {
  calculateSettlementBreakdown,
  computeTripDueDates,
  formatINR,
  parseNaturalLanguageLoadQuery,
} from "@/lib/logistics";

interface Props {
  loads: Load[];
  bids: Bid[];
  vehicles: Vehicle[];
  organizations: Organization[];
  activeOrg: Organization;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenTripVault: () => void;
}

export function MarketplaceModule({
  loads,
  bids,
  vehicles,
  organizations,
  activeOrg,
  onRefresh,
  onNotify,
  onOpenTripVault,
}: Props) {
  // Post Load Form (Demand Side)
  const [origin, setOrigin] = useState("Mumbai");
  const [destination, setDestination] = useState("Ayodhya");
  const [vehicleType, setVehicleType] = useState("16-Wheeler Multi-Axle");
  const [capacityMt, setCapacityMt] = useState(30);
  const [indicativeRate, setIndicativeRate] = useState(95000);
  const [distanceKm, setDistanceKm] = useState(1420);
  const [terrainType, setTerrainType] = useState<TerrainType>("mixed");
  const [paymentTerm, setPaymentTerm] = useState<"spot_80_20" | "credit_30_45">(
    "spot_80_20"
  );
  const [posting, setPosting] = useState(false);

  // Supply Side AI Search & Bid State
  const [aiQuery, setAiQuery] = useState("");
  const [filterOrigin, setFilterOrigin] = useState("");
  const [filterDest, setFilterDest] = useState("");
  const [bidDrafts, setBidDrafts] = useState<
    Record<string, { amount: number; dryRun: boolean }>
  >({});

  const orgMap = useMemo(
    () => new Map(organizations.map((o) => [o.id, o])),
    [organizations]
  );

  const parsedAi = useMemo(
    () => parseNaturalLanguageLoadQuery(aiQuery),
    [aiQuery]
  );

  const filteredLoads = useMemo(() => {
    return loads.filter((l) => {
      const oFilter = (parsedAi.origin || filterOrigin).toLowerCase();
      const dFilter = (parsedAi.destination || filterDest).toLowerCase();
      if (oFilter && !l.origin.toLowerCase().includes(oFilter)) return false;
      if (dFilter && !l.destination.toLowerCase().includes(dFilter))
        return false;
      if (parsedAi.capacityMt && l.capacity_mt < parsedAi.capacityMt)
        return false;
      if (
        parsedAi.vehicleType &&
        !l.vehicle_type
          .toLowerCase()
          .includes(parsedAi.vehicleType.toLowerCase())
      )
        return false;
      return true;
    });
  }, [loads, parsedAi, filterOrigin, filterDest]);

  async function handlePostLoad(e: React.FormEvent) {
    e.preventDefault();
    setPosting(true);
    const shipperOrg =
      activeOrg.role === "shipper"
        ? activeOrg.id
        : organizations.find((o) => o.role === "shipper")?.id ?? activeOrg.id;

    const { error } = await supabase.from("loads").insert({
      shipper_org_id: shipperOrg,
      origin: origin.trim(),
      destination: destination.trim(),
      vehicle_type: vehicleType,
      capacity_mt: capacityMt,
      mode: "spot",
      indicative_rate: indicativeRate,
      payment_term: paymentTerm,
      distance_km: distanceKm,
      terrain_type: terrainType,
      status: "open",
    });
    setPosting(false);
    if (error) {
      onNotify(`Error posting load: ${error.message}`);
      return;
    }
    onNotify(`Spot load ${origin} → ${destination} posted to marketplace.`);
    await onRefresh();
  }

  async function handlePlaceBid(load: Load) {
    const draft = bidDrafts[load.id] ?? {
      amount: load.indicative_rate,
      dryRun: false,
    };
    const supplierOrg =
      activeOrg.role === "fleet" || activeOrg.role === "aggregator"
        ? activeOrg.id
        : organizations.find((o) => o.role === "fleet")?.id ?? activeOrg.id;

    const finalAmount = draft.dryRun
      ? Math.round(draft.amount + 10000)
      : draft.amount;

    const { error: bidErr } = await supabase.from("bids").insert({
      load_id: load.id,
      supplier_org_id: supplierOrg,
      bid_amount: finalAmount,
      includes_dry_run_buffer: draft.dryRun,
      dry_run_km: draft.dryRun ? 125 : 0,
      notes: draft.dryRun
        ? "Includes 125 km non-hub dry-run buffer to nearest hub."
        : "Standard spot bid.",
      status: "pending",
    });

    if (bidErr) {
      onNotify(`Bid error: ${bidErr.message}`);
      return;
    }
    await supabase
      .from("loads")
      .update({ status: "bidding" })
      .eq("id", load.id);
    onNotify(`Bid of ${formatINR(finalAmount)} submitted.`);
    await onRefresh();
  }

  async function handleApproveBid(load: Load, bid: Bid) {
    // 1. Mark bid accepted & load awarded
    const { error: bErr } = await supabase
      .from("bids")
      .update({ status: "accepted" })
      .eq("id", bid.id);
    if (bErr) {
      onNotify(`Approval failed: ${bErr.message}`);
      return;
    }
    await supabase
      .from("loads")
      .update({ status: "awarded" })
      .eq("id", load.id);

    // 2. Pick a vehicle from supplier or fallback
    const matchedVehicle =
      vehicles.find((v) => v.owner_org_id === bid.supplier_org_id) ??
      vehicles[0];

    // 3. If enterprise 30-45 day credit, automatically attach verified Aggregator bridge
    const aggregator =
      load.payment_term === "credit_30_45"
        ? organizations.find((o) => o.role === "aggregator")
        : null;

    const { advanceDueAt: advDue, podDueAt: podDue } = computeTripDueDates();

    const { data: tripData, error: tErr } = await supabase
      .from("trips")
      .insert({
        load_id: load.id,
        bid_id: bid.id,
        shipper_org_id: load.shipper_org_id,
        supplier_org_id: bid.supplier_org_id,
        aggregator_org_id: aggregator?.id ?? null,
        vehicle_id: matchedVehicle?.id ?? null,
        rc_number: matchedVehicle?.rc_number ?? "UP-42-NEW-0001",
        driver_name: matchedVehicle?.driver_name ?? "Assigned Driver",
        driver_phone: matchedVehicle?.driver_phone ?? "+91-9800000000",
        driver_license: matchedVehicle?.driver_license ?? "DL-PENDING",
        status: "allotted",
        advance_due_at: advDue,
        pod_due_at: podDue,
      })
      .select()
      .single();

    if (tErr || !tripData) {
      onNotify(`Trip creation error: ${tErr?.message}`);
      return;
    }

    const breakdown = calculateSettlementBreakdown({
      grossFreight: bid.bid_amount,
      isAggregatorBridged: Boolean(aggregator),
      aggregatorMarginPct: 8,
      platformFeePctOfProfit: 2,
    });

    await supabase.from("settlement_ledger").insert({
      trip_id: tripData.id,
      gross_freight: breakdown.grossFreight,
      advance_80_amount: breakdown.advance80Amount,
      advance_80_paid: false,
      deductions: 0,
      balance_20_amount: breakdown.balance20Amount,
      balance_20_paid: false,
      aggregator_margin_pct: aggregator ? 8 : 0,
      aggregator_margin_amount: breakdown.aggregatorMarginAmount,
      platform_fee_amount: breakdown.platformFeeAmount,
      net_to_fleet: breakdown.netToFleet,
    });

    onNotify(
      `Bid accepted! Trip allotted (${matchedVehicle?.rc_number ?? "RC Pending"}).`
    );
    await onRefresh();
    onOpenTripVault();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Post Load (Demand) + Verified Fleet Summary */}
      <section className="lg:col-span-4 space-y-5">
        <form
          onSubmit={handlePostLoad}
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm"
        >
          <div className="flex items-center gap-2 mb-3">
            <PackagePlus className="w-5 h-5 text-slate-800" />
            <h2 className="text-base font-semibold text-slate-900">
              Post Spot Load (Demand)
            </h2>
          </div>
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-xs text-slate-500">From</span>
                <input
                  required
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-500">To</span>
                <input
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs text-slate-500">Vehicle Type</span>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
              >
                <option>16-Wheeler Multi-Axle</option>
                <option>14-Wheeler Single-Axle</option>
                <option>Container 32ft</option>
                <option>10-Wheeler</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-xs text-slate-500">Capacity (MT)</span>
                <select
                  value={capacityMt}
                  onChange={(e) => setCapacityMt(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
                >
                  <option value={15}>15 MT</option>
                  <option value={25}>25 MT</option>
                  <option value={30}>30 MT</option>
                  <option value={40}>40 MT</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-slate-500">
                  Indicative Freight (₹)
                </span>
                <input
                  type="number"
                  value={indicativeRate}
                  onChange={(e) => setIndicativeRate(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-xs text-slate-500">Distance (km)</span>
                <input
                  type="number"
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-500">Terrain</span>
                <select
                  value={terrainType}
                  onChange={(e) =>
                    setTerrainType(e.target.value as TerrainType)
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
                >
                  <option value="highway">Highway</option>
                  <option value="mixed">Mixed</option>
                  <option value="ghat_hilly">Ghat / Hilly</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="text-xs text-slate-500">Payment Term</span>
              <select
                value={paymentTerm}
                onChange={(e) =>
                  setPaymentTerm(
                    e.target.value as "spot_80_20" | "credit_30_45"
                  )
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
              >
                <option value="spot_80_20">
                  Spot (80% Advance in 2–3 hrs)
                </option>
                <option value="credit_30_45">
                  Enterprise 30–45 Day Credit (Aggregator-Bridged)
                </option>
              </select>
            </label>

            <button
              type="submit"
              disabled={posting}
              className="w-full py-2 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 disabled:opacity-50"
            >
              {posting ? "Posting..." : "Post Load to Marketplace"}
            </button>
          </div>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            Available Verified Fleets ({vehicles.filter((v) => v.is_available).length})
          </h3>
          <div className="space-y-2">
            {vehicles
              .filter((v) => v.is_available)
              .map((v) => {
                const owner = orgMap.get(v.owner_org_id);
                return (
                  <div
                    key={v.id}
                    className="text-xs border border-slate-100 rounded-lg p-2.5 bg-slate-50"
                  >
                    <div className="flex items-center justify-between font-medium text-slate-800">
                      <span>{owner?.company_name ?? "Verified Fleet"}</span>
                      <span className="text-emerald-700 flex items-center gap-0.5">
                        <BadgeCheck className="w-3.5 h-3.5" /> KYC
                      </span>
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {v.vehicle_type} · {v.capacity_mt} MT · Base:{" "}
                      {v.current_location}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </section>

      {/* Right: AI Search + Live Load Board & Bidding */}
      <section className="lg:col-span-8 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600" />
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              AI Natural-Language Load & Return-Load Search
            </span>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder='Try: "30MT load from Ayodhya to Chennai" or "16-wheeler Mumbai to Pune"'
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <input
              value={filterOrigin}
              onChange={(e) => setFilterOrigin(e.target.value)}
              placeholder="Filter Origin (e.g. Ayodhya)"
              className="rounded-lg border border-slate-200 px-3 py-1.5"
            />
            <input
              value={filterDest}
              onChange={(e) => setFilterDest(e.target.value)}
              placeholder="Filter Destination (e.g. Chennai)"
              className="rounded-lg border border-slate-200 px-3 py-1.5"
            />
          </div>
        </div>

        {/* Loads List */}
        <div className="space-y-4">
          {filteredLoads.map((load) => {
            const shipper = orgMap.get(load.shipper_org_id);
            const loadBids = bids.filter((b) => b.load_id === load.id);
            const draft = bidDrafts[load.id] ?? {
              amount: load.indicative_rate,
              dryRun: false,
            };

            return (
              <div
                key={load.id}
                className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                      <span>{load.origin}</span>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                      <span>{load.destination}</span>
                      <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 capitalize">
                        {load.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Shipper:{" "}
                      <span className="font-medium text-slate-700">
                        {shipper?.company_name ?? "Shipper"}
                      </span>{" "}
                      ({shipper?.kyc_status === "verified" ? "KYC ✓" : "Pending"})
                      · {load.vehicle_type} · {load.capacity_mt} MT ·{" "}
                      {load.distance_km} km ({load.terrain_type})
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-slate-900">
                      {formatINR(load.indicative_rate)}
                    </div>
                    <div className="text-xs text-slate-500">
                      {load.payment_term === "spot_80_20"
                        ? "80% Advance (2–3 hrs)"
                        : "30–45d Credit (Bridgeable)"}
                    </div>
                  </div>
                </div>

                {/* Supply Bid Controls */}
                {(load.status === "open" || load.status === "bidding") && (
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <input
                        type="number"
                        value={draft.amount}
                        onChange={(e) =>
                          setBidDrafts((prev) => ({
                            ...prev,
                            [load.id]: {
                              ...draft,
                              amount: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-medium"
                      />
                      <label className="inline-flex items-center gap-1.5 text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.dryRun}
                          onChange={(e) =>
                            setBidDrafts((prev) => ({
                              ...prev,
                              [load.id]: {
                                ...draft,
                                dryRun: e.target.checked,
                              },
                            }))
                          }
                        />
                        +₹10k Non-Hub Dry-Run Buffer (125km)
                      </label>
                    </div>
                    <button
                      onClick={() => handlePlaceBid(load)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
                    >
                      <Gavel className="w-3.5 h-3.5" /> Submit Bid
                    </button>
                  </div>
                )}

                {/* Incoming Bids */}
                {loadBids.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                    <div className="text-xs font-semibold text-slate-600">
                      Incoming Bids ({loadBids.length})
                    </div>
                    {loadBids.map((bid) => {
                      const sup = orgMap.get(bid.supplier_org_id);
                      return (
                        <div
                          key={bid.id}
                          className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 rounded-lg px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-slate-800">
                              {sup?.company_name ?? "Transporter"}
                            </span>{" "}
                            ·{" "}
                            <span className="font-bold text-slate-900">
                              {formatINR(bid.bid_amount)}
                            </span>
                            {bid.includes_dry_run_buffer && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                Dry-Run +{bid.dry_run_km}km
                              </span>
                            )}
                            {bid.notes && (
                              <span className="text-slate-500 ml-2">
                                — {bid.notes}
                              </span>
                            )}
                          </div>
                          {bid.status === "pending" &&
                          (load.status === "open" ||
                            load.status === "bidding") ? (
                            <button
                              onClick={() => handleApproveBid(load, bid)}
                              className="px-3 py-1 rounded bg-emerald-600 text-white font-medium hover:bg-emerald-700"
                            >
                              Approve & Allot Trip
                            </button>
                          ) : (
                            <span className="capitalize font-semibold text-emerald-700">
                              {bid.status}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
