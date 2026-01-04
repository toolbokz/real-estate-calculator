import { CashflowCalculator } from "@/lib/calculators/cashflow";
import { InvestmentCalculator } from "@/lib/calculators/investment";
import { MortgageCalculator } from "@/lib/calculators/mortgage";
import { RefinanceCalculator } from "@/lib/calculators/refinance";
import { RentVsBuyCalculator } from "@/lib/calculators/rent-vs-buy";
import type { CalculatorDefinition, CalculatorId } from "@/lib/calculators/types";

import type { z } from "zod";

export const calculators = {
    mortgage: MortgageCalculator,
    rentVsBuy: RentVsBuyCalculator,
    investment: InvestmentCalculator,
    cashflow: CashflowCalculator,
    refinance: RefinanceCalculator,
} as Record<CalculatorId, CalculatorDefinition<z.ZodTypeAny, unknown>>;

export const listCalculators = () => Object.values(calculators);
