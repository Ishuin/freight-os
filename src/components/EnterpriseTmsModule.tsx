"use client";

import { useMemo, useState } from "react";
import { Building2, Plus } from "lucide-react";
import {
  supabase,
  type Organization,
  type TmsContract,
  type Vehicle,
} from "@/lib/supabase";
import {
  calculateSettlementBreakdown,
  formatINR,
  generateDocCode,
} from "@/lib/logistics";
import { ActionMenu, Drawer, ModuleHeader } from "./ui/Primitives";
import { TmsControlTowerAnimation } from "./ui/ModuleAnimations";

interface Props {
  contracts: TmsContract[];
  organizations: Organization[];
  vehicles: Vehicle[];
  activeOrg: Organization;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenTripVault: () => void;
}

export function EnterpriseTmsModule({
  contracts,
  organizations,
  vehicles,
  activeOrg,
  onRefresh,
  onNotify,
  onOpenTripVault,
}: Props) {
  const isEnterpriseRole =
    activeOrg.role === "shipper" || activeOrg.role === "admin";

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [origin, setOrigin] = useState("Mumbai");
  const [destination, setDestination] = useState("Bengaluru");
  const [vehicleType, setVehicleType] = useState("16-Wheeler Multi-Axle");
  const [capacityMt, setCapacityMt] = useState(30);
  const [rate, setRate] = useState(62000);
  const [l1SupplierId, setL1SupplierId] = useState("");
  const [saving, setSaving] = useState(false);

  const orgMap = useMemo(
    () => new Map(organizations.map((o) => [o.id, o])),
    [organizations]
  );

  const fleetOrgs = useMemo(
    () => organizations.filter((o) => o.role === "fleet"),
    [organizations]
  );

  async function handleCreateContract(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const shipperId =
      activeOrg.role === "shipper"
        ? activeOrg.id
        : organizations.find((o) => o.role === "shipper")?.id ?? activeOrg.id;
    const supplierId = l1SupplierId || fleetOrgs[0]?.id || null;

    const { error } = await supabase.from("tms_contracts").insert({
      shipper_org_id: shipperId,
      lane_name: `${origin.trim()} → ${destination.trim()}`,
      origin: origin.trim(),
      destination: destination.trim(),
      l1_supplier_org_id: supplierId,
      contracted_rate: rate,
      vehicle_type: vehicleType,
      capacity_mt: capacityMt,
      auto_invoicing: true,
      eway_auto_gen: true,
      status: "active",
    });
    setSaving(false);
    if (error) {
      onNotify(`TMS contract error: ${error.message}`);
      return;
    }
    setDrawerOpen(false);
    onNotify(`Lane RFQ awarded: ${origin} → ${destination}`);
    await onRefresh();
  }

  async function handleAutoDispatch(contract: TmsContract) {
    const supplierId = contract.l1_supplier_org_id ?? fleetOrgs[0]?.id;
    if (!supplierId) return;

    const vehicle =
      vehicles.find((v) => v.owner_org_id === supplierId) ?? vehicles[0];
    const aggregator = organizations.find((o) => o.role === "aggregator");

    const { data: loadData, error: lErr } = await supabase
      .from("loads")
      .insert({
        shipper_org_id: contract.shipper_org_id,
        origin: contract.origin,
        destination: contract.destination,
        vehicle_type: contract.vehicle_type,
        capacity_mt: contract.capacity_mt,
        mode: "lane_rfq",
        indicative_rate: contract.contracted_rate,
        payment_term: "credit_30_45",
        lane_name: contract.lane_name,
        status: "awarded",
      })
      .select()
      .single();

    if (lErr || !loadData) {
      onNotify(`Dispatch failed: ${lErr?.message}`);
      return;
    }

    const lrNo = generateDocCode("LR-TMS", 4);
    const ewayNo = generateDocCode("EWB-TMS", 8);

    const { data: tripData, error: tErr } = await supabase
      .from("trips")
      .insert({
        load_id: loadData.id,
        shipper_org_id: contract.shipper_org_id,
        supplier_org_id: supplierId,
        aggregator_org_id: aggregator?.id ?? null,
        vehicle_id: vehicle?.id ?? null,
        rc_number: vehicle?.rc_number ?? "MH-04-TMS-01",
        driver_name: vehicle?.driver_name ?? "Contract Driver",
        driver_phone: vehicle?.driver_phone ?? "+91-9800000000",
        driver_license: vehicle?.driver_license ?? "DL-TMS",
        status: "loaded",
        lr_number: lrNo,
        lr_uploaded: true,
        eway_bill_number: ewayNo,
        eway_bill_uploaded: contract.eway_auto_gen,
      })
      .select()
      .single();

    if (tErr || !tripData) {
      onNotify(`Trip creation failed: ${tErr?.message}`);
      return;
    }

    const breakdown = calculateSettlementBreakdown({
      grossFreight: contract.contracted_rate,
      isAggregatorBridged: Boolean(aggregator),
      aggregatorMarginPct: 8,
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
      `TMS Auto-Dispatch complete: ${contract.lane_name} (${ewayNo} generated) → Trip Vault.`
    );
    await onRefresh();
    onOpenTripVault();
  }

  return (
    <div>
      <ModuleHeader
        pillar="Module B · Enterprise TMS (Licensed)"
        title="Lane RFQ Tendering & Automated Dispatch"
        purpose="Demand-only enterprise portal for contracted lanes, L1 transporter awards, automated E-Way bills, and one-click trip propagation."
        roleHint={isEnterpriseRole ? "Enterprise License Active" : "Shipper-Only Module (Preview)"}
        primaryAction={
          isEnterpriseRole ? (
            <button
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shadow-sm"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              Award Lane RFQ
            </button>
          ) : undefined
        }
      />

      {!isEnterpriseRole && (
        <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <strong>Role Notice:</strong> Enterprise TMS is licensed to{" "}
          <strong>Shipper / Demand</strong> organizations. Switch active
          persona to <em>Dabur India Ltd</em> or <em>Tata Consumer</em> in the
          header to award RFQs or trigger auto-dispatch.
        </div>
      )}

      <TmsControlTowerAnimation contractCount={contracts.length} />

      {/* Clean Lane Contracts Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-700" />
            <span className="text-sm font-semibold text-slate-900">
              Active Lane Contracts ({contracts.length})
            </span>
          </div>
          <span className="text-xs text-slate-500">
            Auto E-Way & Invoicing Enabled
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {contracts.map((c) => {
            const shipper = orgMap.get(c.shipper_org_id);
            const l1 = c.l1_supplier_org_id
              ? orgMap.get(c.l1_supplier_org_id)
              : null;

            return (
              <div
                key={c.id}
                className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50 transition"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">
                      {c.lane_name}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                      L1: {l1?.company_name ?? "Assigned"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {shipper?.company_name} · {c.vehicle_type} ({c.capacity_mt}{" "}
                    MT) · Auto-Invoice: {c.auto_invoicing ? "On" : "Off"} ·
                    Auto E-Way: {c.eway_auto_gen ? "On" : "Off"}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="font-bold text-sm text-slate-900 tabular-nums">
                      {formatINR(c.contracted_rate)}
                    </div>
                    <div className="text-[11px] text-slate-500">L1 Rate</div>
                  </div>
                  {isEnterpriseRole && (
                    <ActionMenu
                      items={[
                        {
                          label: "Auto-Dispatch & Generate E-Way",
                          onClick: () => handleAutoDispatch(c),
                          tone: "primary",
                        },
                      ]}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Drawer: Award New Lane RFQ */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Award New Lane RFQ"
        subtitle="Lock L1 contracted rate with automated e-way bill & invoicing"
      >
        <form onSubmit={handleCreateContract} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Origin City"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              required
              placeholder="Destination City"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
          >
            <option>16-Wheeler Multi-Axle</option>
            <option>14-Wheeler Single-Axle</option>
            <option>Container 32ft</option>
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              placeholder="Capacity (MT)"
              value={capacityMt}
              onChange={(e) => setCapacityMt(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              type="number"
              placeholder="L1 Rate (₹)"
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <select
            value={l1SupplierId}
            onChange={(e) => setL1SupplierId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
          >
            <option value="">Select L1 Verified Transporter...</option>
            {fleetOrgs.map((f) => (
              <option key={f.id} value={f.id}>
                {f.company_name} ({f.city})
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Publish & Award Lane Contract"}
          </button>
        </form>
      </Drawer>
    </div>
  );
}
