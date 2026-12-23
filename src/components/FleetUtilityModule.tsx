"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Fuel,
  Plus,
  Truck,
} from "lucide-react";
import {
  supabase,
  type Organization,
  type TerrainType,
  type Vehicle,
} from "@/lib/supabase";
import { calculateTripProfitability, formatINR } from "@/lib/logistics";
import {
  ActionMenu,
  Collapsible,
  Drawer,
  ModuleHeader,
} from "./ui/Primitives";

interface Props {
  vehicles: Vehicle[];
  organizations: Organization[];
  activeOrg: Organization;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function FleetUtilityModule({
  vehicles,
  organizations,
  activeOrg,
  onRefresh,
  onNotify,
}: Props) {
  const isSupplyRole =
    activeOrg.role === "fleet" ||
    activeOrg.role === "aggregator" ||
    activeOrg.role === "admin";

  // Calculator state
  const [distanceKm, setDistanceKm] = useState(1420);
  const [dryRunKm, setDryRunKm] = useState(0);
  const [mileageKmpl, setMileageKmpl] = useState(3.4);
  const [fuelPrice, setFuelPrice] = useState(94);
  const [terrainType, setTerrainType] = useState<TerrainType>("mixed");
  const [offeredFreight, setOfferedFreight] = useState(95000);

  // Register Truck Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [rcNumber, setRcNumber] = useState("");
  const [vehicleType, setVehicleType] = useState("16-Wheeler Multi-Axle");
  const [capacityMt, setCapacityMt] = useState(30);
  const [vMileage, setVMileage] = useState(3.5);
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [driverLicense, setDriverLicense] = useState("");
  const [currentLocation, setCurrentLocation] = useState("Mumbai");
  const [saving, setSaving] = useState(false);

  const calc = useMemo(
    () =>
      calculateTripProfitability({
        distanceKm,
        dryRunKm,
        mileageKmpl,
        fuelPricePerLiter: fuelPrice,
        terrainType,
        offeredFreight,
      }),
    [distanceKm, dryRunKm, mileageKmpl, fuelPrice, terrainType, offeredFreight]
  );

  const orgMap = useMemo(
    () => new Map(organizations.map((o) => [o.id, o])),
    [organizations]
  );

  async function handleAddVehicle(e: React.FormEvent) {
    e.preventDefault();
    if (!rcNumber.trim() || !driverName.trim()) return;
    setSaving(true);
    const ownerOrg =
      activeOrg.role === "fleet" || activeOrg.role === "aggregator"
        ? activeOrg.id
        : organizations.find((o) => o.role === "fleet")?.id ?? activeOrg.id;

    const { error } = await supabase.from("vehicles").insert({
      owner_org_id: ownerOrg,
      rc_number: rcNumber.trim().toUpperCase(),
      vehicle_type: vehicleType,
      capacity_mt: capacityMt,
      mileage_kmpl: vMileage,
      driver_name: driverName.trim(),
      driver_phone: driverPhone.trim() || "+91-9800000000",
      driver_license: driverLicense.trim() || "MH01-20210001234",
      current_location: currentLocation.trim() || "Mumbai",
      is_available: true,
    });
    setSaving(false);

    if (error) {
      onNotify(`Error adding vehicle: ${error.message}`);
      return;
    }
    setRcNumber("");
    setDriverName("");
    setDriverPhone("");
    setDriverLicense("");
    setDrawerOpen(false);
    onNotify("Truck & driver registered.");
    await onRefresh();
  }

  async function toggleAvailability(v: Vehicle) {
    const { error } = await supabase
      .from("vehicles")
      .update({ is_available: !v.is_available })
      .eq("id", v.id);
    if (error) {
      onNotify(`Update failed: ${error.message}`);
      return;
    }
    onNotify(
      `${v.rc_number} marked ${!v.is_available ? "Available" : "On Trip"}`
    );
    await onRefresh();
  }

  return (
    <div>
      <ModuleHeader
        pillar="Module A · Fleet Utility"
        title="Fleet & Fuel Profitability Studio"
        purpose="Evaluate contract affordability (fuel, terrain, dry-run buffer) before bidding and manage your registered trucks & drivers."
        roleHint={isSupplyRole ? "Supply Workspace" : "Read-Only Preview"}
        primaryAction={
          isSupplyRole ? (
            <button
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shadow-sm"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              Register Truck
            </button>
          ) : undefined
        }
      />

      {/* Interactive Profitability Studio */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Fuel className="w-5 h-5 text-amber-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Interactive Route Affordability Estimator
            </h2>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
              calc.verdict === "Affordable"
                ? "bg-emerald-100 text-emerald-800"
                : calc.verdict === "Tight Margin"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-rose-100 text-rose-800"
            }`}
          >
            {calc.verdict === "Affordable" ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5" />
            )}
            {calc.verdict} ({calc.marginPercent}% Margin)
          </span>
        </div>

        {/* Visual KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
            <div className="text-[11px] text-slate-500">Net Est. Margin</div>
            <div
              className={`text-lg font-bold tabular-nums ${
                calc.netMargin >= 0 ? "text-emerald-700" : "text-rose-600"
              }`}
            >
              {formatINR(calc.netMargin)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
            <div className="text-[11px] text-slate-500">
              Fuel ({calc.fuelRequiredLiters} L)
            </div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">
              {formatINR(calc.fuelCost)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
            <div className="text-[11px] text-slate-500">Tolls & Driver</div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">
              {formatINR(calc.tollEstimate + calc.driverAllowance)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
            <div className="text-[11px] text-slate-500">
              Distance & Stops
            </div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">
              {calc.totalDistanceKm} km · {calc.estimatedFuelStops} stops
            </div>
          </div>
        </div>

        {/* Primary Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm mb-3">
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              Route Distance (km)
            </span>
            <input
              type="number"
              value={distanceKm}
              onChange={(e) => setDistanceKm(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              Offered Freight (₹)
            </span>
            <input
              type="number"
              value={offeredFreight}
              onChange={(e) => setOfferedFreight(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              Road / Terrain
            </span>
            <select
              value={terrainType}
              onChange={(e) => setTerrainType(e.target.value as TerrainType)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
            >
              <option value="highway">Highway (1.0x)</option>
              <option value="mixed">Mixed State/NH (1.12x)</option>
              <option value="ghat_hilly">Ghat / Hilly (1.28x)</option>
            </select>
          </label>
        </div>

        {/* Collapsible Secondary Assumptions */}
        <Collapsible title="Advanced Fuel & Non-Hub Dry-Run Assumptions">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                Non-Hub Dry-Run Buffer (km)
              </span>
              <input
                type="number"
                value={dryRunKm}
                onChange={(e) => setDryRunKm(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                Truck Mileage (km/L)
              </span>
              <input
                type="number"
                step="0.1"
                value={mileageKmpl}
                onChange={(e) => setMileageKmpl(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                Diesel Price (₹/L)
              </span>
              <input
                type="number"
                value={fuelPrice}
                onChange={(e) => setFuelPrice(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
          </div>
        </Collapsible>
      </div>

      {/* Registered Fleet List */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Truck className="w-5 h-5 text-slate-700" />
          <h2 className="text-base font-semibold text-slate-900">
            Registered Fleet & Drivers ({vehicles.length})
          </h2>
        </div>

        <div className="divide-y divide-slate-100">
          {vehicles.map((v) => {
            const owner = orgMap.get(v.owner_org_id);
            return (
              <div
                key={v.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-sm text-slate-900">
                      {v.rc_number}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {v.vehicle_type} · {v.capacity_mt} MT
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        v.is_available
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {v.is_available ? "Available" : "On Trip"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {owner?.company_name} · Driver: {v.driver_name} (
                    {v.driver_phone}) · Base: {v.current_location} ·{" "}
                    {v.mileage_kmpl} km/L
                  </p>
                </div>

                {isSupplyRole && (
                  <ActionMenu
                    compact
                    items={[
                      {
                        label: v.is_available
                          ? "Mark as On Trip"
                          : "Mark as Available",
                        onClick: () => toggleAvailability(v),
                      },
                    ]}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Slide-Over Drawer: Register Truck */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Register Truck & Driver"
        subtitle="Add a verified vehicle to your active supply fleet"
      >
        <form onSubmit={handleAddVehicle} className="space-y-3 text-sm">
          <input
            required
            placeholder="RC Number (e.g. MH-04-AB-1234)"
            value={rcNumber}
            onChange={(e) => setRcNumber(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
          >
            <option>16-Wheeler Multi-Axle</option>
            <option>14-Wheeler Single-Axle</option>
            <option>Container 32ft</option>
            <option>10-Wheeler</option>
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
              step="0.1"
              placeholder="Mileage (km/L)"
              value={vMileage}
              onChange={(e) => setVMileage(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <input
            required
            placeholder="Driver Name"
            value={driverName}
            onChange={(e) => setDriverName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              placeholder="Driver Phone"
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              placeholder="DL Number"
              value={driverLicense}
              onChange={(e) => setDriverLicense(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <input
            placeholder="Current Hub City"
            value={currentLocation}
            onChange={(e) => setCurrentLocation(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Registering..." : "Save Vehicle"}
          </button>
        </form>
      </Drawer>
    </div>
  );
}
