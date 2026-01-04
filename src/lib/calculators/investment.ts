import { z } from "zod";
import type { CalculatorDefinition } from "@/lib/calculators/types";
import type { Country, Occupancy } from "@/lib/country-rules";

export const investmentSchema = z.object({
    purchasePrice: z.number().positive(),
    downPayment: z.number().min(0),
    annualRent: z.number().min(0),
    annualExpenses: z.number().min(0).default(0),
    vacancyRate: z.number().min(0).max(1).default(0.05),
    capexReserveRate: z.number().min(0).max(1).default(0.05),
    country: z.custom<Country>(),
    occupancy: z.custom<Occupancy>(),
});

export type InvestmentInput = z.infer<typeof investmentSchema>;

export interface InvestmentOutput {
    netIncome: number;
    grossYield: number;
    netYield: number;
    capRate: number;
    cashOnCash: number;
}

export const InvestmentCalculator: CalculatorDefinition<typeof investmentSchema, InvestmentOutput> = {
    id: "investment",
    title: "Investment Yield",
    schema: investmentSchema,
    defaults: {
        purchasePrice: 650_000,
        downPayment: 200_000,
        annualRent: 42_000,
        annualExpenses: 9_000,
        vacancyRate: 0.05,
        capexReserveRate: 0.05,
        country: "AU",
        occupancy: "investor",
    },
    calculate: (input) => {
        const effectiveRent = input.annualRent * (1 - input.vacancyRate);
        const capexReserve = effectiveRent * input.capexReserveRate;
        const netIncome = effectiveRent - input.annualExpenses - capexReserve;

        const grossYield = input.annualRent / input.purchasePrice;
        const netYield = netIncome / input.purchasePrice;
        const capRate = netIncome / input.purchasePrice;
        const investedCash = input.downPayment;
        const cashOnCash = investedCash > 0 ? netIncome / investedCash : 0;

        return { netIncome, grossYield, netYield, capRate, cashOnCash };
    },
    pdfSections: ["Income", "Yield"],
};
