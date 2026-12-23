"use client";

import { useMemo, useState } from "react";
import { Plus, Truck } from "lucide-react";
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
import { FleetDrivingScene } from "./ui/ModuleAnimations";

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

  const [subView, setSubView] = useState<"studio" | "fleet">("studio");

  // Studio Telemetry State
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
    <div className="space-y-5">
      <ModuleHeader
        pillar="Module A · Fleet Utility"
        title="Fleet & Fuel Profitability Studio"
        purpose="Simulate rolling fuel & suspension economics across terrains before bidding, and manage your registered fleet."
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

      {/* Focused Sub-View Switcher */}
      <div className="inline-flex rounded-xl bg-slate-200/70 p-1 text-xs font-semibold">
        <button
          onClick={() => setSubView("studio")}
          className={`px-3.5 py-1.5 rounded-lg transition ${
            subView === "studio"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Profitability Studio
        </button>
        <button
          onClick={() => setSubView("fleet")}
          className={`px-3.5 py-1.5 rounded-lg transition ${
            subView === "fleet"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Registered Fleet ({vehicles.length})
        </button>
      </div>

      {subView === "studio" ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
          {/* Dynamic Truck Driving & Suspension Bounce Animation */}
          <FleetDrivingScene
            terrainType={terrainType}
            verdict={calc.verdict}
            marginPercent={calc.marginPercent}
          />

          {/* Unified Telemetry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 mb-6">
            <div className="p-3.5">
              <div className="text-[11px] text-slate-500">Net Est. Margin</div>
              <div
                className={`text-lg font-bold tabular-nums ${
                  calc.netMargin >= 0 ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {formatINR(calc.netMargin)}
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-[11px] text-slate-500">
                Fuel ({calc.fuelRequiredLiters} L)
              </div>
              <div className="text-lg font-bold text-slate-900 tabular-nums">
                {formatINR(calc.fuelCost)}
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-[11px] text-slate-500">Tolls &amp; Driver</div>
              <div className="text-lg font-bold text-slate-900 tabular-nums">
                {formatINR(calc.tollEstimate + calc.driverAllowance)}
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-[11px] text-slate-500">Distance &amp; Stops</div>
              <div className="text-lg font-bold text-slate-900 tabular-nums">
                {calc.totalDistanceKm} km · {calc.estimatedFuelStops} stops
              </div>
            </div>
          </div>

          {/* Interactive Sliders & Segmented Terrain Control */}
          <div className="space-y-5 mb-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-600">
                    Route Distance
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {distanceKm} km
                  </span>
                </div>
                <input
                  type="range"
                  min={150}
                  max={2800}
                  step={10}
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(Number(e.target.value))}
                  className="w-full accent-amber-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-600">
                    Offered Freight
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatINR(offeredFreight)}
                  </span>
                </div>
                <input
                  type="range"
                  min={15000}
                  max={250000}
                  step={1000}
                  value={offeredFreight}
                  onChange={(e) => setOfferedFreight(Number(e.target.value))}
                  className="w-full accent-amber-600 cursor-pointer"
                />
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-600 mb-2">
                Road &amp; Suspension Terrain
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "highway", label: "Highway (1.0x)" },
                    { id: "mixed", label: "Mixed NH (1.12x)" },
                    { id: "ghat_hilly", label: "Ghat / Hilly (1.28x)" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTerrainType(t.id)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                      terrainType === t.id
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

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
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Truck className="w-5 h-5 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Registered Fleet &amp; Drivers ({vehicles.length})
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
      )}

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
