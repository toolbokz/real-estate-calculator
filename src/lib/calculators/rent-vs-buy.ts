import { z } from "zod";
import { monthlyPayment } from "@/lib/calculations/amortization";
import type { CalculatorDefinition } from "@/lib/calculators/types";
import type { Country, Occupancy } from "@/lib/country-rules";

export const rentVsBuySchema = z.object({
    rentPerMonth: z.number().min(0),
    annualRentGrowth: z.number().min(0).default(0.03),
    purchasePrice: z.number().positive(),
    downPayment: z.number().min(0),
    annualRate: z.number().positive(),
    termYears: z.number().int().positive(),
    occupancy: z.custom<Occupancy>(),
    country: z.custom<Country>(),
    maintenanceRate: z.number().min(0).default(0.01),
    propertyTaxRate: z.number().min(0).optional(),
    yearsToCompare: z.number().int().positive().default(5),
});

export type RentVsBuyInput = z.infer<typeof rentVsBuySchema>;

export interface RentVsBuyOutput {
    owningCost: number;
    rentingCost: number;
    delta: number;
    summary: string;
}

export const RentVsBuyCalculator: CalculatorDefinition<typeof rentVsBuySchema, RentVsBuyOutput> = {
    id: "rentVsBuy",
    title: "Rent vs Buy",
    schema: rentVsBuySchema,
    defaults: {
        rentPerMonth: 3200,
        annualRentGrowth: 0.03,
        purchasePrice: 900_000,
        downPayment: 180_000,
        annualRate: 0.065,
        termYears: 30,
        occupancy: "owner",
        country: "US",
        maintenanceRate: 0.01,
        propertyTaxRate: 0.012,
        yearsToCompare: 5,
    },
    calculate: (input) => {
        const principal = input.purchasePrice - input.downPayment;
        const mortgage = monthlyPayment({
            principal,
            annualRate: input.annualRate,
            termYears: input.termYears,
        });

        const maintenance = (input.purchasePrice * input.maintenanceRate) / 12;
        const taxes = ((input.propertyTaxRate ?? 0.012) * input.purchasePrice) / 12;

        const owningMonthly = mortgage + maintenance + taxes;

        // Approximate rent growth over N years, summed monthly.
        const months = input.yearsToCompare * 12;
        let rentingTotal = 0;
        for (let i = 0; i < months; i += 1) {
            const annualFactor = Math.floor(i / 12);
            const rentThisMonth = input.rentPerMonth * Math.pow(1 + input.annualRentGrowth, annualFactor);
            rentingTotal += rentThisMonth;
        }

        const owningTotal = owningMonthly * months;

        return {
            owningCost: owningTotal,
            rentingCost: rentingTotal,
            delta: owningTotal - rentingTotal,
            summary:
                owningTotal > rentingTotal
                    ? "Renting is cheaper in this horizon"
                    : "Owning is cheaper in this horizon",
        };
    },
    pdfSections: ["Scenario", "Cost Comparison"],
};
