"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  IndianRupee,
  Truck,
} from "lucide-react";
import {
  supabase,
  type Load,
  type Organization,
  type SettlementLedger,
  type Trip,
} from "@/lib/supabase";
import {
  calculateSettlementBreakdown,
  formatINR,
  generateDocCode,
} from "@/lib/logistics";
import {
  Drawer,
  ModuleHeader,
  PropagationStepper,
} from "./ui/Primitives";
import { CorridorMapAnimation } from "./ui/ModuleAnimations";

interface Props {
  trips: Trip[];
  loads: Load[];
  ledgers: SettlementLedger[];
  organizations: Organization[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function TripLedgerModule({
  trips,
  loads,
  ledgers,
  organizations,
  onRefresh,
  onNotify,
}: Props) {
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [focusedTripId, setFocusedTripId] = useState<string | null>(
    trips[0]?.id ?? null
  );
  const [lrInput, setLrInput] = useState("");
  const [ewayInput, setEwayInput] = useState("");
  const [deductionAmt, setDeductionAmt] = useState(0);
  const [deductionNotes, setDeductionNotes] = useState("");

  const orgMap = useMemo(
    () => new Map(organizations.map((o) => [o.id, o])),
    [organizations]
  );
  const loadMap = useMemo(
    () => new Map(loads.map((l) => [l.id, l])),
    [loads]
  );
  const ledgerByTrip = useMemo(
    () => new Map(ledgers.map((l) => [l.trip_id, l])),
    [ledgers]
  );

  const selectedTrip = trips.find((t) => t.id === selectedTripId) ?? null;
  const selectedLedger = selectedTrip
    ? ledgerByTrip.get(selectedTrip.id) ?? null
    : null;
  const selectedLoad = selectedTrip
    ? loadMap.get(selectedTrip.load_id) ?? null
    : null;

  const mapTrip =
    trips.find((t) => t.id === (selectedTripId ?? focusedTripId)) ?? trips[0];
  const mapLoad = mapTrip ? loadMap.get(mapTrip.load_id) : null;

  const totals = useMemo(() => {
    return ledgers.reduce(
      (acc, l) => {
        acc.gross += l.gross_freight;
        acc.advPaid += l.advance_80_paid ? l.advance_80_amount : 0;
        acc.deductions += l.deductions;
        acc.netToFleet += l.net_to_fleet;
        acc.platformFees += l.platform_fee_amount;
        return acc;
      },
      { gross: 0, advPaid: 0, deductions: 0, netToFleet: 0, platformFees: 0 }
    );
  }, [ledgers]);

  function openTripDrawer(trip: Trip) {
    setLrInput("");
    setEwayInput("");
    setDeductionAmt(0);
    setDeductionNotes("");
    setFocusedTripId(trip.id);
    setSelectedTripId(trip.id);
  }

  async function handleUploadDispatchDocs(trip: Trip) {
    const lr = lrInput.trim() || generateDocCode("LR-2026", 4);
    const eway = ewayInput.trim() || generateDocCode("EWB", 10);

    const { error } = await supabase
      .from("trips")
      .update({
        lr_number: lr,
        lr_uploaded: true,
        eway_bill_number: eway,
        eway_bill_uploaded: true,
        status: "loaded",
      })
      .eq("id", trip.id);

    if (error) {
      onNotify(`Upload error: ${error.message}`);
      return;
    }
    onNotify(`LR (${lr}) & E-Way (${eway}) uploaded → Stage: Loaded.`);
    await onRefresh();
  }

  async function handlePayAdvance80(trip: Trip, ledger: SettlementLedger) {
    await supabase
      .from("settlement_ledger")
      .update({
        advance_80_paid: true,
        advance_paid_at: new Date().toISOString(),
      })
      .eq("id", ledger.id);

    await supabase
      .from("trips")
      .update({ status: "in_transit" })
      .eq("id", trip.id);

    onNotify(
      `80% Advance (${formatINR(ledger.advance_80_amount)}) disbursed → Stage: In Transit.`
    );
    await onRefresh();
  }

  async function handleUploadPod(trip: Trip, ledger: SettlementLedger) {
    const breakdown = calculateSettlementBreakdown({
      grossFreight: ledger.gross_freight,
      shortageDeduction: deductionAmt,
      isAggregatorBridged: Boolean(trip.aggregator_org_id),
      aggregatorMarginPct: ledger.aggregator_margin_pct,
    });

    await supabase
      .from("trips")
      .update({
        pod_front_uploaded: true,
        pod_back_uploaded: true,
        shortage_notes: deductionNotes || "Clean POD — no shortages",
        shortage_deduction: deductionAmt,
        status: "delivered",
      })
      .eq("id", trip.id);

    await supabase
      .from("settlement_ledger")
      .update({
        deductions: breakdown.deductions,
        balance_20_amount: breakdown.balance20Amount,
        net_to_fleet: breakdown.netToFleet,
      })
      .eq("id", ledger.id);

    onNotify("POD (Front & Back) uploaded → Stage: Delivered.");
    await onRefresh();
  }

  async function handleSettleBalance20(trip: Trip, ledger: SettlementLedger) {
    await supabase
      .from("settlement_ledger")
      .update({
        balance_20_paid: true,
        balance_paid_at: new Date().toISOString(),
      })
      .eq("id", ledger.id);

    await supabase
      .from("trips")
      .update({ status: "settled" })
      .eq("id", trip.id);

    onNotify(
      `20% POD Balance (${formatINR(ledger.balance_20_amount)}) settled → Stage: Settled.`
    );
    await onRefresh();
  }

  function exportCsv() {
    const rows = [
      [
        "Trip ID",
        "Route",
        "Gross Freight",
        "80% Advance",
        "Advance Paid",
        "Deductions",
        "20% Balance",
        "Balance Paid",
        "Aggregator Margin",
        "Platform Fee",
        "Net to Fleet",
      ],
      ...trips.map((t) => {
        const l = ledgerByTrip.get(t.id);
        const load = loadMap.get(t.load_id);
        return [
          t.id,
          load ? `${load.origin} -> ${load.destination}` : "Contract Lane",
          l?.gross_freight ?? 0,
          l?.advance_80_amount ?? 0,
          l?.advance_80_paid ? "Yes" : "No",
          l?.deductions ?? 0,
          l?.balance_20_amount ?? 0,
          l?.balance_20_paid ? "Yes" : "No",
          l?.aggregator_margin_amount ?? 0,
          l?.platform_fee_amount ?? 0,
          l?.net_to_fleet ?? 0,
        ];
      }),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "freightos-monthly-pnl-ledger.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <ModuleHeader
        pillar="Module A · Execution & Settlement"
        title="Trip Propagation Vault & Monthly P&L"
        purpose="Track live inter-city corridor progression and click any trip to advance its 5-stage settlement lifecycle."
        primaryAction={
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50 shadow-sm"
          >
            <Download className="w-4 h-4" />
            Export P&amp;L (CSV)
          </button>
        }
      />

      {/* Zoomed-Out Corridor Map Animation */}
      {mapTrip && (
        <CorridorMapAnimation
          origin={mapLoad?.origin ?? "Origin Hub"}
          destination={mapLoad?.destination ?? "Destination"}
          status={mapTrip.status}
        />
      )}

      {/* Sleek Unified P&L Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-white border border-slate-200 rounded-xl shadow-sm mb-6">
        <div className="p-3.5">
          <div className="text-[11px] text-slate-500">Gross Freight</div>
          <div className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">
            {formatINR(totals.gross)}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-slate-500">80% Advances Paid</div>
          <div className="text-base font-bold text-emerald-700 mt-0.5 tabular-nums">
            {formatINR(totals.advPaid)}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-slate-500">POD Deductions</div>
          <div className="text-base font-bold text-rose-600 mt-0.5 tabular-nums">
            {formatINR(totals.deductions)}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-slate-500">Net to Fleet</div>
          <div className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">
            {formatINR(totals.netToFleet)}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-slate-500">Bridge Fees</div>
          <div className="text-base font-bold text-amber-700 mt-0.5 tabular-nums">
            {formatINR(totals.platformFees)}
          </div>
        </div>
      </div>

      {/* Interactive Trip Cards */}
      <div className="space-y-3">
        {trips.map((trip) => {
          const load = loadMap.get(trip.load_id);
          const shipper = orgMap.get(trip.shipper_org_id);
          const supplier = orgMap.get(trip.supplier_org_id);
          const aggregator = trip.aggregator_org_id
            ? orgMap.get(trip.aggregator_org_id)
            : null;
          const ledger = ledgerByTrip.get(trip.id);

          return (
            <div
              key={trip.id}
              onMouseEnter={() => setFocusedTripId(trip.id)}
              onClick={() => openTripDrawer(trip)}
              className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:border-amber-400 transition cursor-pointer space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Truck className="w-4 h-4 text-slate-700" />
                    <span className="font-bold text-sm text-slate-900">
                      {load
                        ? `${load.origin} → ${load.destination}`
                        : "Contracted Trip"}
                    </span>
                    {aggregator && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800">
                        Credit-Bridged ({aggregator.company_name})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {shipper?.company_name} → {supplier?.company_name} ·{" "}
                    <span className="font-mono">{trip.rc_number}</span>
                  </p>
                </div>

                {ledger && (
                  <div className="text-right">
                    <div className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatINR(ledger.gross_freight)}
                    </div>
                    <div className="text-[11px] text-amber-700 font-medium">
                      Manage stage →
                    </div>
                  </div>
                )}
              </div>

              <PropagationStepper currentStatus={trip.status} />
            </div>
          );
        })}
      </div>

      {/* Trip Propagation Inspector Drawer */}
      <Drawer
        open={Boolean(selectedTrip)}
        onClose={() => setSelectedTripId(null)}
        title={
          selectedLoad
            ? `${selectedLoad.origin} → ${selectedLoad.destination}`
            : "Trip Propagation"
        }
        subtitle={
          selectedTrip
            ? `Vehicle: ${selectedTrip.rc_number} · Driver: ${selectedTrip.driver_name}`
            : undefined
        }
      >
        {selectedTrip && (
          <div className="space-y-5 text-sm">
            <PropagationStepper currentStatus={selectedTrip.status} />

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-xs">
              <div className="font-semibold text-slate-700">Document Vault</div>
              <div className="flex justify-between">
                <span className="text-slate-500 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" /> Lorry Receipt (LR)
                </span>
                <span className="font-mono font-medium text-slate-900">
                  {selectedTrip.lr_number ?? "Pending"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" /> E-Way Bill
                </span>
                <span className="font-mono font-medium text-slate-900">
                  {selectedTrip.eway_bill_number ?? "Pending"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> POD (Front &amp; Back)
                </span>
                <span className="font-medium text-slate-900">
                  {selectedTrip.pod_front_uploaded ? "Uploaded ✓" : "Pending"}
                </span>
              </div>
            </div>

            {selectedLedger && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-xs">
                <div className="font-semibold text-slate-700 mb-1">
                  Settlement Breakdown
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Gross Freight</span>
                  <span className="font-semibold">
                    {formatINR(selectedLedger.gross_freight)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">80% Dispatch Advance</span>
                  <span className="font-semibold text-emerald-700">
                    {formatINR(selectedLedger.advance_80_amount)} (
                    {selectedLedger.advance_80_paid ? "Paid" : "Due"})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Shortage Deductions</span>
                  <span className="font-semibold text-rose-600">
                    -{formatINR(selectedLedger.deductions)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">20% POD Balance</span>
                  <span className="font-semibold">
                    {formatINR(selectedLedger.balance_20_amount)} (
                    {selectedLedger.balance_20_paid ? "Settled" : "Due"})
                  </span>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Next Required Action
              </div>

              {selectedTrip.status === "allotted" && (
                <div className="space-y-2.5">
                  <input
                    placeholder="LR Number (auto-generated if blank)"
                    value={lrInput}
                    onChange={(e) => setLrInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="E-Way Bill No (auto-generated if blank)"
                    value={ewayInput}
                    onChange={(e) => setEwayInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    onClick={() => handleUploadDispatchDocs(selectedTrip)}
                    className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    Upload LR &amp; E-Way Bill → Move to Loaded
                  </button>
                </div>
              )}

              {selectedTrip.status === "loaded" &&
                selectedLedger &&
                !selectedLedger.advance_80_paid && (
                  <button
                    onClick={() =>
                      handlePayAdvance80(selectedTrip, selectedLedger)
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    <IndianRupee className="w-4 h-4" />
                    Disburse 80% Advance (
                    {formatINR(selectedLedger.advance_80_amount)}) → In Transit
                  </button>
                )}

              {selectedTrip.status === "in_transit" && selectedLedger && (
                <div className="space-y-2.5">
                  <input
                    type="number"
                    placeholder="Shortage Deduction (₹, 0 if clean)"
                    value={deductionAmt || ""}
                    onChange={(e) => setDeductionAmt(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="POD Back Notes (e.g. Clean / 2 boxes short)"
                    value={deductionNotes}
                    onChange={(e) => setDeductionNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    onClick={() => handleUploadPod(selectedTrip, selectedLedger)}
                    className="w-full py-2.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
                  >
                    Upload POD (Front &amp; Back) → Delivered
                  </button>
                </div>
              )}

              {selectedTrip.status === "delivered" &&
                selectedLedger &&
                !selectedLedger.balance_20_paid && (
                  <button
                    onClick={() =>
                      handleSettleBalance20(selectedTrip, selectedLedger)
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Settle 20% Balance (
                    {formatINR(selectedLedger.balance_20_amount)}) → Settled
                  </button>
                )}

              {selectedTrip.status === "settled" && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold text-center">
                  Trip Complete &amp; Reconciled in Monthly P&amp;L ✓
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
