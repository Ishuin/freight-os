import { describe, expect, it } from "vitest";
import {
  calculateSettlementBreakdown,
  calculateTripProfitability,
  parseNaturalLanguageLoadQuery,
} from "../logistics";

describe("calculateTripProfitability", () => {
  it("computes highway trip cost and affordable verdict", () => {
    const res = calculateTripProfitability({
      distanceKm: 1420,
      dryRunKm: 0,
      mileageKmpl: 3.5,
      fuelPricePerLiter: 94,
      terrainType: "highway",
      offeredFreight: 95000,
    });

    expect(res.totalDistanceKm).toBe(1420);
    expect(res.terrainMultiplier).toBe(1.0);
    expect(res.fuelCost).toBeGreaterThan(35000);
    expect(res.netMargin).toBeGreaterThan(40000);
    expect(res.verdict).toBe("Affordable");
  });

  it("applies ghat_hilly multiplier and dry-run buffer for non-hub destinations", () => {
    const base = calculateTripProfitability({
      distanceKm: 1000,
      dryRunKm: 0,
      mileageKmpl: 4,
      fuelPricePerLiter: 95,
      terrainType: "highway",
      offeredFreight: 60000,
    });

    const hillyWithDryRun = calculateTripProfitability({
      distanceKm: 1000,
      dryRunKm: 150,
      mileageKmpl: 4,
      fuelPricePerLiter: 95,
      terrainType: "ghat_hilly",
      offeredFreight: 60000,
    });

    expect(hillyWithDryRun.totalDistanceKm).toBe(1150);
    expect(hillyWithDryRun.terrainMultiplier).toBe(1.28);
    expect(hillyWithDryRun.fuelCost).toBeGreaterThan(base.fuelCost);
    expect(hillyWithDryRun.netMargin).toBeLessThan(base.netMargin);
  });
});

describe("calculateSettlementBreakdown", () => {
  it("computes 80% advance and 20% POD balance with deductions", () => {
    const res = calculateSettlementBreakdown({
      grossFreight: 100000,
      shortageDeduction: 4000,
      isAggregatorBridged: false,
    });

    expect(res.advance80Amount).toBe(80000);
    expect(res.balance20Amount).toBe(16000);
    expect(res.aggregatorMarginAmount).toBe(0);
    expect(res.platformFeeAmount).toBe(0);
    expect(res.netToFleet).toBe(96000);
  });

  it("floors POD balance at 0 when deductions exceed 20%", () => {
    const res = calculateSettlementBreakdown({
      grossFreight: 50000,
      shortageDeduction: 15000,
    });

    expect(res.advance80Amount).toBe(40000);
    expect(res.balance20Amount).toBe(0);
  });

  it("computes aggregator margin and 2% platform fee on enterprise credit bridge", () => {
    const res = calculateSettlementBreakdown({
      grossFreight: 115000,
      shortageDeduction: 0,
      isAggregatorBridged: true,
      aggregatorMarginPct: 8,
      platformFeePctOfProfit: 2,
    });

    expect(res.advance80Amount).toBe(92000);
    expect(res.balance20Amount).toBe(23000);
    expect(res.aggregatorMarginAmount).toBe(9200);
    expect(res.platformFeeAmount).toBe(184);
    expect(res.netToFleet).toBe(105800);
  });
});

describe("parseNaturalLanguageLoadQuery", () => {
  it("extracts tonnage, origin, and destination from natural language", () => {
    const parsed = parseNaturalLanguageLoadQuery(
      "30MT load from Ayodhya to Chennai tomorrow"
    );
    expect(parsed.capacityMt).toBe(30);
    expect(parsed.origin).toBe("Ayodhya");
    expect(parsed.destination).toBe("Chennai");
  });

  it("extracts vehicle wheel configuration and route", () => {
    const parsed = parseNaturalLanguageLoadQuery("16-wheeler Mumbai to Pune");
    expect(parsed.vehicleType).toBe("16-Wheeler");
    expect(parsed.origin).toBe("Mumbai");
    expect(parsed.destination).toBe("Pune");
  });
});
