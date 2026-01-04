import type { CalculatorId } from "@/lib/calculators/types";

export interface PdfRequest {
    calculator: CalculatorId;
    sections: string[];
}

export interface PdfJob {
    id: string;
    status: "queued" | "rendering" | "complete" | "error";
    url?: string;
}

// Placeholder: hook up to serverless PDF later; branding is fixed to the single SaaS brand.
export const enqueuePdf = async (_req: PdfRequest): Promise<PdfJob> => {
    void _req;
    return {
        id: Math.random().toString(36).slice(2),
        status: "queued",
    };
};
