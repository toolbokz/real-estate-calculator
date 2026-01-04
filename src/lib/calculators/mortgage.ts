import { z } from "zod";
import { buildSchedule, monthlyPayment, pmiMonthly, summarizeSchedule } from "@/lib/calculations/amortization";
import { countryRules, getLvrCap, type Country, type Occupancy } from "@/lib/country-rules";
import type { CalculatorDefinition } from "@/lib/calculators/types";

export const mortgageSchema = z.object({
    purchasePrice: z.number().positive(),
    downPayment: z.number().min(0),
    annualRate: z.number().positive(),
    termYears: z.number().positive().int(),
    occupancy: z.custom<Occupancy>(),
    country: z.custom<Country>(),
    includePMI: z.boolean().default(true),
    includeTaxes: z.boolean().default(true),
    propertyTaxRate: z.number().min(0).optional(),
    extraMonthly: z.number().min(0).default(0),
});

export type MortgageInput = z.infer<typeof mortgageSchema>;

export interface MortgageOutput {
    monthlyPayment: number;
    taxMonthly: number;
    pmiMonthly: number;
    totalMonthly: number;
    scheduleMonths: number;
    totalInterest: number;
    lvr: number;
    cappedLvr: number;
}

export const MortgageCalculator: CalculatorDefinition<typeof mortgageSchema, MortgageOutput> = {
    id: "mortgage",
    title: "Mortgage",
    schema: mortgageSchema,
    defaults: {
        purchasePrice: 750_000,
        downPayment: 150_000,
        annualRate: 0.065,
        termYears: 30,
        occupancy: "owner",
        country: "NZ",
        includePMI: true,
        includeTaxes: true,
        propertyTaxRate: 0.012,
        extraMonthly: 0,
    },
    calculate: (input) => {
        const principal = Math.max(input.purchasePrice - input.downPayment, 0);
        const baseMonthly = monthlyPayment({
            principal,
            annualRate: input.annualRate,
            termYears: input.termYears,
            extraMonthly: input.extraMonthly,
        });
        const schedule = buildSchedule({
            principal,
            annualRate: input.annualRate,
            termYears: input.termYears,
            extraMonthly: input.extraMonthly,
        });
        const { totalInterest, months } = summarizeSchedule(schedule);
        const lvr = principal / input.purchasePrice;
        const cappedLvr = getLvrCap(input.country, input.occupancy);

        const countryConfig = countryRules[input.country];
        const pmi =
            input.includePMI && input.country === "US"
                ? pmiMonthly(principal, input.purchasePrice)
                : 0;
        const taxRate = input.propertyTaxRate ?? countryConfig.propertyTaxRate ?? 0;
        const taxMonthly = input.includeTaxes ? (input.purchasePrice * taxRate) / 12 : 0;

        return {
            monthlyPayment: baseMonthly + input.extraMonthly,
            taxMonthly,
            pmiMonthly: pmi,
            totalMonthly: baseMonthly + pmi + taxMonthly + input.extraMonthly,
            scheduleMonths: months,
            totalInterest,
            lvr,
            cappedLvr,
        };
    },
    pdfSections: ["Summary", "Monthly Payment", "Schedule"],
};
