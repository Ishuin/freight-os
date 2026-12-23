"use client";

import { useMemo, useState } from "react";
import { Fuel, Plus, Truck, CheckCircle2, AlertTriangle } from "lucide-react";
import {
  supabase,
  type Organization,
  type TerrainType,
  type Vehicle,
} from "@/lib/supabase";
import { calculateTripProfitability, formatINR } from "@/lib/logistics";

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
  // Calculator state
  const [distanceKm, setDistanceKm] = useState(1420);
  const [dryRunKm, setDryRunKm] = useState(0);
  const [mileageKmpl, setMileageKmpl] = useState(3.4);
  const [fuelPrice, setFuelPrice] = useState(94);
  const [terrainType, setTerrainType] = useState<TerrainType>("mixed");
  const [offeredFreight, setOfferedFreight] = useState(95000);

  // New vehicle form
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
    onNotify("Vehicle & driver registered to fleet.");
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Trip Profitability & Fuel Calculator */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Fuel className="w-5 h-5 text-amber-600" />
          <h2 className="text-lg font-semibold text-slate-900">
            Trip Profitability & Fuel Calculator
          </h2>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          Evaluate fuel cost, terrain impact, en-route diesel stops, and non-hub
          dry-run buffer before placing a bid.
        </p>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              Route Distance (km)
            </span>
            <input
              type="number"
              value={distanceKm}
              onChange={(e) => setDistanceKm(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              Dry-Run Buffer (km)
            </span>
            <input
              type="number"
              value={dryRunKm}
              onChange={(e) => setDryRunKm(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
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
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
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
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              Road / Terrain Type
            </span>
            <select
              value={terrainType}
              onChange={(e) => setTerrainType(e.target.value as TerrainType)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900 bg-white"
            >
              <option value="highway">Highway (1.0x)</option>
              <option value="mixed">Mixed State/NH (1.12x)</option>
              <option value="ghat_hilly">Ghat / Hilly (1.28x)</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              Offered Freight (₹)
            </span>
            <input
              type="number"
              value={offeredFreight}
              onChange={(e) => setOfferedFreight(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
            />
          </label>
        </div>

        <div className="mt-5 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">Total Distance (incl. dry-run)</span>
            <span className="font-medium text-slate-900">
              {calc.totalDistanceKm} km ({calc.estimatedFuelStops} fuel stops)
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">
              Fuel Required ({calc.effectiveMileageKmpl} km/L eff.)
            </span>
            <span className="font-medium text-slate-900">
              {calc.fuelRequiredLiters} L → {formatINR(calc.fuelCost)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Est. Tolls + Driver Allowance</span>
            <span className="font-medium text-slate-900">
              {formatINR(calc.tollEstimate + calc.driverAllowance)}
            </span>
          </div>
          <div className="border-t border-slate-200 pt-2 flex justify-between items-center">
            <span className="font-semibold text-slate-800">Net Est. Margin</span>
            <span
              className={`text-base font-bold ${
                calc.netMargin >= 0 ? "text-emerald-700" : "text-rose-600"
              }`}
            >
              {formatINR(calc.netMargin)} ({calc.marginPercent}%)
            </span>
          </div>
          <div className="pt-1">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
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
              Verdict: {calc.verdict}
            </span>
          </div>
        </div>
      </section>

      {/* Right: Fleet & Driver Registry */}
      <section className="lg:col-span-7 space-y-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-slate-700" />
              <h2 className="text-lg font-semibold text-slate-900">
                Registered Fleet & Drivers ({vehicles.length})
              </h2>
            </div>
          </div>

          <div className="space-y-3">
            {vehicles.map((v) => {
              const owner = orgMap.get(v.owner_org_id);
              return (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 rounded-lg p-3 hover:bg-slate-50"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-sm text-slate-900">
                        {v.rc_number}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {v.vehicle_type} · {v.capacity_mt} MT
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Owner: {owner?.company_name ?? "Fleet"} · Driver:{" "}
                      {v.driver_name} ({v.driver_phone}) · Base:{" "}
                      {v.current_location} · {v.mileage_kmpl} km/L
                    </p>
                  </div>
                  <button
                    onClick={() => toggleAvailability(v)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                      v.is_available
                        ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                        : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                    }`}
                  >
                    {v.is_available ? "Available" : "On Trip"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Add Vehicle Form */}
        <form
          onSubmit={handleAddVehicle}
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm"
        >
          <div className="flex items-center gap-2 mb-3">
            <Plus className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Register New Truck & Driver
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <input
              required
              placeholder="RC (e.g. MH-04-AB-1234)"
              value={rcNumber}
              onChange={(e) => setRcNumber(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5"
            />
            <select
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
              className="rounded-lg border border-slate-300 px-2 py-1.5 bg-white"
            >
              <option>16-Wheeler Multi-Axle</option>
              <option>14-Wheeler Single-Axle</option>
              <option>Container 32ft</option>
              <option>10-Wheeler</option>
            </select>
            <input
              type="number"
              placeholder="Capacity (MT)"
              value={capacityMt}
              onChange={(e) => setCapacityMt(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-1.5"
            />
            <input
              type="number"
              step="0.1"
              placeholder="Mileage (km/L)"
              value={vMileage}
              onChange={(e) => setVMileage(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-1.5"
            />
            <input
              required
              placeholder="Driver Name"
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5"
            />
            <input
              placeholder="Driver Phone"
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5"
            />
            <input
              placeholder="DL Number"
              value={driverLicense}
              onChange={(e) => setDriverLicense(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5"
            />
            <input
              placeholder="Current City"
              value={currentLocation}
              onChange={(e) => setCurrentLocation(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="mt-3 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Add Vehicle to Fleet"}
          </button>
        </form>
      </section>
    </div>
  );
}
