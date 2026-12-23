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
  type Trip,
  type Vehicle,
} from "@/lib/supabase";
import {
  calculateSettlementBreakdown,
  computeTripDueDates,
  formatINR,
  parseNaturalLanguageLoadQuery,
} from "@/lib/logistics";
import {
  ActionMenu,
  Collapsible,
  Drawer,
  ModuleHeader,
  type MenuItem,
} from "./ui/Primitives";
import { MarketplaceLoadingScene } from "./ui/ModuleAnimations";

interface Props {
  loads: Load[];
  bids: Bid[];
  trips: Trip[];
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
  trips,
  vehicles,
  organizations,
  activeOrg,
  onRefresh,
  onNotify,
  onOpenTripVault,
}: Props) {
  const isDemandRole =
    activeOrg.role === "shipper" || activeOrg.role === "admin";
  const isSupplyRole =
    activeOrg.role === "fleet" ||
    activeOrg.role === "aggregator" ||
    activeOrg.role === "admin";

  const [postDrawerOpen, setPostDrawerOpen] = useState(false);
  const [bidLoad, setBidLoad] = useState<Load | null>(null);
  const [inspectLoad, setInspectLoad] = useState<Load | null>(null);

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

  const [aiQuery, setAiQuery] = useState("");
  const [filterOrigin, setFilterOrigin] = useState("");
  const [filterDest, setFilterDest] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(false);

  const [bidAmount, setBidAmount] = useState(95000);
  const [bidDryRun, setBidDryRun] = useState(false);
  const [submittingBid, setSubmittingBid] = useState(false);

  const orgMap = useMemo(
    () => new Map(organizations.map((o) => [o.id, o])),
    [organizations]
  );
  const tripByLoadId = useMemo(
    () => new Map(trips.map((t) => [t.load_id, t])),
    [trips]
  );
  const parsedAi = useMemo(
    () => parseNaturalLanguageLoadQuery(aiQuery),
    [aiQuery]
  );

  const filteredLoads = useMemo(() => {
    return loads.filter((l) => {
      if (onlyOpen && l.status !== "open" && l.status !== "bidding")
        return false;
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
  }, [loads, parsedAi, filterOrigin, filterDest, onlyOpen]);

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
    setPostDrawerOpen(false);
    onNotify(`Spot load ${origin} → ${destination} posted.`);
    await onRefresh();
  }

  function openBidDrawer(load: Load) {
    setBidAmount(load.indicative_rate);
    setBidDryRun(false);
    setBidLoad(load);
  }

  async function handleSubmitBid(e: React.FormEvent) {
    e.preventDefault();
    if (!bidLoad) return;
    setSubmittingBid(true);
    const supplierOrg =
      activeOrg.role === "fleet" || activeOrg.role === "aggregator"
        ? activeOrg.id
        : organizations.find((o) => o.role === "fleet")?.id ?? activeOrg.id;

    const finalAmount = bidDryRun ? Math.round(bidAmount + 10000) : bidAmount;

    const { error: bidErr } = await supabase.from("bids").insert({
      load_id: bidLoad.id,
      supplier_org_id: supplierOrg,
      bid_amount: finalAmount,
      includes_dry_run_buffer: bidDryRun,
      dry_run_km: bidDryRun ? 125 : 0,
      notes: bidDryRun
        ? "Includes 125 km non-hub dry-run buffer."
        : "Standard spot bid.",
      status: "pending",
    });

    if (bidErr) {
      setSubmittingBid(false);
      onNotify(`Bid error: ${bidErr.message}`);
      return;
    }
    await supabase
      .from("loads")
      .update({ status: "bidding" })
      .eq("id", bidLoad.id);
    setSubmittingBid(false);
    setBidLoad(null);
    onNotify(`Bid of ${formatINR(finalAmount)} submitted.`);
    await onRefresh();
  }

  async function handleApproveBid(load: Load, bid: Bid) {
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

    const matchedVehicle =
      vehicles.find((v) => v.owner_org_id === bid.supplier_org_id) ??
      vehicles[0];

    const aggregator =
      load.payment_term === "credit_30_45"
        ? organizations.find((o) => o.role === "aggregator")
        : null;

    const { advanceDueAt, podDueAt } = computeTripDueDates();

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
        advance_due_at: advanceDueAt,
        pod_due_at: podDueAt,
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

    setInspectLoad(null);
    onNotify(
      `Bid approved! Propagated to Trip Vault (${matchedVehicle?.rc_number ?? "Allotted"}).`
    );
    await onRefresh();
    onOpenTripVault();
  }

  return (
    <div className="space-y-5">
      <ModuleHeader
        pillar="Module A · Freight Exchange"
        title="Spot Freight Marketplace & Bidding"
        purpose="Match verified shippers with fleet owners using AI natural-language search and direct trip propagation."
        roleHint={`${activeOrg.role.toUpperCase()} View`}
        primaryAction={
          isDemandRole ? (
            <button
              onClick={() => setPostDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shadow-sm"
            >
              <PackagePlus className="w-4 h-4 text-amber-400" />
              Post Spot Load
            </button>
          ) : undefined
        }
      />

      <MarketplaceLoadingScene
        activeLoadsCount={
          loads.filter((l) => l.status === "open" || l.status === "bidding")
            .length
        }
        biddingCount={bids.filter((b) => b.status === "pending").length}
      />

      {/* AI Search Command Bar */}
      <div className="space-y-2.5">
        <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Sparkles className="w-4 h-4 text-amber-500 absolute left-3 top-2.5" />
            <input
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder='Ask AI: "30MT load from Ayodhya to Chennai" or "16-wheeler Mumbai to Pune"'
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="flex items-center gap-1.5 text-[11px]">
            {["30MT Ayodhya to Chennai", "16-wheeler Mumbai to Ayodhya"].map(
              (chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setAiQuery(chip)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium hidden sm:inline-block"
                >
                  {chip}
                </button>
              )
            )}
            {aiQuery && (
              <button
                type="button"
                onClick={() => setAiQuery("")}
                className="px-2 py-1 rounded-lg text-slate-500 hover:text-slate-800"
              >
                <Search className="w-3.5 h-3.5 inline mr-1" />
                Reset
              </button>
            )}
          </div>
        </div>

        <Collapsible
          title="Route Filters & Verified Fleet Directory"
          badge={`${vehicles.filter((v) => v.is_available).length} ready`}
        >
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <input
              value={filterOrigin}
              onChange={(e) => setFilterOrigin(e.target.value)}
              placeholder="Origin City"
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            <input
              value={filterDest}
              onChange={(e) => setFilterDest(e.target.value)}
              placeholder="Destination City"
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyOpen}
                onChange={(e) => setOnlyOpen(e.target.checked)}
              />
              Open Loads Only
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {vehicles
              .filter((v) => v.is_available)
              .map((v) => {
                const owner = orgMap.get(v.owner_org_id);
                return (
                  <div
                    key={v.id}
                    className="text-xs border border-slate-200 rounded-lg p-2.5 bg-slate-50"
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-800">
                      <span>{owner?.company_name ?? "Verified Fleet"}</span>
                      <BadgeCheck className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {v.vehicle_type} · {v.capacity_mt} MT ·{" "}
                      {v.current_location}
                    </div>
                  </div>
                );
              })}
          </div>
        </Collapsible>
      </div>

      {/* Clean Load List */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm divide-y divide-slate-100">
        {filteredLoads.map((load) => {
          const shipper = orgMap.get(load.shipper_org_id);
          const loadBids = bids.filter((b) => b.load_id === load.id);
          const linkedTrip = tripByLoadId.get(load.id);
          const isOpen = load.status === "open" || load.status === "bidding";

          const menuItems: MenuItem[] = [];
          if (isOpen && isSupplyRole) {
            menuItems.push({
              label: "Place / Counter Bid",
              onClick: () => openBidDrawer(load),
              tone: "primary",
            });
          }
          if (loadBids.length > 0) {
            menuItems.push({
              label: `Inspect Bids (${loadBids.length})`,
              onClick: () => setInspectLoad(load),
            });
          }
          if (linkedTrip) {
            menuItems.push({
              label: `Track Trip (${linkedTrip.status.replace("_", " ")})`,
              onClick: onOpenTripVault,
              tone: "primary",
            });
          }

          return (
            <div
              key={load.id}
              onClick={() =>
                linkedTrip ? onOpenTripVault() : setInspectLoad(load)
              }
              className="p-4 hover:bg-slate-50/80 transition cursor-pointer flex flex-wrap items-center justify-between gap-4"
            >
              <div className="min-w-[240px] flex-1">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <span>{load.origin}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  <span>{load.destination}</span>
                  <span className="inline-flex items-center gap-1.5 ml-2 text-[11px] font-medium text-slate-600">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        linkedTrip
                          ? "bg-emerald-500"
                          : loadBids.length > 0
                            ? "bg-amber-500"
                            : "bg-slate-400"
                      }`}
                    />
                    {linkedTrip
                      ? `Trip: ${linkedTrip.status.replace("_", " ")}`
                      : loadBids.length > 0
                        ? `${loadBids.length} Bid${loadBids.length > 1 ? "s" : ""}`
                        : "Open"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {shipper?.company_name} · {load.vehicle_type} ·{" "}
                  {load.capacity_mt} MT · {load.distance_km} km
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-sm font-bold text-slate-900 tabular-nums">
                    {formatINR(load.indicative_rate)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {load.payment_term === "spot_80_20"
                      ? "Spot 80/20"
                      : "30–45d Credit"}
                  </div>
                </div>
                <ActionMenu compact items={menuItems} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Drawers */}
      <Drawer
        open={postDrawerOpen}
        onClose={() => setPostDrawerOpen(false)}
        title="Post Spot Load"
        subtitle="Publish a verified shipper requirement to the marketplace"
      >
        <form onSubmit={handlePostLoad} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">From</span>
              <input
                required
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">To</span>
              <input
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              Vehicle Type
            </span>
            <select
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option>16-Wheeler Multi-Axle</option>
              <option>14-Wheeler Single-Axle</option>
              <option>Container 32ft</option>
              <option>10-Wheeler</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                Capacity (MT)
              </span>
              <select
                value={capacityMt}
                onChange={(e) => setCapacityMt(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value={15}>15 MT</option>
                <option value={25}>25 MT</option>
                <option value={30}>30 MT</option>
                <option value={40}>40 MT</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                Indicative Freight (₹)
              </span>
              <input
                type="number"
                value={indicativeRate}
                onChange={(e) => setIndicativeRate(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                Distance (km)
              </span>
              <input
                type="number"
                value={distanceKm}
                onChange={(e) => setDistanceKm(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                Terrain
              </span>
              <select
                value={terrainType}
                onChange={(e) => setTerrainType(e.target.value as TerrainType)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="highway">Highway</option>
                <option value="mixed">Mixed</option>
                <option value="ghat_hilly">Ghat / Hilly</option>
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              Payment Term
            </span>
            <select
              value={paymentTerm}
              onChange={(e) =>
                setPaymentTerm(
                  e.target.value as "spot_80_20" | "credit_30_45"
                )
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="spot_80_20">Spot (80% Advance in 2–3 hrs)</option>
              <option value="credit_30_45">
                Enterprise 30–45 Day Credit (Aggregator-Bridged)
              </option>
            </select>
          </label>
          <button
            type="submit"
            disabled={posting}
            className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-50"
          >
            {posting ? "Publishing..." : "Publish Load"}
          </button>
        </form>
      </Drawer>

      <Drawer
        open={Boolean(bidLoad)}
        onClose={() => setBidLoad(null)}
        title="Submit Freight Bid"
        subtitle={
          bidLoad ? `${bidLoad.origin} → ${bidLoad.destination}` : undefined
        }
      >
        {bidLoad && (
          <form onSubmit={handleSubmitBid} className="space-y-4 text-sm">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
              Indicative Rate:{" "}
              <span className="font-bold text-slate-900">
                {formatINR(bidLoad.indicative_rate)}
              </span>{" "}
              · {bidLoad.vehicle_type} ({bidLoad.capacity_mt} MT)
            </div>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                Your Bid Amount (₹)
              </span>
              <input
                type="number"
                required
                value={bidAmount}
                onChange={(e) => setBidAmount(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer p-3 rounded-lg border border-slate-200">
              <input
                type="checkbox"
                checked={bidDryRun}
                onChange={(e) => setBidDryRun(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong>Add +₹10,000 Non-Hub Dry-Run Buffer (125 km)</strong>
                <span className="block text-slate-500 mt-0.5">
                  Use when unloading at a low-return-load hub.
                </span>
              </span>
            </label>
            <button
              type="submit"
              disabled={submittingBid}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-600 text-white font-semibold hover:bg-amber-700 disabled:opacity-50"
            >
              <Gavel className="w-4 h-4" />
              {submittingBid ? "Submitting..." : "Submit Bid"}
            </button>
          </form>
        )}
      </Drawer>

      <Drawer
        open={Boolean(inspectLoad)}
        onClose={() => setInspectLoad(null)}
        title="Bids & Award Inspector"
        subtitle={
          inspectLoad
            ? `${inspectLoad.origin} → ${inspectLoad.destination}`
            : undefined
        }
      >
        {inspectLoad && (
          <div className="space-y-3">
            {bids.filter((b) => b.load_id === inspectLoad.id).length === 0 ? (
              <div className="text-sm text-slate-500 space-y-3">
                <p>No bids submitted yet for this load.</p>
                {isSupplyRole && (
                  <button
                    onClick={() => {
                      const target = inspectLoad;
                      setInspectLoad(null);
                      openBidDrawer(target);
                    }}
                    className="w-full py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
                  >
                    Place First Bid
                  </button>
                )}
              </div>
            ) : (
              bids
                .filter((b) => b.load_id === inspectLoad.id)
                .map((bid) => {
                  const sup = orgMap.get(bid.supplier_org_id);
                  const canApprove =
                    bid.status === "pending" &&
                    (inspectLoad.status === "open" ||
                      inspectLoad.status === "bidding") &&
                    isDemandRole;
                  return (
                    <div
                      key={bid.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-slate-900">
                          {sup?.company_name ?? "Transporter"}
                        </span>
                        <span className="font-bold text-slate-900">
                          {formatINR(bid.bid_amount)}
                        </span>
                      </div>
                      {bid.notes && (
                        <p className="text-xs text-slate-500">{bid.notes}</p>
                      )}
                      {canApprove ? (
                        <button
                          onClick={() => handleApproveBid(inspectLoad, bid)}
                          className="w-full py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                        >
                          Approve &amp; Propagate to Trip Vault
                        </button>
                      ) : (
                        <div className="text-xs font-semibold text-emerald-700 capitalize">
                          Status: {bid.status}
                        </div>
                      )}
                    </div>
                  );
                })
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
