/**
 * @exspeedite/freight-scale-ticket-engine (v1.0.0)
 * Zero-dependency deterministic bulk & agricultural freight scale ticket unit-weight rating engine.
 * Publisher: Exspeedite LLC (https://exspeedite.com/scale-ticket-vision-ocr-unit-rating)
 * License: MIT
 */

export const FEDERAL_DOT_GVW_LIMIT_LBS = 80000;

export const STANDARD_WEIGHT_UNITS = Object.freeze({
  lb: 1,
  cwt: 100,
  ton: 2000,
});

export const COMMODITY_SEED_PACKS = Object.freeze({
  usda_grain: Object.freeze({
    packName: "USDA Grain",
    defaultUnit: "bushel",
    commodities: Object.freeze({
      oats: { canonical: "oats", name: "Oats", defaultUnit: "bushel", lbsPerUnit: 32.0 },
      barley: { canonical: "barley", name: "Barley", defaultUnit: "bushel", lbsPerUnit: 48.0 },
      canola: { canonical: "canola", name: "Canola", defaultUnit: "bushel", lbsPerUnit: 50.0 },
      corn: { canonical: "corn", name: "Corn", defaultUnit: "bushel", lbsPerUnit: 56.0 },
      milo: { canonical: "milo", name: "Milo (Grain Sorghum)", defaultUnit: "bushel", lbsPerUnit: 56.0 },
      soybeans: { canonical: "soybeans", name: "Soybeans", defaultUnit: "bushel", lbsPerUnit: 60.0 },
      wheat: { canonical: "wheat", name: "Wheat", defaultUnit: "bushel", lbsPerUnit: 60.0 },
    }),
  }),
  aggregates: Object.freeze({
    packName: "Aggregates",
    defaultUnit: "ton",
    commodities: Object.freeze({
      sand: { canonical: "sand", name: "Sand", defaultUnit: "ton", lbsPerUnit: 2000.0 },
      gravel: { canonical: "gravel", name: "Gravel", defaultUnit: "ton", lbsPerUnit: 2000.0 },
      aggregate: { canonical: "aggregate", name: "Aggregate / Crushed Stone", defaultUnit: "ton", lbsPerUnit: 2000.0 },
    }),
  }),
  bulk_liquids: Object.freeze({
    packName: "Bulk Liquids",
    defaultUnit: "gallon",
    commodities: Object.freeze({
      diesel: { canonical: "diesel", name: "Diesel Fuel", defaultUnit: "gallon", lbsPerUnit: 7.1 },
      uan_28: { canonical: "uan_28", name: "UAN 28% Liquid Nitrogen", defaultUnit: "gallon", lbsPerUnit: 10.65 },
      molasses: { canonical: "molasses", name: "Molasses", defaultUnit: "gallon", lbsPerUnit: 11.0 },
    }),
  }),
  scrap_steel: Object.freeze({
    packName: "Scrap / Steel",
    defaultUnit: "cwt",
    commodities: Object.freeze({
      scrap: { canonical: "scrap", name: "Scrap Metal", defaultUnit: "cwt", lbsPerUnit: 100.0 },
      steel: { canonical: "steel", name: "Steel", defaultUnit: "cwt", lbsPerUnit: 100.0 },
    }),
  }),
});

const COMMODITY_LOOKUP = new Map();
for (const pack of Object.values(COMMODITY_SEED_PACKS)) {
  for (const [key, item] of Object.entries(pack.commodities)) {
    COMMODITY_LOOKUP.set(key, { ...item, packName: pack.packName });
  }
}
// Helpful common aliases
COMMODITY_LOOKUP.set("soybean", COMMODITY_LOOKUP.get("soybeans"));
COMMODITY_LOOKUP.set("oat", COMMODITY_LOOKUP.get("oats"));
COMMODITY_LOOKUP.set("sorghum", COMMODITY_LOOKUP.get("milo"));
COMMODITY_LOOKUP.set("aggregates", COMMODITY_LOOKUP.get("aggregate"));
COMMODITY_LOOKUP.set("uan28", COMMODITY_LOOKUP.get("uan_28"));

function roundTo(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function asFiniteNumber(val, fieldName) {
  const num = Number(val);
  if (!Number.isFinite(num)) {
    throw new TypeError(`Expected finite number for ${fieldName}`);
  }
  return num;
}

function normalizeCommodityKey(commodity) {
  if (typeof commodity !== "string") return "";
  return commodity
    .trim()
    .toLowerCase()
    .replace(/%/g, "")
    .replace(/[\s-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

/**
 * Resolve EXSPEEDITE Dockage Protection (default ON).
 * Ignores mill Dockage, Moisture Shrink, FM, and Dry Net deductions by default
 * so haulers bill and settle on actual hauled highway net weight (gross - tare).
 */
export function applyDockageProtection({
  gross_lbs,
  tare_lbs,
  dockage_lbs = 0,
  ignore_dockage = true,
} = {}) {
  const grossLbs = asFiniteNumber(gross_lbs, "gross_lbs");
  const tareLbs = asFiniteNumber(tare_lbs, "tare_lbs");
  const dockageLbs = asFiniteNumber(dockage_lbs, "dockage_lbs");
  const ignoreDockage = Boolean(ignore_dockage);

  if (grossLbs < 0 || tareLbs < 0 || dockageLbs < 0) {
    throw new RangeError("gross_lbs, tare_lbs, and dockage_lbs must be non-negative.");
  }
  if (grossLbs < tareLbs) {
    throw new RangeError("gross_lbs must be greater than or equal to tare_lbs.");
  }

  const netHauledLbs = roundTo(grossLbs - tareLbs, 2);
  if (dockageLbs > netHauledLbs) {
    throw new RangeError("dockage_lbs cannot exceed net hauled weight (gross_lbs - tare_lbs).");
  }

  const dockageDeductedLbs = ignoreDockage ? 0 : dockageLbs;
  const billableNetLbs = roundTo(Math.max(0, netHauledLbs - dockageDeductedLbs), 2);

  return {
    gross_lbs: grossLbs,
    tare_lbs: tareLbs,
    net_hauled_lbs: netHauledLbs,
    dockage_lbs_reported: dockageLbs,
    dockage_lbs_deducted: dockageDeductedLbs,
    billable_net_lbs: billableNetLbs,
    ignore_dockage: ignoreDockage,
    highway_hauled_weight_preserved: ignoreDockage,
    note: ignoreDockage
      ? dockageLbs > 0
        ? `EXSPEEDITE Dockage Protection ON (default): ignored ${dockageLbs} lbs of mill dockage/moisture shrink/FM/dry net so actual highway hauled net weight (${netHauledLbs} lbs) is preserved.`
        : `EXSPEEDITE Dockage Protection ON (default): actual highway hauled net weight (${netHauledLbs} lbs) preserved with zero dockage deduction.`
      : `Dockage Protection explicitly overridden OFF: deducted ${dockageLbs} lbs (${netHauledLbs} lbs -> ${billableNetLbs} lbs billable).`,
  };
}

/**
 * Evaluate non-blocking DOT > 80,000 lb federal interstate gross weight advisory.
 * Never blocks load billing; supports heavy_haul_permit acknowledgment.
 */
export function checkDotOverweightAdvisory({
  gross_lbs,
  heavy_haul_permit = false,
  federal_gvw_limit_lbs = FEDERAL_DOT_GVW_LIMIT_LBS,
} = {}) {
  const grossLbs = asFiniteNumber(gross_lbs, "gross_lbs");
  const limitLbs = asFiniteNumber(federal_gvw_limit_lbs, "federal_gvw_limit_lbs");
  if (grossLbs < 0 || limitLbs <= 0) {
    throw new RangeError("gross_lbs must be non-negative and federal_gvw_limit_lbs must be > 0.");
  }
  const permitted = Boolean(heavy_haul_permit);
  const overLimit = grossLbs > limitLbs;
  const excessLbs = overLimit ? roundTo(grossLbs - limitLbs, 2) : 0;
  const advisoryFlagged = overLimit && !permitted;

  return {
    gross_lbs: grossLbs,
    federal_gvw_limit_lbs: limitLbs,
    over_80000_lbs: overLimit,
    excess_lbs: excessLbs,
    heavy_haul_permit: permitted,
    advisory_flagged: advisoryFlagged,
    blocks_billing: false,
    status: !overLimit
      ? "WITHIN_80K_FEDERAL_GVW"
      : permitted
        ? "OVER_80K_PERMITTED"
        : "OVER_80K_NON_BLOCKING_ADVISORY",
    note: !overLimit
      ? `Gross weight (${grossLbs} lbs) is within the ${limitLbs} lb federal interstate gross limit.`
      : permitted
        ? `Gross weight (${grossLbs} lbs; +${excessLbs} lbs over ${limitLbs} lb GVW) acknowledged under heavy_haul_permit=true. Billing proceeds without blocking.`
        : `NON-BLOCKING DOT OVERWEIGHT ADVISORY: Gross weight (${grossLbs} lbs) exceeds ${limitLbs} lb federal GVW by ${excessLbs} lbs. Flagged visibly without blocking billing.`,
  };
}

/**
 * Calculate deterministic scale ticket unit-weight conversion, Dockage Protection,
 * DOT >80,000 lb non-blocking advisory, penny-accurate Customer Revenue, Carrier Pay,
 * Gross Margin, and 4-way ERP/payroll sync breakdown.
 *
 * Supports single ticket (`gross_lbs`, `tare_lbs`) OR multi-ticket rollup (`tickets: [...]`).
 */
export function calculateScaleTicketUnitRating(options = {}) {
  const customerRate = asFiniteNumber(options.customer_rate_per_unit, "customer_rate_per_unit");
  const hasCarrierRate =
    options.carrier_rate_per_unit !== undefined && options.carrier_rate_per_unit !== null;
  const carrierRate = hasCarrierRate
    ? asFiniteNumber(options.carrier_rate_per_unit, "carrier_rate_per_unit")
    : null;
  const ignoreDockage = options.ignore_dockage === undefined ? true : Boolean(options.ignore_dockage);
  const heavyHaulPermit = options.heavy_haul_permit === undefined ? false : Boolean(options.heavy_haul_permit);
  const billingUnit = String(options.billing_unit || "").trim().toLowerCase();

  if (customerRate < 0 || (carrierRate !== null && carrierRate < 0)) {
    throw new RangeError("customer_rate_per_unit and carrier_rate_per_unit must be non-negative.");
  }
  if (!["bushel", "ton", "cwt", "gallon", "lb"].includes(billingUnit)) {
    throw new RangeError("billing_unit must be one of: bushel, ton, cwt, gallon, lb.");
  }

  const rawCommodity = typeof options.commodity === "string" ? options.commodity.trim() : "";
  const normKey = normalizeCommodityKey(rawCommodity);
  const seed = normKey ? COMMODITY_LOOKUP.get(normKey) || null : null;

  let lbsPerUnit;
  let conversionSource;
  let perLoadUnitSwitched = false;

  if (options.lbs_per_unit !== undefined && options.lbs_per_unit !== null) {
    lbsPerUnit = asFiniteNumber(options.lbs_per_unit, "lbs_per_unit");
    if (lbsPerUnit <= 0) throw new RangeError("lbs_per_unit must be greater than zero.");
    conversionSource = "custom_lbs_per_unit";
  } else if (STANDARD_WEIGHT_UNITS[billingUnit] !== undefined) {
    lbsPerUnit = STANDARD_WEIGHT_UNITS[billingUnit];
    conversionSource =
      seed && seed.defaultUnit === billingUnit ? `seed_pack:${seed.packName}` : `standard_unit:${billingUnit}`;
    if (seed && seed.defaultUnit !== billingUnit) {
      perLoadUnitSwitched = true;
    }
  } else if (billingUnit === "bushel") {
    if (seed && seed.defaultUnit === "bushel") {
      lbsPerUnit = seed.lbsPerUnit;
      conversionSource = `seed_pack:${seed.packName}`;
    } else {
      throw new Error(
        "For billing_unit 'bushel', supply a USDA Grain commodity (oats, barley, canola, corn, milo, soybeans, wheat) or custom lbs_per_unit."
      );
    }
  } else if (billingUnit === "gallon") {
    if (seed && seed.defaultUnit === "gallon") {
      lbsPerUnit = seed.lbsPerUnit;
      conversionSource = `seed_pack:${seed.packName}`;
    } else {
      throw new Error(
        "For billing_unit 'gallon', supply a Bulk Liquids commodity (diesel, uan_28, molasses) or custom lbs_per_unit."
      );
    }
  }

  const ticketInputs =
    Array.isArray(options.tickets) && options.tickets.length > 0
      ? options.tickets
      : [
          {
            ticket_number: options.ticket_number || "TICKET-1",
            gross_lbs: options.gross_lbs,
            tare_lbs: options.tare_lbs,
            dockage_lbs: options.dockage_lbs ?? 0,
          },
        ];

  let totalGrossLbs = 0;
  let totalTareLbs = 0;
  let totalNetHauledLbs = 0;
  let totalDockageReportedLbs = 0;
  let totalDockageDeductedLbs = 0;
  let totalBillableNetLbs = 0;
  let maxSingleGrossLbs = 0;

  const ticketBreakdown = ticketInputs.map((t, idx) => {
    const dockRes = applyDockageProtection({
      gross_lbs: t.gross_lbs,
      tare_lbs: t.tare_lbs,
      dockage_lbs: t.dockage_lbs ?? 0,
      ignore_dockage: ignoreDockage,
    });
    const dotRes = checkDotOverweightAdvisory({
      gross_lbs: dockRes.gross_lbs,
      heavy_haul_permit: heavyHaulPermit,
    });
    totalGrossLbs += dockRes.gross_lbs;
    totalTareLbs += dockRes.tare_lbs;
    totalNetHauledLbs += dockRes.net_hauled_lbs;
    totalDockageReportedLbs += dockRes.dockage_lbs_reported;
    totalDockageDeductedLbs += dockRes.dockage_lbs_deducted;
    totalBillableNetLbs += dockRes.billable_net_lbs;
    if (dockRes.gross_lbs > maxSingleGrossLbs) maxSingleGrossLbs = dockRes.gross_lbs;
    return {
      ticket_number: t.ticket_number || `TICKET-${idx + 1}`,
      ...dockRes,
      dot_overweight_advisory: dotRes,
    };
  });

  const aggregateDotAdvisory = checkDotOverweightAdvisory({
    gross_lbs: maxSingleGrossLbs,
    heavy_haul_permit: heavyHaulPermit,
  });

  const rawUnits = totalBillableNetLbs / lbsPerUnit;
  const convertedBillingUnits = roundTo(rawUnits, 4);
  const customerRevenueUsd = roundTo(rawUnits * customerRate, 2);
  const carrierPayUsd = carrierRate !== null ? roundTo(rawUnits * carrierRate, 2) : null;
  const grossMarginUsd = carrierPayUsd !== null ? roundTo(customerRevenueUsd - carrierPayUsd, 2) : null;
  const grossMarginPct =
    grossMarginUsd !== null && customerRevenueUsd > 0
      ? roundTo((grossMarginUsd / customerRevenueUsd) * 100, 2)
      : null;
  const revenueProtectedUsd =
    ignoreDockage && totalDockageReportedLbs > 0
      ? roundTo((totalDockageReportedLbs / lbsPerUnit) * customerRate, 2)
      : 0;

  return {
    commodity: seed ? seed.canonical : rawCommodity || "custom",
    seed_pack: seed ? seed.packName : "Custom",
    ticket_count: ticketBreakdown.length,
    weights: {
      total_gross_lbs: roundTo(totalGrossLbs, 2),
      total_tare_lbs: roundTo(totalTareLbs, 2),
      net_hauled_lbs: roundTo(totalNetHauledLbs, 2),
      dockage_lbs_reported: roundTo(totalDockageReportedLbs, 2),
      dockage_lbs_deducted: roundTo(totalDockageDeductedLbs, 2),
      billable_net_lbs: roundTo(totalBillableNetLbs, 2),
    },
    dockage_protection: {
      enabled: ignoreDockage,
      highway_hauled_weight_preserved: ignoreDockage,
      revenue_protected_usd: revenueProtectedUsd,
      note: ticketBreakdown.length === 1 ? ticketBreakdown[0].note : `Rolled up ${ticketBreakdown.length} scale tickets with Dockage Protection ${ignoreDockage ? "ON" : "OFF"}.`,
    },
    unit_conversion: {
      billing_unit: billingUnit,
      lbs_per_unit: lbsPerUnit,
      conversion_source: conversionSource,
      per_load_unit_switched: perLoadUnitSwitched,
      converted_billing_units: convertedBillingUnits,
    },
    dot_overweight_advisory: aggregateDotAdvisory,
    financials: {
      customer_rate_per_unit_usd: customerRate,
      carrier_rate_per_unit_usd: carrierRate,
      customer_revenue_usd: customerRevenueUsd,
      carrier_pay_usd: carrierPayUsd,
      gross_margin_usd: grossMarginUsd,
      gross_margin_pct: grossMarginPct,
    },
    four_way_sync_breakdown: {
      targets: [
        "Customer Billing",
        "Carrier Pay",
        "Driver Payroll",
        "QuickBooks Online REST / Sage Intacct",
      ],
      customer_billing_ar_usd: customerRevenueUsd,
      carrier_pay_ap_usd: carrierPayUsd,
      driver_payroll_basis_units: convertedBillingUnits,
      driver_payroll_basis_unit: billingUnit,
      erp_ledger_targets: ["QuickBooks Online REST", "Sage Intacct"],
    },
    tickets: ticketBreakdown,
  };
}
