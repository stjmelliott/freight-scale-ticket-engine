#!/usr/bin/env node
/**
 * Unit test suite for @exspeedite/freight-scale-ticket-engine (v1.0.0)
 */
import assert from "node:assert/strict";
import {
  COMMODITY_SEED_PACKS,
  applyDockageProtection,
  checkDotOverweightAdvisory,
  calculateScaleTicketUnitRating,
} from "./index.js";

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test("All 4 EXSPEEDITE industry seed packs present with exact conversion weights", () => {
  assert.equal(COMMODITY_SEED_PACKS.usda_grain.commodities.oats.lbsPerUnit, 32);
  assert.equal(COMMODITY_SEED_PACKS.usda_grain.commodities.barley.lbsPerUnit, 48);
  assert.equal(COMMODITY_SEED_PACKS.usda_grain.commodities.canola.lbsPerUnit, 50);
  assert.equal(COMMODITY_SEED_PACKS.usda_grain.commodities.corn.lbsPerUnit, 56);
  assert.equal(COMMODITY_SEED_PACKS.usda_grain.commodities.milo.lbsPerUnit, 56);
  assert.equal(COMMODITY_SEED_PACKS.usda_grain.commodities.soybeans.lbsPerUnit, 60);
  assert.equal(COMMODITY_SEED_PACKS.usda_grain.commodities.wheat.lbsPerUnit, 60);
  assert.equal(COMMODITY_SEED_PACKS.aggregates.commodities.sand.lbsPerUnit, 2000);
  assert.equal(COMMODITY_SEED_PACKS.bulk_liquids.commodities.diesel.lbsPerUnit, 7.1);
  assert.equal(COMMODITY_SEED_PACKS.bulk_liquids.commodities.uan_28.lbsPerUnit, 10.65);
  assert.equal(COMMODITY_SEED_PACKS.bulk_liquids.commodities.molasses.lbsPerUnit, 11.0);
  assert.equal(COMMODITY_SEED_PACKS.scrap_steel.commodities.scrap.lbsPerUnit, 100);
});

test("Corn 84,200 lb gross with Dockage Guard ON (default) vs OFF + DOT >80k non-blocking advisory", () => {
  const on = calculateScaleTicketUnitRating({
    gross_lbs: 84200,
    tare_lbs: 28200,
    commodity: "corn",
    billing_unit: "bushel",
    customer_rate_per_unit: 0.42,
    carrier_rate_per_unit: 0.34,
    dockage_lbs: 1120,
  });
  assert.equal(on.weights.net_hauled_lbs, 56000);
  assert.equal(on.weights.billable_net_lbs, 56000);
  assert.equal(on.weights.dockage_lbs_deducted, 0);
  assert.equal(on.dockage_protection.enabled, true);
  assert.equal(on.dockage_protection.revenue_protected_usd, 8.4);
  assert.equal(on.unit_conversion.converted_billing_units, 1000);
  assert.equal(on.financials.customer_revenue_usd, 420);
  assert.equal(on.financials.carrier_pay_usd, 340);
  assert.equal(on.financials.gross_margin_usd, 80);
  assert.equal(on.financials.gross_margin_pct, 19.05);
  assert.equal(on.dot_overweight_advisory.over_80000_lbs, true);
  assert.equal(on.dot_overweight_advisory.excess_lbs, 4200);
  assert.equal(on.dot_overweight_advisory.advisory_flagged, true);
  assert.equal(on.dot_overweight_advisory.blocks_billing, false);
  assert.deepEqual(on.four_way_sync_breakdown.targets, [
    "Customer Billing",
    "Carrier Pay",
    "Driver Payroll",
    "QuickBooks Online REST / Sage Intacct",
  ]);

  const off = calculateScaleTicketUnitRating({
    gross_lbs: 84200,
    tare_lbs: 28200,
    commodity: "corn",
    billing_unit: "bushel",
    customer_rate_per_unit: 0.42,
    carrier_rate_per_unit: 0.34,
    dockage_lbs: 1120,
    ignore_dockage: false,
  });
  assert.equal(off.weights.net_hauled_lbs, 56000);
  assert.equal(off.weights.dockage_lbs_deducted, 1120);
  assert.equal(off.weights.billable_net_lbs, 54880);
  assert.equal(off.unit_conversion.converted_billing_units, 980);
  assert.equal(off.financials.customer_revenue_usd, 411.6);
  assert.equal(off.financials.carrier_pay_usd, 333.2);
  assert.equal(off.financials.gross_margin_usd, 78.4);
});

test("DOT >80,000 lb heavy_haul_permit toggle suppresses flag while keeping blocks_billing=false", () => {
  const adv = checkDotOverweightAdvisory({ gross_lbs: 84200, heavy_haul_permit: true });
  assert.equal(adv.over_80000_lbs, true);
  assert.equal(adv.advisory_flagged, false);
  assert.equal(adv.status, "OVER_80K_PERMITTED");
  assert.equal(adv.blocks_billing, false);
});

test("Bulk Liquids UAN 28% (10.65 lb/gal) conversion and exact penny rounding", () => {
  const res = calculateScaleTicketUnitRating({
    gross_lbs: 79400,
    tare_lbs: 28280,
    commodity: "uan_28",
    billing_unit: "gallon",
    customer_rate_per_unit: 0.19,
    carrier_rate_per_unit: 0.15,
  });
  // Net = 51,120 lbs / 10.65 lb/gal = exactly 4,800 gallons
  assert.equal(res.weights.billable_net_lbs, 51120);
  assert.equal(res.unit_conversion.lbs_per_unit, 10.65);
  assert.equal(res.unit_conversion.converted_billing_units, 4800);
  assert.equal(res.financials.customer_revenue_usd, 912);
  assert.equal(res.financials.carrier_pay_usd, 720);
  assert.equal(res.financials.gross_margin_usd, 192);
  assert.equal(res.financials.gross_margin_pct, 21.05);
  assert.equal(res.dot_overweight_advisory.advisory_flagged, false);
});

test("Scrap / Steel CWT (100 lb/cwt) conversion and exact penny rounding", () => {
  const res = calculateScaleTicketUnitRating({
    gross_lbs: 77345,
    tare_lbs: 29110,
    commodity: "scrap",
    billing_unit: "cwt",
    customer_rate_per_unit: 2.35,
    carrier_rate_per_unit: 1.87,
  });
  // Net = 48,235 lbs = 482.35 cwt; 482.35 * 2.35 = 1133.5225 -> 1133.52; 482.35 * 1.87 = 901.9945 -> 901.99
  assert.equal(res.unit_conversion.converted_billing_units, 482.35);
  assert.equal(res.financials.customer_revenue_usd, 1133.52);
  assert.equal(res.financials.carrier_pay_usd, 901.99);
  assert.equal(res.financials.gross_margin_usd, 231.53);
});

test("Per-load unit switching (corn billed by ton) & multi-ticket rollup", () => {
  const switched = calculateScaleTicketUnitRating({
    tickets: [
      { ticket_number: "T-101", gross_lbs: 78000, tare_lbs: 28000, dockage_lbs: 400 },
      { ticket_number: "T-102", gross_lbs: 79000, tare_lbs: 29000, dockage_lbs: 500 },
    ],
    commodity: "corn",
    billing_unit: "ton",
    customer_rate_per_unit: 16.25,
    carrier_rate_per_unit: 13.0,
  });
  assert.equal(switched.ticket_count, 2);
  assert.equal(switched.unit_conversion.per_load_unit_switched, true);
  assert.equal(switched.weights.net_hauled_lbs, 100000);
  assert.equal(switched.unit_conversion.converted_billing_units, 50);
  assert.equal(switched.financials.customer_revenue_usd, 812.5);
  assert.equal(switched.financials.carrier_pay_usd, 650);
  assert.equal(switched.financials.gross_margin_usd, 162.5);
});

test("applyDockageProtection rejects negative or impossible weights", () => {
  assert.throws(() => applyDockageProtection({ gross_lbs: 25000, tare_lbs: 30000 }), RangeError);
  assert.throws(() => applyDockageProtection({ gross_lbs: 50000, tare_lbs: 30000, dockage_lbs: 25000 }), RangeError);
});

console.log(`\nALL ${passed} @exspeedite/freight-scale-ticket-engine TESTS PASSED.`);
