export interface AmortizationInput {
    principal: number;
    annualRate: number; // decimal
    termYears: number;
    paymentsPerYear?: number;
    extraMonthly?: number;
}

export interface AmortizationPeriod {
    period: number;
    interest: number;
    principal: number;
    balance: number;
    totalPayment: number;
}

export const monthlyPayment = (input: AmortizationInput): number => {
    const paymentsPerYear = input.paymentsPerYear ?? 12;
    const n = input.termYears * paymentsPerYear;
    const r = input.annualRate / paymentsPerYear;
    if (r === 0) return input.principal / n;
    const factor = Math.pow(1 + r, n);
    return (input.principal * r * factor) / (factor - 1);
};

export const buildSchedule = (input: AmortizationInput): AmortizationPeriod[] => {
    const paymentsPerYear = input.paymentsPerYear ?? 12;
    const pmt = monthlyPayment(input) + (input.extraMonthly ?? 0);
    const schedule: AmortizationPeriod[] = [];
    let balance = input.principal;
    let period = 0;
    while (balance > 0 && period < input.termYears * paymentsPerYear + 1) {
        const interest = balance * (input.annualRate / paymentsPerYear);
        const principalPay = Math.max(pmt - interest, 0);
        balance = Math.max(balance - principalPay, 0);
        period += 1;
        schedule.push({
            period,
            interest,
            principal: principalPay,
            balance,
            totalPayment: interest + principalPay,
        });
    }
    return schedule;
};

export const summarizeSchedule = (schedule: AmortizationPeriod[]) => {
    const totalInterest = schedule.reduce((acc, p) => acc + p.interest, 0);
    const totalPrincipal = schedule.reduce((acc, p) => acc + p.principal, 0);
    return { totalInterest, totalPrincipal, months: schedule.length };
};

export const pmiMonthly = (balance: number, purchasePrice: number): number => {
    const ltv = balance / purchasePrice;
    if (ltv <= 0.8) return 0;
    // Simplified PMI: 0.5% annual on outstanding balance above 80% LTV.
    const annualPmi = Math.max(balance * 0.005, 0);
    return annualPmi / 12;
};
