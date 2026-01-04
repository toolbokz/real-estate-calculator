import { z } from "zod";
import { monthlyPayment } from "@/lib/calculations/amortization";
import type { CalculatorDefinition } from "@/lib/calculators/types";
import { estimatePropertyTax } from "@/lib/country-rules";
import type { Country, Occupancy } from "@/lib/country-rules";

export const cashflowSchema = z.object({
    rentPerMonth: z.number().min(0),
    otherIncome: z.number().min(0).default(0),
    operatingExpenses: z.number().min(0).default(0),
    maintenance: z.number().min(0).default(0),
    loanAmount: z.number().min(0),
    annualRate: z.number().min(0),
    termYears: z.number().positive(),
    country: z.custom<Country>(),
    occupancy: z.custom<Occupancy>(),
    propertyValue: z.number().positive(),
});

export type CashflowInput = z.infer<typeof cashflowSchema>;

export interface CashflowOutput {
    noiMonthly: number;
    debtService: number;
    cashflow: number;
    capRate: number;
    dscr: number;
}

export const CashflowCalculator: CalculatorDefinition<typeof cashflowSchema, CashflowOutput> = {
    id: "cashflow",
    title: "Cashflow & Cap Rate",
    schema: cashflowSchema,
    defaults: {
        rentPerMonth: 3800,
        otherIncome: 150,
        operatingExpenses: 1200,
        maintenance: 300,
        loanAmount: 480_000,
        annualRate: 0.065,
        termYears: 25,
        country: "NZ",
        occupancy: "investor",
        propertyValue: 750_000,
    },
    calculate: (input) => {
        const taxMonthly = estimatePropertyTax(input.country, input.propertyValue) / 12;
        const noiMonthly = input.rentPerMonth + input.otherIncome - input.operatingExpenses - input.maintenance - taxMonthly;
        const debtService = monthlyPayment({ principal: input.loanAmount, annualRate: input.annualRate, termYears: input.termYears });
        const cashflow = noiMonthly - debtService;
        const annualNoi = noiMonthly * 12;
        const capRate = annualNoi / input.propertyValue;
        const dscr = debtService > 0 ? noiMonthly / debtService : 0;

        return { noiMonthly, debtService, cashflow, capRate, dscr };
    },
    pdfSections: ["NOI", "Cap Rate", "DSCR"],
};
