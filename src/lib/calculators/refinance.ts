import { z } from "zod";
import { buildSchedule, monthlyPayment, summarizeSchedule } from "@/lib/calculations/amortization";
import type { CalculatorDefinition } from "@/lib/calculators/types";

export const refinanceSchema = z.object({
    currentBalance: z.number().positive(),
    currentRate: z.number().positive(),
    remainingYears: z.number().positive(),
    newRate: z.number().positive(),
    newTermYears: z.number().positive(),
    extraMonthly: z.number().min(0).default(0),
});

export type RefinanceInput = z.infer<typeof refinanceSchema>;

export interface RefinanceOutput {
    currentPayment: number;
    newPayment: number;
    monthsSaved: number;
    interestSaved: number;
}

export const RefinanceCalculator: CalculatorDefinition<typeof refinanceSchema, RefinanceOutput> = {
    id: "refinance",
    title: "Refinance / Extra Repay",
    schema: refinanceSchema,
    defaults: {
        currentBalance: 520_000,
        currentRate: 0.07,
        remainingYears: 22,
        newRate: 0.061,
        newTermYears: 25,
        extraMonthly: 150,
    },
    calculate: (input) => {
        const currentPayment = monthlyPayment({
            principal: input.currentBalance,
            annualRate: input.currentRate,
            termYears: input.remainingYears,
        });
        const currentSchedule = buildSchedule({
            principal: input.currentBalance,
            annualRate: input.currentRate,
            termYears: input.remainingYears,
        });
        const currentSummary = summarizeSchedule(currentSchedule);

        const newPayment = monthlyPayment({
            principal: input.currentBalance,
            annualRate: input.newRate,
            termYears: input.newTermYears,
            extraMonthly: input.extraMonthly,
        }) + input.extraMonthly;
        const newSchedule = buildSchedule({
            principal: input.currentBalance,
            annualRate: input.newRate,
            termYears: input.newTermYears,
            extraMonthly: input.extraMonthly,
        });
        const newSummary = summarizeSchedule(newSchedule);

        const monthsSaved = Math.max(currentSummary.months - newSummary.months, 0);
        const interestSaved = Math.max(currentSummary.totalInterest - newSummary.totalInterest, 0);

        return { currentPayment, newPayment, monthsSaved, interestSaved };
    },
    pdfSections: ["Before vs After", "Savings"],
};
