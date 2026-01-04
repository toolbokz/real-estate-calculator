export type NzBank = "ANZ" | "ASB" | "BNZ" | "Westpac";

export interface NzBankPreset {
    defaultRate: number; // typical fixed rate (%, not decimal)
    floatingRate?: number; // optional floating reference (%, not decimal)
    maxLVRInvestor: number; // decimal cap
    defaultRepaymentFrequency: "monthly" | "fortnightly" | "weekly";
}

export const nzBanks: Record<NzBank, NzBankPreset> = {
    ANZ: { defaultRate: 6.89, floatingRate: 7.35, maxLVRInvestor: 0.65, defaultRepaymentFrequency: "fortnightly" },
    ASB: { defaultRate: 6.85, floatingRate: 7.30, maxLVRInvestor: 0.65, defaultRepaymentFrequency: "monthly" },
    BNZ: { defaultRate: 6.92, floatingRate: 7.40, maxLVRInvestor: 0.6, defaultRepaymentFrequency: "monthly" },
    Westpac: { defaultRate: 6.88, floatingRate: 7.32, maxLVRInvestor: 0.65, defaultRepaymentFrequency: "fortnightly" },
};
