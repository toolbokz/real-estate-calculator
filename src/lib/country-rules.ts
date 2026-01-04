export type Country = "NZ" | "AU" | "US";

export type Occupancy = "owner" | "investor";

export interface CountryRules {
    currency: string;
    defaultInterestRate: number; // annual nominal rate
    maxLVR: number; // fallback cap when occupancy is unknown
    propertyTaxRate?: number; // annual property tax as decimal
    stampDuty?: (price: number, opts?: { firstHome?: boolean }) => number;
    allowsOffsetAccounts: boolean;
    notes?: string[];
}

const stampDutyAustralia = (price: number, opts?: { firstHome?: boolean }) => {
    // Simplified progressive brackets for demonstration; replace with state-specific logic.
    const brackets = [
        { upTo: 130_000, rate: 0.01, base: 0 },
        { upTo: 960_000, rate: 0.06, base: 1_300 },
        { upTo: Infinity, rate: 0.055, base: 52_700 },
    ];

    const bracket = brackets.find((b) => price <= b.upTo) ?? brackets[brackets.length - 1];
    const duty = bracket.base + (price - (bracket.upTo === Infinity ? 960_000 : 0)) * bracket.rate;
    const firstHomeRebate = opts?.firstHome ? Math.min(duty * 0.25, 10_000) : 0;

    return Math.max(duty - firstHomeRebate, 0);
};

export const countryRules: Record<Country, CountryRules> = {
    NZ: {
        currency: "NZD",
        defaultInterestRate: 0.065,
        maxLVR: 0.8,
        propertyTaxRate: undefined,
        stampDuty: undefined,
        allowsOffsetAccounts: false,
        notes: [
            "Owner-occupied LVR cap ~80%",
            "Investor LVR cap typically 60-70%",
            "No stamp duty; include bright-line test disclaimer separately",
        ],
    },
    AU: {
        currency: "AUD",
        defaultInterestRate: 0.069,
        maxLVR: 0.8,
        propertyTaxRate: undefined,
        stampDuty: stampDutyAustralia,
        allowsOffsetAccounts: true,
        notes: [
            "Progressive stamp duty; varies by state",
            "Offset accounts allowed",
            "Flag first-home buyer concessions; do not auto-apply without confirmation",
        ],
    },
    US: {
        currency: "USD",
        defaultInterestRate: 0.0625,
        maxLVR: 0.8,
        propertyTaxRate: 0.012,
        stampDuty: undefined,
        allowsOffsetAccounts: false,
        notes: [
            "Apply PMI when LTV > 80%",
            "Use 30-year fixed as default term",
            "Property tax varies by state; override per state as needed",
        ],
    },
};

export const getLvrCap = (country: Country, occupancy: Occupancy): number => {
    if (country === "NZ" && occupancy === "investor") return 0.65; // midpoint of 60-70
    if (country === "NZ" && occupancy === "owner") return 0.8;
    if (country === "AU" && occupancy === "investor") return 0.7;
    return countryRules[country].maxLVR;
};

export const estimateStampDuty = (
    country: Country,
    price: number,
    opts?: { firstHome?: boolean }
): number => {
    const rule = countryRules[country];
    if (!rule.stampDuty) return 0;
    return rule.stampDuty(price, opts);
};

export const estimatePropertyTax = (country: Country, annualRentOrValue: number): number => {
    const rule = countryRules[country];
    if (!rule.propertyTaxRate) return 0;
    return annualRentOrValue * rule.propertyTaxRate;
};
