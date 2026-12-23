"use client";

import { useState } from "react";
import { ShieldCheck, ShieldAlert, UserPlus, Check, X } from "lucide-react";
import {
  supabase,
  type KycStatus,
  type Organization,
  type OrgRole,
} from "@/lib/supabase";

interface Props {
  organizations: Organization[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function KycAdminModule({
  organizations,
  onRefresh,
  onNotify,
}: Props) {
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [role, setRole] = useState<OrgRole>("fleet");
  const [pan, setPan] = useState("");
  const [tinGst, setTinGst] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function updateKyc(org: Organization, status: KycStatus) {
    const { error } = await supabase
      .from("organizations")
      .update({ kyc_status: status })
      .eq("id", org.id);
    if (error) {
      onNotify(`KYC update error: ${error.message}`);
      return;
    }
    onNotify(`${org.company_name} marked as ${status.toUpperCase()}.`);
    await onRefresh();
  }

  async function handleOnboard(e: React.FormEvent) {
    e.preventDefault();
    if (!companyName.trim() || !contactName.trim()) return;
    setSubmitting(true);
    const { error } = await supabase.from("organizations").insert({
      company_name: companyName.trim(),
      contact_name: contactName.trim(),
      role,
      kyc_status: "pending",
      pan: pan.trim().toUpperCase() || null,
      tin_gst: tinGst.trim().toUpperCase() || null,
      city: city.trim() || "Mumbai",
      phone: phone.trim() || "+91-9800000000",
      subscription_tier: role === "shipper" ? "tms_msme" : "free",
    });
    setSubmitting(false);

    if (error) {
      onNotify(`Onboarding error: ${error.message}`);
      return;
    }
    setCompanyName("");
    setContactName("");
    setPan("");
    setTinGst("");
    setCity("");
    setPhone("");
    onNotify("Organization submitted for KYC verification.");
    await onRefresh();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-semibold text-slate-900">
              Dual-Side KYC & Fraud Prevention Registry
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            {organizations.filter((o) => o.kyc_status === "verified").length} /{" "}
            {organizations.length} Verified
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2 pr-3">Company & Contact</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">PAN / GST</th>
                <th className="py-2 pr-3">Plan</th>
                <th className="py-2 pr-3">KYC Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {organizations.map((org) => (
                <tr key={org.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-slate-900">
                      {org.company_name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {org.contact_name} · {org.city ?? "India"}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 capitalize text-xs font-medium text-slate-700">
                    {org.role}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-xs text-slate-600">
                    <div>{org.pan ?? "—"}</div>
                    <div>{org.tin_gst ?? "—"}</div>
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-slate-600">
                    {org.subscription_tier}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                        org.kyc_status === "verified"
                          ? "bg-emerald-100 text-emerald-800"
                          : org.kyc_status === "pending"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {org.kyc_status === "verified" ? (
                        <ShieldCheck className="w-3 h-3" />
                      ) : (
                        <ShieldAlert className="w-3 h-3" />
                      )}
                      {org.kyc_status}
                    </span>
                  </td>
                  <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                    {org.kyc_status !== "verified" && (
                      <button
                        onClick={() => updateKyc(org, "verified")}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs hover:bg-emerald-700"
                      >
                        <Check className="w-3 h-3" /> Verify
                      </button>
                    )}
                    {org.kyc_status !== "rejected" && (
                      <button
                        onClick={() => updateKyc(org, "rejected")}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-100 text-rose-700 text-xs hover:bg-rose-200"
                      >
                        <X className="w-3 h-3" /> Reject
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Onboard New Organization */}
      <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 shadow-sm h-fit">
        <div className="flex items-center gap-2 mb-3">
          <UserPlus className="w-5 h-5 text-slate-700" />
          <h3 className="text-base font-semibold text-slate-900">
            Onboard Partner (KYC Queue)
          </h3>
        </div>
        <form onSubmit={handleOnboard} className="space-y-3 text-sm">
          <input
            required
            placeholder="Company / Fleet Name"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <input
            required
            placeholder="Contact Person"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as OrgRole)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
          >
            <option value="fleet">Fleet Owner (Supply)</option>
            <option value="shipper">Shipper / Enterprise (Demand)</option>
            <option value="aggregator">Aggregator / Financier (Bridge)</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="PAN Number"
              value={pan}
              onChange={(e) => setPan(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              placeholder="TIN / GSTIN"
              value={tinGst}
              onChange={(e) => setTinGst(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              placeholder="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Submit for KYC Verification"}
          </button>
        </form>
      </section>
    </div>
  );
}
