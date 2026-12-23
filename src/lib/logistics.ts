import type { TerrainType } from "./supabase";

export interface ProfitabilityInput {
  distanceKm: number;
  dryRunKm?: number;
  mileageKmpl: number;
  fuelPricePerLiter: number;
  terrainType: TerrainType;
  offeredFreight: number;
  tollEstimate?: number;
  driverAllowance?: number;
}

export interface ProfitabilityResult {
  totalDistanceKm: number;
  terrainMultiplier: number;
  effectiveMileageKmpl: number;
  fuelRequiredLiters: number;
  fuelCost: number;
  tollEstimate: number;
  driverAllowance: number;
  totalTripCost: number;
  netMargin: number;
  marginPercent: number;
  verdict: "Affordable" | "Tight Margin" | "Not Recommended";
  estimatedFuelStops: number;
}

const TERRAIN_MULTIPLIER: Record<TerrainType, number> = {
  highway: 1.0,
  mixed: 1.12,
  ghat_hilly: 1.28,
};

/**
 * Calculates trip fuel consumption, terrain impact, dry-run buffer, and net margin.
 */
export function calculateTripProfitability(
  input: ProfitabilityInput
): ProfitabilityResult {
  const safeDistance = Math.max(0, input.distanceKm);
  const safeDryRun = Math.max(0, input.dryRunKm ?? 0);
  const totalDistanceKm = safeDistance + safeDryRun;

  const safeMileage = Math.max(0.5, input.mileageKmpl);
  const terrainMultiplier = TERRAIN_MULTIPLIER[input.terrainType] ?? 1.0;
  const effectiveMileageKmpl = Number(
    (safeMileage / terrainMultiplier).toFixed(2)
  );

  const fuelRequiredLiters = Number(
    (totalDistanceKm / effectiveMileageKmpl).toFixed(1)
  );
  const fuelCost = Math.round(fuelRequiredLiters * input.fuelPricePerLiter);

  const tollEstimate =
    input.tollEstimate !== undefined
      ? Math.max(0, Math.round(input.tollEstimate))
      : Math.round(safeDistance * 4.5);

  const driverAllowance =
    input.driverAllowance !== undefined
      ? Math.max(0, Math.round(input.driverAllowance))
      : Math.round(Math.max(1, Math.ceil(totalDistanceKm / 450)) * 1200);

  const totalTripCost = fuelCost + tollEstimate + driverAllowance;
  const netMargin = Math.round(input.offeredFreight - totalTripCost);
  const marginPercent =
    input.offeredFreight > 0
      ? Number(((netMargin / input.offeredFreight) * 100).toFixed(1))
      : 0;

  let verdict: ProfitabilityResult["verdict"] = "Not Recommended";
  if (marginPercent >= 18) {
    verdict = "Affordable";
  } else if (marginPercent >= 8) {
    verdict = "Tight Margin";
  }

  // Average highway fuel station spacing ~180 km for commercial diesel stops
  const estimatedFuelStops = Math.max(1, Math.ceil(totalDistanceKm / 350));

  return {
    totalDistanceKm,
    terrainMultiplier,
    effectiveMileageKmpl,
    fuelRequiredLiters,
    fuelCost,
    tollEstimate,
    driverAllowance,
    totalTripCost,
    netMargin,
    marginPercent,
    verdict,
    estimatedFuelStops,
  };
}

export interface SettlementInput {
  grossFreight: number;
  shortageDeduction?: number;
  isAggregatorBridged?: boolean;
  aggregatorMarginPct?: number; // typically 5-10%
  platformFeePctOfProfit?: number; // typically 1-2%
}

export interface SettlementBreakdown {
  grossFreight: number;
  advance80Amount: number;
  deductions: number;
  balance20Amount: number;
  aggregatorMarginAmount: number;
  platformFeeAmount: number;
  netToFleet: number;
}

/**
 * Computes 80% dispatch advance, 20% POD balance after deductions, and optional aggregator bridge fees.
 */
export function calculateSettlementBreakdown(
  input: SettlementInput
): SettlementBreakdown {
  const grossFreight = Math.max(0, Math.round(input.grossFreight));
  const deductions = Math.max(0, Math.round(input.shortageDeduction ?? 0));

  const advance80Amount = Math.round(grossFreight * 0.8);
  const rawBalance20 = grossFreight - advance80Amount;
  const balance20Amount = Math.max(0, rawBalance20 - deductions);

  const marginPct = input.isAggregatorBridged
    ? Math.max(0, input.aggregatorMarginPct ?? 8)
    : 0;
  const aggregatorMarginAmount = Math.round(grossFreight * (marginPct / 100));

  const feePct = input.isAggregatorBridged
    ? Math.max(0, input.platformFeePctOfProfit ?? 2)
    : 0;
  const platformFeeAmount = Math.round(aggregatorMarginAmount * (feePct / 100));

  const netToFleet = Math.max(
    0,
    advance80Amount + balance20Amount - aggregatorMarginAmount
  );

  return {
    grossFreight,
    advance80Amount,
    deductions,
    balance20Amount,
    aggregatorMarginAmount,
    platformFeeAmount,
    netToFleet,
  };
}

export interface ParsedLoadQuery {
  origin?: string;
  destination?: string;
  capacityMt?: number;
  vehicleType?: string;
}

/**
 * Lightweight AI natural-language parser for load queries like:
 * "30MT load from Ayodhya to Chennai" or "16-wheeler Mumbai to Pune"
 */
export function parseNaturalLanguageLoadQuery(query: string): ParsedLoadQuery {
  const result: ParsedLoadQuery = {};
  const trimmed = query.trim();
  if (!trimmed) return result;

  const mtMatch = trimmed.match(/(\d+)\s*(?:mt|metric\s*ton|ton)/i);
  if (mtMatch) {
    result.capacityMt = Number(mtMatch[1]);
  }

  const wheelMatch = trimmed.match(/(\d{2})\s*-?\s*wheeler/i);
  if (wheelMatch) {
    result.vehicleType = `${wheelMatch[1]}-Wheeler`;
  }

  const routeMatch = trimmed.match(
    /(?:from\s+)?([a-zA-Z]+)\s+to\s+([a-zA-Z]+)/i
  );
  if (routeMatch) {
    const originCandidate = routeMatch[1];
    const destCandidate = routeMatch[2];
    if (!/^(load|truck|fleet|need|want|find)$/i.test(originCandidate)) {
      result.origin = originCandidate;
    }
    if (!/^(load|truck|fleet|tomorrow|today)$/i.test(destCandidate)) {
      result.destination = destCandidate;
    }
  }

  return result;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function generateDocCode(prefix: string, digits = 4): string {
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits) - 1;
  const num = Math.floor(min + Math.random() * (max - min));
  return `${prefix}-${num}`;
}

export function computeTripDueDates(): {
  advanceDueAt: string;
  podDueAt: string;
} {
  const now = Date.now();
  return {
    advanceDueAt: new Date(now + 3 * 3600 * 1000).toISOString(),
    podDueAt: new Date(now + 7 * 24 * 3600 * 1000).toISOString(),
  };
}
