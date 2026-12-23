"use client";

import { useState } from "react";
import { ShieldAlert, ShieldCheck, UserPlus } from "lucide-react";
import {
  supabase,
  type KycStatus,
  type Organization,
  type OrgRole,
} from "@/lib/supabase";
import {
  ActionMenu,
  Drawer,
  ModuleHeader,
  type MenuItem,
} from "./ui/Primitives";
import { KycTrustScannerAnimation } from "./ui/ModuleAnimations";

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
  const [drawerOpen, setDrawerOpen] = useState(false);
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
    setDrawerOpen(false);
    onNotify("Organization submitted for KYC verification.");
    await onRefresh();
  }

  return (
    <div>
      <ModuleHeader
        pillar="Platform Trust · Verification"
        title="Dual-Side KYC & Partner Registry"
        purpose="Verify PAN, TIN/GST, and onboarding documents for shippers, fleet owners, and aggregators to eliminate fraud."
        roleHint={`${organizations.filter((o) => o.kyc_status === "verified").length}/${organizations.length} Verified`}
        primaryAction={
          <button
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shadow-sm"
          >
            <UserPlus className="w-4 h-4 text-amber-400" />
            Onboard Partner
          </button>
        }
      />

      <KycTrustScannerAnimation
        verifiedCount={
          organizations.filter((o) => o.kyc_status === "verified").length
        }
        totalCount={organizations.length}
      />

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 uppercase">
                <th className="py-3 px-4">Company & Contact</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">PAN / GST</th>
                <th className="py-3 px-4">Plan</th>
                <th className="py-3 px-4">KYC Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {organizations.map((org) => {
                const menuItems: MenuItem[] = [];
                if (org.kyc_status !== "verified") {
                  menuItems.push({
                    label: "Verify KYC ✓",
                    onClick: () => updateKyc(org, "verified"),
                    tone: "primary",
                  });
                }
                if (org.kyc_status !== "rejected") {
                  menuItems.push({
                    label: "Reject / Flag",
                    onClick: () => updateKyc(org, "rejected"),
                    tone: "danger",
                  });
                }

                return (
                  <tr key={org.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {org.company_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {org.contact_name} · {org.city ?? "India"}
                      </div>
                    </td>
                    <td className="py-3 px-4 capitalize text-xs font-medium text-slate-700">
                      {org.role}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      <div>{org.pan ?? "—"}</div>
                      <div>{org.tin_gst ?? "—"}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {org.subscription_tier}
                    </td>
                    <td className="py-3 px-4">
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
                    <td className="py-3 px-4 text-right">
                      <ActionMenu compact items={menuItems} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drawer: Onboard Partner */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Onboard New Partner"
        subtitle="Submit PAN & GST details for dual-side KYC verification"
      >
        <form onSubmit={handleOnboard} className="space-y-3.5 text-sm">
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
          <div className="grid grid-cols-2 gap-3">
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
          <div className="grid grid-cols-2 gap-3">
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
            className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Submit for KYC Verification"}
          </button>
        </form>
      </Drawer>
    </div>
  );
}
