export interface HealthyHomesCosts {
    heatingAnnual: number;
    insulationAnnual: number;
    ventilationAnnual: number;
    moistureAnnual: number;
    maintenanceAnnual: number;
    upfront: number;
}

export const healthyHomesDefaults: HealthyHomesCosts = {
    heatingAnnual: 500,
    insulationAnnual: 450,
    ventilationAnnual: 300,
    moistureAnnual: 250,
    maintenanceAnnual: 400,
    upfront: 3500,
};

export const healthyHomesAnnualTotal = (costs: HealthyHomesCosts) =>
    costs.heatingAnnual + costs.insulationAnnual + costs.ventilationAnnual + costs.moistureAnnual + costs.maintenanceAnnual;
