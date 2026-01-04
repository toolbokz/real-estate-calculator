import { z } from "zod";
import type { Country, Occupancy } from "@/lib/country-rules";

export type CalculatorId =
    | "mortgage"
    | "rentVsBuy"
    | "investment"
    | "cashflow"
    | "refinance";

export interface CalculatorContext {
    country: Country;
    occupancy: Occupancy;
}

type CalculatorInput<I extends z.ZodTypeAny> = z.infer<I> & Record<string, unknown>;

export interface CalculatorDefinition<I extends z.ZodTypeAny, O> {
    id: CalculatorId;
    title: string;
    schema: I;
    defaults: CalculatorInput<I>;
    calculate: (input: CalculatorInput<I>, ctx?: CalculatorContext) => O;
    outputsLabel?: (output: O) => string;
    pdfSections?: string[];
}

export const currencyFormat = (currency: string, amount: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
