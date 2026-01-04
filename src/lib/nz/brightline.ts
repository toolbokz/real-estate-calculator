export const BRIGHTLINE_YEARS = 10;

export interface BrightlineResult {
    applies: boolean;
    taxableGain: number;
}

export const evaluateBrightline = (holdingYears: number, purchasePrice: number, expectedSalePrice: number): BrightlineResult => {
    const applies = holdingYears < BRIGHTLINE_YEARS;
    const taxableGain = Math.max(expectedSalePrice - purchasePrice, 0);
    return { applies, taxableGain };
};
