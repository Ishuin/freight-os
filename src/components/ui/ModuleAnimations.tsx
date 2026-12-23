"use client";

import type { TerrainType } from "@/lib/supabase";

/**
 * 1. Marketplace Animation: Cargo loading onto truck bed + live hub-to-hub dispatch pulse.
 */
export function MarketplaceLoadingScene({
  activeLoadsCount,
  biddingCount,
}: {
  activeLoadsCount: number;
  biddingCount: number;
}) {
  return (
    <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-md">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
            Live Dispatch Exchange
          </div>
          <div className="text-sm font-semibold text-white">
            {activeLoadsCount} Loads Active · {biddingCount} Bids in Negotiation
          </div>
          <p className="text-xs text-slate-400">
            Shipper cargo is matched with KYC-verified fleets and dispatched
            with digital LR &amp; e-way bills.
          </p>
        </div>

        <svg
          viewBox="0 0 320 90"
          className="w-full sm:w-80 h-20 shrink-0"
          aria-label="Cargo loading onto freight truck"
        >
          {/* Loading Dock Platform */}
          <rect x="8" y="62" width="66" height="8" rx="2" fill="#334155" />
          <line
            x1="8"
            y1="74"
            x2="312"
            y2="74"
            stroke="#475569"
            strokeWidth="2"
          />

          {/* Sliding Cargo Boxes */}
          <g className="animate-cargo-slide">
            <rect
              x="44"
              y="38"
              width="18"
              height="18"
              rx="2"
              fill="#f59e0b"
            />
            <rect
              x="66"
              y="42"
              width="14"
              height="14"
              rx="2"
              fill="#fbbf24"
            />
          </g>

          {/* Truck Chassis & Container */}
          <g className="animate-shocker-smooth">
            <rect
              x="92"
              y="26"
              width="92"
              height="36"
              rx="4"
              fill="#1e293b"
              stroke="#64748b"
              strokeWidth="1.5"
            />
            <rect x="98" y="32" width="36" height="24" rx="2" fill="#f59e0b" fillOpacity="0.2" />
            {/* Cab */}
            <path
              d="M186 36 L210 36 L220 48 L220 62 L186 62 Z"
              fill="#f59e0b"
            />
            <rect x="192" y="40" width="14" height="9" rx="1.5" fill="#0f172a" />
          </g>

          {/* Wheels */}
          <circle cx="112" cy="66" r="8" fill="#0f172a" stroke="#94a3b8" strokeWidth="2.5" />
          <circle cx="132" cy="66" r="8" fill="#0f172a" stroke="#94a3b8" strokeWidth="2.5" />
          <circle cx="204" cy="66" r="8" fill="#0f172a" stroke="#94a3b8" strokeWidth="2.5" />

          {/* Route Pulse to Destination */}
          <path
            d="M232 52 Q265 26 296 48"
            fill="none"
            stroke="#10b981"
            strokeWidth="2"
            strokeDasharray="6 4"
            className="animate-route-dash"
          />
          <circle cx="298" cy="48" r="5" fill="#10b981" />
          <circle cx="298" cy="48" r="9" fill="#10b981" fillOpacity="0.25" />
        </svg>
      </div>
    </div>
  );
}

/**
 * 2. Fleet & Fuel Studio Animation: Truck moving with rolling tires & shocker bounce
 *    whose suspension intensity responds to the selected road/terrain type.
 */
export function FleetDrivingScene({
  terrainType,
  verdict,
  marginPercent,
}: {
  terrainType: TerrainType;
  verdict: string;
  marginPercent: number;
}) {
  const isHilly = terrainType === "ghat_hilly";
  const bounceClass = isHilly
    ? "animate-shocker-hilly"
    : "animate-shocker-smooth";

  return (
    <div className="bg-slate-900 rounded-xl p-4 border border-slate-800 overflow-hidden mb-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
          Live Suspension &amp; Terrain Simulation ·{" "}
          {terrainType === "ghat_hilly"
            ? "Ghat / Hilly (1.28x Fuel)"
            : terrainType === "mixed"
              ? "Mixed Highway (1.12x Fuel)"
              : "Express Highway (1.0x Fuel)"}
        </span>
        <span className="text-xs font-medium text-slate-300">
          {verdict} ({marginPercent}%)
        </span>
      </div>

      <svg
        viewBox="0 0 460 105"
        className="w-full h-24"
        aria-label="Truck driving with rolling wheels and suspension bounce"
      >
        {/* Background Hills for Ghat/Mixed */}
        <path
          d={
            isHilly
              ? "M0 78 Q70 25 140 72 T290 65 T460 75 L460 84 L0 84 Z"
              : "M0 78 Q120 62 240 74 T460 72 L460 84 L0 84 Z"
          }
          fill="#1e293b"
        />

        {/* Road & Scrolling Lane Dashes */}
        <rect x="0" y="82" width="460" height="18" fill="#0f172a" />
        <line
          x1="0"
          y1="91"
          x2="460"
          y2="91"
          stroke="#f59e0b"
          strokeWidth="2"
          strokeDasharray="16 12"
          className="animate-road-scroll"
        />

        {/* Shocker / Suspension Springs */}
        <line x1="175" y1="68" x2="175" y2="78" stroke="#94a3b8" strokeWidth="3" strokeDasharray="2 2" />
        <line x1="255" y1="68" x2="255" y2="78" stroke="#94a3b8" strokeWidth="3" strokeDasharray="2 2" />

        {/* Bouncing Truck Body */}
        <g className={bounceClass}>
          <rect
            x="140"
            y="26"
            width="108"
            height="42"
            rx="5"
            fill="#334155"
            stroke="#94a3b8"
            strokeWidth="1.5"
          />
          <text
            x="194"
            y="51"
            textAnchor="middle"
            fill="#f8fafc"
            fontSize="10"
            fontWeight="700"
            letterSpacing="1"
          >
            FREIGHTOS
          </text>
          {/* Cab */}
          <path
            d="M250 38 L280 38 L294 52 L294 68 L250 68 Z"
            fill="#f59e0b"
          />
          <rect x="256" y="42" width="18" height="10" rx="2" fill="#0f172a" />
          {/* Headlight Beam */}
          <polygon points="294,58 345,48 345,68" fill="#fde68a" fillOpacity="0.18" />
        </g>

        {/* Rolling Tires with Spokes */}
        {[162, 186, 274].map((cx) => (
          <g key={cx} className="animate-wheel-spin">
            <circle
              cx={cx}
              cy="76"
              r="10"
              fill="#0f172a"
              stroke="#cbd5e1"
              strokeWidth="2.5"
            />
            <line x1={cx - 6} y1="76" x2={cx + 6} y2="76" stroke="#64748b" strokeWidth="1.5" />
            <line x1={cx} y1="70" x2={cx} y2="82" stroke="#64748b" strokeWidth="1.5" />
          </g>
        ))}
      </svg>
    </div>
  );
}

/**
 * 3. Trip Vault Animation: Truck zooming out onto an inter-city corridor map,
 *    positioned at the exact stage of the selected/highlighted trip.
 */
export function CorridorMapAnimation({
  origin,
  destination,
  status,
}: {
  origin: string;
  destination: string;
  status: "allotted" | "loaded" | "in_transit" | "delivered" | "settled";
}) {
  const stageCoords: Record<typeof status, { x: number; y: number; pct: number }> = {
    allotted: { x: 52, y: 74, pct: 12 },
    loaded: { x: 120, y: 50, pct: 32 },
    in_transit: { x: 220, y: 38, pct: 60 },
    delivered: { x: 315, y: 54, pct: 86 },
    settled: { x: 368, y: 66, pct: 100 },
  };
  const pos = stageCoords[status];

  return (
    <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-sm mb-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
            Live Corridor Map · Zoomed Route View
          </span>
          <div className="text-sm font-bold text-white">
            {origin} → {destination}{" "}
            <span className="text-xs font-normal text-slate-400">
              ({pos.pct}% Complete · {status.replace("_", " ").toUpperCase()})
            </span>
          </div>
        </div>
      </div>

      <svg
        viewBox="0 0 420 108"
        className="w-full h-24 bg-slate-950/60 rounded-xl border border-slate-800"
        aria-label="Truck moving from origin city to destination city on map"
      >
        {/* Subtle Map Grid */}
        <path
          d="M0 28 H420 M0 56 H420 M0 84 H420 M84 0 V108 M168 0 V108 M252 0 V108 M336 0 V108"
          stroke="#1e293b"
          strokeWidth="1"
        />

        {/* Route Corridor */}
        <path
          d="M46 76 Q140 24 220 38 T374 68"
          fill="none"
          stroke="#334155"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M46 76 Q140 24 220 38 T374 68"
          fill="none"
          stroke="#f59e0b"
          strokeWidth="2"
          strokeDasharray="6 5"
          className="animate-route-dash"
        />

        {/* Origin & Destination City Pins */}
        <circle cx="46" cy="76" r="6" fill="#10b981" />
        <text x="46" y="96" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="600">
          {origin}
        </text>

        <circle cx="374" cy="68" r="6" fill="#f59e0b" />
        <text x="374" y="88" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="600">
          {destination}
        </text>

        {/* Moving Zoomed-Out Truck Marker */}
        <g
          style={{
            transform: `translate(${pos.x - 16}px, ${pos.y - 16}px)`,
            transition: "transform 0.7s ease-in-out",
          }}
        >
          <g className="animate-truck-zoom">
            <circle cx="16" cy="16" r="14" fill="#f59e0b" fillOpacity="0.22" />
            <rect x="6" y="10" width="14" height="10" rx="2" fill="#f59e0b" />
            <rect x="20" y="12" width="6" height="8" rx="1" fill="#fde68a" />
            <circle cx="10" cy="21" r="2" fill="#0f172a" />
            <circle cx="22" cy="21" r="2" fill="#0f172a" />
          </g>
        </g>
      </svg>
    </div>
  );
}

/**
 * 4. Enterprise TMS Animation: Automated RFQ -> L1 -> E-Way -> Invoice Control Tower.
 */
export function TmsControlTowerAnimation({
  contractCount,
}: {
  contractCount: number;
}) {
  return (
    <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-sm mb-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
            TMS Automation Pipeline
          </div>
          <div className="text-sm font-semibold">
            {contractCount} Contracted Lanes · Zero-Touch E-Way &amp; Invoicing
          </div>
        </div>

        <svg viewBox="0 0 340 56" className="w-full sm:w-80 h-14">
          {[
            { x: 10, label: "RFQ" },
            { x: 98, label: "L1 Award" },
            { x: 186, label: "E-Way" },
            { x: 274, label: "Invoice" },
          ].map((node, i) => (
            <g key={node.label}>
              {i < 3 && (
                <line
                  x1={node.x + 56}
                  y1="28"
                  x2={node.x + 88}
                  y2="28"
                  stroke="#f59e0b"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  className="animate-route-dash"
                />
              )}
              <rect
                x={node.x}
                y="12"
                width="56"
                height="32"
                rx="6"
                fill="#1e293b"
                stroke="#475569"
              />
              <text
                x={node.x + 28}
                y="31"
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="9"
                fontWeight="600"
              >
                {node.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

/**
 * 5. KYC & Trust Animation: Document & Shield Verification Scanner.
 */
export function KycTrustScannerAnimation({
  verifiedCount,
  totalCount,
}: {
  verifiedCount: number;
  totalCount: number;
}) {
  return (
    <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-sm mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
          Fraud Prevention Gate
        </div>
        <div className="text-sm font-semibold">
          {verifiedCount} of {totalCount} Partners Verified (PAN · TIN/GST · RC)
        </div>
      </div>

      <svg viewBox="0 0 120 56" className="w-28 h-14 shrink-0">
        <rect
          x="14"
          y="6"
          width="42"
          height="44"
          rx="4"
          fill="#1e293b"
          stroke="#475569"
        />
        <line x1="22" y1="18" x2="48" y2="18" stroke="#64748b" strokeWidth="2" />
        <line x1="22" y1="26" x2="44" y2="26" stroke="#64748b" strokeWidth="2" />
        <line x1="22" y1="34" x2="40" y2="34" stroke="#64748b" strokeWidth="2" />
        {/* Animated Scanner Line */}
        <line
          x1="12"
          y1="10"
          x2="58"
          y2="10"
          stroke="#10b981"
          strokeWidth="2"
          className="animate-scanner-sweep"
        />
        {/* Verified Shield */}
        <path
          d="M88 10 L104 16 V28 C104 38 96 44 88 48 C80 44 72 38 72 28 V16 Z"
          fill="#10b981"
          fillOpacity="0.2"
          stroke="#10b981"
          strokeWidth="1.5"
        />
        <path
          d="M82 28 L86 32 L95 23"
          fill="none"
          stroke="#10b981"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
