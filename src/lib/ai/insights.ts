import type { CalculatorId } from "@/lib/calculators/types";
import type { Country } from "@/lib/country-rules";

export interface InsightRequest {
    calculator: CalculatorId;
    country: Country;
    summary: string;
    monthlyPayment?: number;
    riskNotes?: string[];
}

export interface InsightResponse {
    headline: string;
    bullets: string[];
    disclaimer: string;
}

// Placeholder for Vercel AI SDK integration.
export const generateInsight = async (_req: InsightRequest): Promise<InsightResponse> => {
    void _req;
    return {
        headline: "Scenario insight (beta)",
        bullets: [
            "Assumes interest rates remain stable; a 0.5% rise will lift repayments",
            "Exclude financial advice; verify with your lender or advisor",
        ],
        disclaimer: "Informational only. Not financial advice.",
    };
};
