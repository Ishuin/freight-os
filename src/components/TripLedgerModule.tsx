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
  const [lrInputs, setLrInputs] = useState<Record<string, string>>({});
  const [ewayInputs, setEwayInputs] = useState<Record<string, string>>({});
  const [deductionInputs, setDeductionInputs] = useState<
    Record<string, { amount: number; notes: string }>
  >({});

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

  async function handleUploadDispatchDocs(trip: Trip) {
    const lr = lrInputs[trip.id]?.trim() || generateDocCode("LR-2026", 4);
    const eway = ewayInputs[trip.id]?.trim() || generateDocCode("EWB", 10);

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
    onNotify(`LR (${lr}) & E-Way Bill (${eway}) uploaded.`);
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
      `80% Advance (${formatINR(ledger.advance_80_amount)}) disbursed. Trip In-Transit.`
    );
    await onRefresh();
  }

  async function handleUploadPod(trip: Trip, ledger: SettlementLedger) {
    const ded = deductionInputs[trip.id] ?? { amount: 0, notes: "" };
    const breakdown = calculateSettlementBreakdown({
      grossFreight: ledger.gross_freight,
      shortageDeduction: ded.amount,
      isAggregatorBridged: Boolean(trip.aggregator_org_id),
      aggregatorMarginPct: ledger.aggregator_margin_pct,
    });

    await supabase
      .from("trips")
      .update({
        pod_front_uploaded: true,
        pod_back_uploaded: true,
        shortage_notes: ded.notes || "Clean POD — no shortages",
        shortage_deduction: ded.amount,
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

    onNotify("POD (Front & Back) uploaded and deductions reconciled.");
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
      `Final 20% POD Balance (${formatINR(ledger.balance_20_amount)}) settled.`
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
    <div className="space-y-6">
      {/* Monthly P&L KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Gross Freight</div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {formatINR(totals.gross)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">80% Advances Paid</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">
            {formatINR(totals.advPaid)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">POD Deductions</div>
          <div className="text-xl font-bold text-rose-600 mt-1">
            {formatINR(totals.deductions)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Net to Fleet</div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {formatINR(totals.netToFleet)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Bridge Fees</div>
            <div className="text-xl font-bold text-amber-700 mt-1">
              {formatINR(totals.platformFees)}
            </div>
          </div>
          <button
            onClick={exportCsv}
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
            title="Download Monthly P&L CSV"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Active Trips Vault */}
      <div className="space-y-4">
        {trips.map((trip) => {
          const load = loadMap.get(trip.load_id);
          const shipper = orgMap.get(trip.shipper_org_id);
          const supplier = orgMap.get(trip.supplier_org_id);
          const aggregator = trip.aggregator_org_id
            ? orgMap.get(trip.aggregator_org_id)
            : null;
          const ledger = ledgerByTrip.get(trip.id);
          const ded = deductionInputs[trip.id] ?? { amount: 0, notes: "" };

          return (
            <div
              key={trip.id}
              className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Truck className="w-4 h-4 text-slate-700" />
                    <span className="font-bold text-slate-900">
                      {load
                        ? `${load.origin} → ${load.destination}`
                        : "Contracted Trip"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-900 text-white uppercase">
                      {trip.status.replace("_", " ")}
                    </span>
                    {aggregator && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                        Credit Bridged by {aggregator.company_name}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Shipper: {shipper?.company_name} · Fleet:{" "}
                    {supplier?.company_name} · Truck:{" "}
                    <span className="font-mono">{trip.rc_number}</span> · Driver:{" "}
                    {trip.driver_name} ({trip.driver_phone})
                  </p>
                </div>

                {ledger && (
                  <div className="text-right text-xs">
                    <div className="text-sm font-bold text-slate-900">
                      Gross: {formatINR(ledger.gross_freight)}
                    </div>
                    <div className="text-slate-500">
                      80% Adv: {formatINR(ledger.advance_80_amount)} (
                      {ledger.advance_80_paid ? "Paid ✓" : "Pending"}) · 20%
                      Bal: {formatINR(ledger.balance_20_amount)} (
                      {ledger.balance_20_paid ? "Settled ✓" : "Pending"})
                    </div>
                  </div>
                )}
              </div>

              {/* Document Badges */}
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border ${
                    trip.lr_uploaded
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-slate-50 border-slate-200 text-slate-500"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  LR: {trip.lr_number ?? "Pending"}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border ${
                    trip.eway_bill_uploaded
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-slate-50 border-slate-200 text-slate-500"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  E-Way: {trip.eway_bill_number ?? "Pending"}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border ${
                    trip.pod_front_uploaded && trip.pod_back_uploaded
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-slate-50 border-slate-200 text-slate-500"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  POD (Front/Back):{" "}
                  {trip.pod_front_uploaded ? "Uploaded ✓" : "Pending"}
                </span>
              </div>

              {/* Step Actions */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs">
                {trip.status === "allotted" && (
                  <>
                    <input
                      placeholder="LR Number (auto if blank)"
                      value={lrInputs[trip.id] ?? ""}
                      onChange={(e) =>
                        setLrInputs((p) => ({ ...p, [trip.id]: e.target.value }))
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                    />
                    <input
                      placeholder="E-Way Bill No (auto if blank)"
                      value={ewayInputs[trip.id] ?? ""}
                      onChange={(e) =>
                        setEwayInputs((p) => ({
                          ...p,
                          [trip.id]: e.target.value,
                        }))
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                    />
                    <button
                      onClick={() => handleUploadDispatchDocs(trip)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800"
                    >
                      Upload LR & E-Way Bill
                    </button>
                  </>
                )}

                {trip.status === "loaded" && ledger && !ledger.advance_80_paid && (
                  <button
                    onClick={() => handlePayAdvance80(trip, ledger)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                  >
                    <IndianRupee className="w-3.5 h-3.5" /> Disburse 80% Advance (
                    {formatINR(ledger.advance_80_amount)})
                  </button>
                )}

                {trip.status === "in_transit" && ledger && (
                  <>
                    <input
                      type="number"
                      placeholder="Shortage Deduction (₹)"
                      value={ded.amount || ""}
                      onChange={(e) =>
                        setDeductionInputs((p) => ({
                          ...p,
                          [trip.id]: {
                            ...ded,
                            amount: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-40 rounded-lg border border-slate-300 px-2.5 py-1.5"
                    />
                    <input
                      placeholder="POD Back Notes (e.g. 2 boxes short)"
                      value={ded.notes}
                      onChange={(e) =>
                        setDeductionInputs((p) => ({
                          ...p,
                          [trip.id]: { ...ded, notes: e.target.value },
                        }))
                      }
                      className="w-56 rounded-lg border border-slate-300 px-2.5 py-1.5"
                    />
                    <button
                      onClick={() => handleUploadPod(trip, ledger)}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700"
                    >
                      Upload POD (Front & Back)
                    </button>
                  </>
                )}

                {trip.status === "delivered" &&
                  ledger &&
                  !ledger.balance_20_paid && (
                    <button
                      onClick={() => handleSettleBalance20(trip, ledger)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Settle 20% POD
                      Balance ({formatINR(ledger.balance_20_amount)})
                    </button>
                  )}

                {trip.status === "settled" && (
                  <span className="text-emerald-700 font-semibold">
                    Trip Closed & Reconciled in Monthly P&L ✓
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
