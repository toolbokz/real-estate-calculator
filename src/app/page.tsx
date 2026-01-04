"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { monthlyPayment, buildSchedule, summarizeSchedule, type AmortizationPeriod } from "@/lib/calculations/amortization";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { nzBanks, type NzBank } from "@/lib/nz/banks";
import { healthyHomesAnnualTotal, healthyHomesDefaults } from "@/lib/nz/healthy-homes";
import { BRIGHTLINE_YEARS, evaluateBrightline } from "@/lib/nz/brightline";

type RepaymentFrequency = "monthly" | "fortnightly" | "weekly";
type RentFrequency = "monthly" | "weekly";
type BorrowerType = "owner" | "investor";

const frequencyMap: Record<RepaymentFrequency, number> = {
  monthly: 12,
  fortnightly: 26,
  weekly: 52,
};

const rentMonthly = (amount: number, freq: RentFrequency) => (freq === "monthly" ? amount : (amount * 52) / 12);
const rentAnnual = (amount: number, freq: RentFrequency) => (freq === "monthly" ? amount * 12 : amount * 52);
const rentWeekly = (amount: number, freq: RentFrequency) => (freq === "weekly" ? amount : (amount * 12) / 52);

const NZ_CURRENCY = "NZD";

const formSchema = z
  .object({
    borrowerType: z.enum(["owner", "investor"]),
    bank: z.enum(["ANZ", "ASB", "BNZ", "Westpac"]),
    purchasePrice: z.number().positive(),
    depositMode: z.enum(["percent", "fixed"]),
    depositPercent: z.number().min(0).max(100),
    depositAmount: z.number().min(0),
    legalFees: z.number().min(0),
    inspections: z.number().min(0),
    stampDuty: z.number().min(0),
    interestRate: z.number().min(0),
    floatingRate: z.number().min(0),
    rateType: z.enum(["fixed", "variable"]),
    termYears: z.number().positive(),
    repaymentFrequency: z.enum(["monthly", "fortnightly", "weekly"]),
    extraPrincipal: z.number().min(0),
    propertyTaxesAnnual: z.number().min(0),
    insuranceAnnual: z.number().min(0),
    maintenanceMode: z.enum(["percent", "fixed"]),
    maintenanceValue: z.number().min(0),
    managementFeePercent: z.number().min(0).max(50),
    hoaMonthly: z.number().min(0),
    otherExpensesMonthly: z.number().min(0),
    rentAmount: z.number().min(0),
    rentFrequency: z.enum(["monthly", "weekly"]),
    vacancyMode: z.enum(["percent", "weeks"]),
    vacancyValue: z.number().min(0),
    appreciationRate: z.number().min(0),
    rentGrowth: z.number().min(0),
    healthyHomesEnabled: z.boolean(),
    healthyHeatingAnnual: z.number().min(0),
    healthyInsulationAnnual: z.number().min(0),
    healthyVentilationAnnual: z.number().min(0),
    healthyMoistureAnnual: z.number().min(0),
    healthyMaintenanceAnnual: z.number().min(0),
    healthyUpfront: z.number().min(0),
    holdingYears: z.number().min(0),
    expectedSalePrice: z.number().min(0),
  })
  .superRefine((val, ctx) => {
    if (val.borrowerType === "investor") {
      if (val.rentAmount <= 0) ctx.addIssue({ code: "custom", message: "Rent must be greater than 0 for investors", path: ["rentAmount"] });
    } else {
      if (val.rentAmount !== 0) ctx.addIssue({ code: "custom", message: "Rent must be 0 for owner-occupiers", path: ["rentAmount"] });
      if (val.vacancyValue !== 0) ctx.addIssue({ code: "custom", message: "Vacancy must be 0 for owner-occupiers", path: ["vacancyValue"] });
    }
  });

type FormValues = z.infer<typeof formSchema>;

interface MetricSet {
  paymentPerPeriod: number;
  debtServiceAnnual: number;
  grossRentAnnual: number;
  vacancyLoss: number;
  operatingAnnual: number;
  complianceAnnual: number;
  compliancePaybackYears: number | null;
  noiAnnual: number;
  netCashAnnual: number;
  netCashMonthly: number;
  capRate: number;
  cashOnCash: number;
  netYield: number;
  totalRoi: number;
  principalYearOne: number;
  interestYearOne: number;
  appreciationGain: number;
  cashInvested: number;
  schedule: AmortizationPeriod[];
  equityYear1: number;
  equityYear5: number;
  equityYear10: number;
  remainingBalanceYear5: number;
  lvr: number;
  lvrLimit: number;
  brightlineApplies: boolean;
  brightlineGain: number;
  ownerHousingAnnual: number;
}

const calculateMetrics = (values: FormValues, adjustments: { rateBump: number; rentGrowth: number }): MetricSet => {
  const paymentsPerYear = frequencyMap[values.repaymentFrequency];
  const rate = values.interestRate / 100 + adjustments.rateBump;
  const isInvestor = values.borrowerType === "investor";

  const deposit = values.depositMode === "percent"
    ? values.purchasePrice * (values.depositPercent / 100)
    : values.depositAmount;
  const closingCosts = values.legalFees + values.inspections + values.stampDuty;
  const principal = Math.max(values.purchasePrice + closingCosts - deposit, 0);

  const lvr = values.purchasePrice > 0 ? principal / values.purchasePrice : 0;
  const lvrLimit = isInvestor ? nzBanks[values.bank].maxLVRInvestor : 0.8;

  const payment = monthlyPayment({
    principal,
    annualRate: rate,
    termYears: values.termYears,
    paymentsPerYear,
    extraMonthly: values.extraPrincipal,
  });

  const schedule = buildSchedule({
    principal,
    annualRate: rate,
    termYears: values.termYears,
    paymentsPerYear,
    extraMonthly: values.extraPrincipal,
  });

  const baseRentAnnual = isInvestor ? rentAnnual(values.rentAmount, values.rentFrequency) * (1 + adjustments.rentGrowth) : 0;
  const vacancyLoss = isInvestor
    ? (values.vacancyMode === "percent"
      ? baseRentAnnual * (values.vacancyValue / 100)
      : rentWeekly(values.rentAmount, values.rentFrequency) * (1 + adjustments.rentGrowth) * values.vacancyValue)
    : 0;

  const maintenanceAnnual = values.maintenanceMode === "percent"
    ? values.purchasePrice * (values.maintenanceValue / 100)
    : values.maintenanceValue * 12;

  const managementAnnual = isInvestor ? baseRentAnnual * (values.managementFeePercent / 100) : 0;
  const hoaAnnual = values.hoaMonthly * 12;
  const otherAnnual = values.otherExpensesMonthly * 12;

  const complianceAnnual = isInvestor && values.healthyHomesEnabled
    ? healthyHomesAnnualTotal({
      heatingAnnual: values.healthyHeatingAnnual,
      insulationAnnual: values.healthyInsulationAnnual,
      ventilationAnnual: values.healthyVentilationAnnual,
      moistureAnnual: values.healthyMoistureAnnual,
      maintenanceAnnual: values.healthyMaintenanceAnnual,
      upfront: values.healthyUpfront,
    })
    : 0;

  const operatingAnnual =
    values.propertyTaxesAnnual +
    values.insuranceAnnual +
    maintenanceAnnual +
    managementAnnual +
    hoaAnnual +
    otherAnnual +
    complianceAnnual;

  const noiAnnual = baseRentAnnual - vacancyLoss - operatingAnnual;
  const debtServiceAnnual = payment * paymentsPerYear;
  const netCashAnnual = isInvestor ? noiAnnual - debtServiceAnnual : -debtServiceAnnual - operatingAnnual;
  const netCashMonthly = netCashAnnual / 12;
  const capRate = isInvestor ? (values.purchasePrice > 0 ? noiAnnual / values.purchasePrice : 0) : 0;
  const cashInvested = deposit + closingCosts;
  const cashOnCash = isInvestor && cashInvested > 0 ? netCashAnnual / cashInvested : 0;
  const netYield = isInvestor && values.purchasePrice > 0 ? noiAnnual / values.purchasePrice : 0;

  const yearOne = schedule.slice(0, paymentsPerYear);
  const principalYearOne = yearOne.reduce((sum, p) => sum + p.principal, 0);
  const interestYearOne = yearOne.reduce((sum, p) => sum + p.interest, 0);

  const appreciationGain = values.purchasePrice * (values.appreciationRate / 100);
  const totalRoi = isInvestor && cashInvested > 0 ? (netCashAnnual + appreciationGain + principalYearOne) / cashInvested : 0;

  const balanceAt = (years: number) => {
    const index = Math.min(Math.floor(years * paymentsPerYear) - 1, schedule.length - 1);
    return index >= 0 ? schedule[index].balance : principal;
  };

  const equityYear = (years: number) => {
    const balance = balanceAt(years);
    const value = values.purchasePrice * Math.pow(1 + values.appreciationRate / 100, years);
    return value - balance;
  };

  const brightline = isInvestor ? evaluateBrightline(values.holdingYears, values.purchasePrice, values.expectedSalePrice) : { applies: false, taxableGain: 0 };

  const payback = complianceAnnual > 0 && values.healthyUpfront > 0 ? values.healthyUpfront / complianceAnnual : null;
  const ownerHousingAnnual = !isInvestor ? debtServiceAnnual + operatingAnnual : 0;

  return {
    paymentPerPeriod: payment,
    debtServiceAnnual,
    grossRentAnnual: baseRentAnnual,
    vacancyLoss,
    operatingAnnual,
    complianceAnnual,
    compliancePaybackYears: payback,
    noiAnnual,
    netCashAnnual,
    netCashMonthly,
    capRate,
    cashOnCash,
    netYield,
    totalRoi,
    principalYearOne,
    interestYearOne,
    appreciationGain,
    cashInvested,
    schedule,
    equityYear1: equityYear(1),
    equityYear5: equityYear(5),
    equityYear10: equityYear(10),
    remainingBalanceYear5: balanceAt(5),
    lvr,
    lvrLimit,
    brightlineApplies: brightline.applies,
    brightlineGain: brightline.taxableGain,
    ownerHousingAnnual,
  };
};

const formatPercent = (value: number, digits = 1) => `${(value * 100).toFixed(digits)}%`;
const formatCurrency = (currency: string, value: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);

const SectionTitle = ({ title, kicker, right }: { title: string; kicker?: string; right?: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-3">
    <div>
      {kicker ? <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{kicker}</p> : null}
      <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">{title}</h2>
    </div>
    {right}
  </div>
);

const Field = ({
  label,
  htmlFor,
  children,
  hint,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
  hint?: string;
}) => (
  <div className="flex flex-col gap-1.5">
    <Label htmlFor={htmlFor}>{label}</Label>
    {children}
    {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
  </div>
);

export default function Home() {
  const defaultBank: NzBank = "ANZ";
  const preset = nzBanks[defaultBank];
  const defaultPrice = 950_000;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      borrowerType: "investor",
      bank: defaultBank,
      purchasePrice: defaultPrice,
      depositMode: "percent",
      depositPercent: 30,
      depositAmount: defaultPrice * 0.3,
      legalFees: 2_500,
      inspections: 1_000,
      stampDuty: 0,
      interestRate: preset.defaultRate,
      floatingRate: preset.floatingRate ?? preset.defaultRate,
      rateType: "fixed",
      termYears: 30,
      repaymentFrequency: preset.defaultRepaymentFrequency,
      extraPrincipal: 100,
      propertyTaxesAnnual: 0,
      insuranceAnnual: 1_200,
      maintenanceMode: "percent",
      maintenanceValue: 1.0,
      managementFeePercent: 8,
      hoaMonthly: 0,
      otherExpensesMonthly: 80,
      rentAmount: 780,
      rentFrequency: "weekly",
      vacancyMode: "percent",
      vacancyValue: 5,
      appreciationRate: 3,
      rentGrowth: 2,
      healthyHomesEnabled: true,
      healthyHeatingAnnual: healthyHomesDefaults.heatingAnnual,
      healthyInsulationAnnual: healthyHomesDefaults.insulationAnnual,
      healthyVentilationAnnual: healthyHomesDefaults.ventilationAnnual,
      healthyMoistureAnnual: healthyHomesDefaults.moistureAnnual,
      healthyMaintenanceAnnual: healthyHomesDefaults.maintenanceAnnual,
      healthyUpfront: healthyHomesDefaults.upfront,
      holdingYears: 7,
      expectedSalePrice: defaultPrice * 1.2,
    },
  });

  const values = form.watch();
  const [rateBump, setRateBump] = useState(0);
  const isInvestor = values.borrowerType === "investor";

  const baseMetrics = useMemo(() => calculateMetrics(values, { rateBump: 0, rentGrowth: 0 }), [values]);
  const scenarioMetrics = useMemo(
    () => calculateMetrics(values, { rateBump, rentGrowth: values.rentGrowth / 100 }),
    [values, rateBump],
  );

  const currency = NZ_CURRENCY;

  const schedulePreview = scenarioMetrics.schedule.slice(0, 24);
  const scheduleSummary = summarizeSchedule(scenarioMetrics.schedule);

  const interestButtons = [0, 0.0025, 0.005, 0.01];

  const cashflowColor = scenarioMetrics.netCashMonthly >= 0 ? "text-emerald-600" : "text-rose-600";
  const lvrExceeded = scenarioMetrics.lvr > scenarioMetrics.lvrLimit;

  const handlePdf = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_20%_20%,#e0f2fe,transparent_25%),radial-gradient(circle_at_80%_0,#c7d2fe,transparent_25%)] text-slate-900">
      <main className="mx-auto flex max-w-screen-2xl flex-col gap-8 px-4 py-8 pb-24 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-sm backdrop-blur">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="info">Public release · 2026</Badge>
            <Badge variant="neutral">No login required</Badge>
          </div>
          <div className="grid gap-3 sm:grid-cols-[2fr,1fr] sm:items-end">
            <div className="space-y-2">
              <h1 className="text-3xl font-semibold leading-tight text-slate-900 sm:text-4xl">
                Investor-grade real estate model
              </h1>
              <p className="text-base text-slate-600 sm:text-lg">
                Live cashflow, cap rate, cash-on-cash, amortization, and what-if scenarios tuned for 2026 financing.
              </p>
            </div>
            <div className="flex items-center justify-end gap-3">
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2 py-1 shadow-sm">
                {(["owner", "investor"] as BorrowerType[]).map((type) => (
                  <Button
                    key={type}
                    size="sm"
                    variant={values.borrowerType === type ? "primary" : "ghost"}
                    onClick={() => {
                      form.setValue("borrowerType", type);
                      if (type === "owner") {
                        form.setValue("rentAmount", 0, { shouldValidate: true });
                        form.setValue("vacancyValue", 0, { shouldValidate: true });
                        form.setValue("healthyHomesEnabled", false);
                        form.setValue("holdingYears", 0);
                      } else {
                        if (values.rentAmount === 0) form.setValue("rentAmount", 780, { shouldValidate: true });
                        if (values.vacancyValue === 0) form.setValue("vacancyValue", 5, { shouldValidate: true });
                        form.setValue("holdingYears", 7);
                      }
                    }}
                  >
                    {type === "owner" ? "Owner-occupier" : "Investor"}
                  </Button>
                ))}
              </div>
              <Button variant="outline" onClick={handlePdf}>Export PDF</Button>
            </div>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.6fr,1fr]">
          <div className="flex flex-col gap-6">
            <Card className="p-6">
              <SectionTitle title="Property & purchase" kicker="Inputs" />
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Purchase price" htmlFor="purchasePrice">
                  <Input id="purchasePrice" type="number" step="1000" {...form.register("purchasePrice", { valueAsNumber: true })} />
                </Field>
                <Field label="Deposit mode">
                  <Select
                    value={values.depositMode}
                    onChange={(e) => form.setValue("depositMode", e.target.value as FormValues["depositMode"])}
                  >
                    <option value="percent">Percent</option>
                    <option value="fixed">Fixed amount</option>
                  </Select>
                </Field>
                {values.depositMode === "percent" ? (
                  <Field label="Deposit %">
                    <Input type="number" step="0.1" {...form.register("depositPercent", { valueAsNumber: true })} />
                  </Field>
                ) : (
                  <Field label="Deposit amount">
                    <Input type="number" step="1000" {...form.register("depositAmount", { valueAsNumber: true })} />
                  </Field>
                )}
                <Field label="Legal fees">
                  <Input type="number" step="100" {...form.register("legalFees", { valueAsNumber: true })} />
                </Field>
                <Field label="Inspections">
                  <Input type="number" step="100" {...form.register("inspections", { valueAsNumber: true })} />
                </Field>
                <Field label="Stamp duty / transfer tax">
                  <Input type="number" step="100" {...form.register("stampDuty", { valueAsNumber: true })} />
                </Field>
              </div>
            </Card>

            <Card className="p-6">
              <SectionTitle title="Financing" kicker="Loan" />
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="NZ bank preset" hint="Rates are indicative only and may differ from advertised rates.">
                  <Select
                    value={values.bank}
                    onChange={(e) => {
                      const bank = e.target.value as NzBank;
                      const preset = nzBanks[bank];
                      form.setValue("bank", bank);
                      form.setValue("interestRate", preset.defaultRate, { shouldValidate: true });
                      form.setValue("floatingRate", preset.floatingRate ?? preset.defaultRate, { shouldValidate: true });
                      form.setValue("repaymentFrequency", preset.defaultRepaymentFrequency, { shouldValidate: true });
                    }}
                  >
                    <option value="ANZ">ANZ</option>
                    <option value="ASB">ASB</option>
                    <option value="BNZ">BNZ</option>
                    <option value="Westpac">Westpac</option>
                  </Select>
                </Field>
                <Field label="Interest rate % (fixed)">
                  <Input type="number" step="0.01" {...form.register("interestRate", { valueAsNumber: true })} />
                </Field>
                <Field label="Floating reference %">
                  <Input type="number" step="0.01" {...form.register("floatingRate", { valueAsNumber: true })} />
                </Field>
                <Field label="Rate type">
                  <Select value={values.rateType} onChange={(e) => form.setValue("rateType", e.target.value as FormValues["rateType"])}>
                    <option value="fixed">Fixed</option>
                    <option value="variable">Variable</option>
                  </Select>
                </Field>
                <Field label="Loan term (years)">
                  <Input type="number" step="1" {...form.register("termYears", { valueAsNumber: true })} />
                </Field>
                <Field label="Repayment frequency">
                  <Select
                    value={values.repaymentFrequency}
                    onChange={(e) => form.setValue("repaymentFrequency", e.target.value as RepaymentFrequency)}
                  >
                    <option value="monthly">Monthly</option>
                    <option value="fortnightly">Fortnightly</option>
                    <option value="weekly">Weekly</option>
                  </Select>
                </Field>
                <Field label="Extra principal per payment" hint="Applied to every scheduled repayment">
                  <Input type="number" step="50" {...form.register("extraPrincipal", { valueAsNumber: true })} />
                </Field>
              </div>
              <div className="mt-4 flex flex-wrap gap-3 text-sm text-slate-700">
                <Badge variant={scenarioMetrics.lvr > scenarioMetrics.lvrLimit ? "danger" : "success"}>
                  LVR {formatPercent(scenarioMetrics.lvr)} (max {formatPercent(scenarioMetrics.lvrLimit)})
                </Badge>
                <span className="text-slate-500">Borrower type and bank presets adjust max LVR.</span>
              </div>
            </Card>

            <Card className="p-6">
              <SectionTitle title="Income & vacancy" kicker="Rent" />
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Rent amount">
                  <Input type="number" step="50" disabled={!isInvestor} {...form.register("rentAmount", { valueAsNumber: true })} />
                </Field>
                <Field label="Rent frequency">
                  <Select disabled={!isInvestor} value={values.rentFrequency} onChange={(e) => form.setValue("rentFrequency", e.target.value as RentFrequency)}>
                    <option value="monthly">Monthly</option>
                    <option value="weekly">Weekly</option>
                  </Select>
                </Field>
                <Field label="Vacancy mode">
                  <Select disabled={!isInvestor} value={values.vacancyMode} onChange={(e) => form.setValue("vacancyMode", e.target.value as FormValues["vacancyMode"])}>
                    <option value="percent">Percent of rent</option>
                    <option value="weeks">Weeks per year</option>
                  </Select>
                </Field>
                <Field label={values.vacancyMode === "percent" ? "Vacancy %" : "Vacancy weeks"}>
                  <Input type="number" step="0.5" disabled={!isInvestor} {...form.register("vacancyValue", { valueAsNumber: true })} />
                </Field>
              </div>
            </Card>

            <Card className="p-6">
              <SectionTitle title="Operating expenses" kicker="Opex" />
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Property taxes (annual)">
                  <Input type="number" step="100" {...form.register("propertyTaxesAnnual", { valueAsNumber: true })} />
                </Field>
                <Field label="Insurance (annual)">
                  <Input type="number" step="50" {...form.register("insuranceAnnual", { valueAsNumber: true })} />
                </Field>
                <Field label="Maintenance mode">
                  <Select value={values.maintenanceMode} onChange={(e) => form.setValue("maintenanceMode", e.target.value as FormValues["maintenanceMode"])}>
                    <option value="percent">% of property value</option>
                    <option value="fixed">Fixed monthly</option>
                  </Select>
                </Field>
                <Field label={values.maintenanceMode === "percent" ? "Maintenance %" : "Maintenance monthly"}>
                  <Input type="number" step="0.1" {...form.register("maintenanceValue", { valueAsNumber: true })} />
                </Field>
                <Field label="Management fee % of rent">
                  <Input type="number" step="0.1" disabled={!isInvestor} {...form.register("managementFeePercent", { valueAsNumber: true })} />
                </Field>
                <Field label="HOA / body corporate (monthly)">
                  <Input type="number" step="10" {...form.register("hoaMonthly", { valueAsNumber: true })} />
                </Field>
                <Field label="Other expenses (monthly)">
                  <Input type="number" step="10" {...form.register("otherExpensesMonthly", { valueAsNumber: true })} />
                </Field>
              </div>
            </Card>

            <Card className="p-6">
              <details className="group" open={isInvestor}>
                <summary className="flex cursor-pointer items-center justify-between gap-2">
                  <SectionTitle title="Healthy Homes compliance" kicker="NZ" />
                  <Badge variant={values.healthyHomesEnabled ? "info" : "neutral"}>{values.healthyHomesEnabled ? "Enabled" : "Disabled"}</Badge>
                </summary>
                <div className="mt-4 space-y-4">
                  <div className="flex items-center gap-3">
                    <input
                      id="healthyHomesEnabled"
                      type="checkbox"
                      className="h-4 w-4 rounded border-slate-300"
                      checked={values.healthyHomesEnabled}
                      disabled={!isInvestor}
                      onChange={(e) => form.setValue("healthyHomesEnabled", e.target.checked)}
                    />
                    <Label htmlFor="healthyHomesEnabled">Apply Healthy Homes compliance costs</Label>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <Field label="Heating (annual)">
                      <Input type="number" step="50" disabled={!isInvestor || !values.healthyHomesEnabled} {...form.register("healthyHeatingAnnual", { valueAsNumber: true })} />
                    </Field>
                    <Field label="Insulation (annual)">
                      <Input type="number" step="50" disabled={!isInvestor || !values.healthyHomesEnabled} {...form.register("healthyInsulationAnnual", { valueAsNumber: true })} />
                    </Field>
                    <Field label="Ventilation (annual)">
                      <Input type="number" step="50" disabled={!isInvestor || !values.healthyHomesEnabled} {...form.register("healthyVentilationAnnual", { valueAsNumber: true })} />
                    </Field>
                    <Field label="Moisture & drainage (annual)">
                      <Input type="number" step="50" disabled={!isInvestor || !values.healthyHomesEnabled} {...form.register("healthyMoistureAnnual", { valueAsNumber: true })} />
                    </Field>
                    <Field label="Maintenance allowance (annual)">
                      <Input type="number" step="50" disabled={!isInvestor || !values.healthyHomesEnabled} {...form.register("healthyMaintenanceAnnual", { valueAsNumber: true })} />
                    </Field>
                    <Field label="Upfront compliance">
                      <Input type="number" step="100" disabled={!isInvestor || !values.healthyHomesEnabled} {...form.register("healthyUpfront", { valueAsNumber: true })} />
                    </Field>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                    <Badge variant="warning">Compliance impact</Badge>
                    <span>Annual cost: {formatCurrency(currency, scenarioMetrics.complianceAnnual)}</span>
                    {scenarioMetrics.compliancePaybackYears ? (
                      <span>Payback period: {scenarioMetrics.compliancePaybackYears.toFixed(1)} yrs</span>
                    ) : null}
                    <p className="text-xs text-amber-700">Costs are estimates only. Actual compliance requirements vary by property.</p>
                  </div>
                </div>
              </details>
            </Card>

            <Card className="p-6">
              <SectionTitle title="Growth & what-ifs" kicker="Scenarios" />
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Appreciation % (annual)">
                  <Input type="number" step="0.1" {...form.register("appreciationRate", { valueAsNumber: true })} />
                </Field>
                <Field label="Rent growth % (what-if)" hint="Applied to scenario run">
                  <div className="space-y-2">
                    <Slider
                      min={0}
                      max={5}
                      step={0.1}
                      value={values.rentGrowth}
                      disabled={!isInvestor}
                      onChange={(e) => form.setValue("rentGrowth", Number(e.target.value), { shouldValidate: true })}
                      showValue
                    />
                    <p className="text-xs text-slate-500">{values.rentGrowth.toFixed(1)}% rent growth applied to scenario output.</p>
                  </div>
                </Field>
                <Field label="Interest rate bump" hint="Stress test">
                  <div className="flex flex-wrap gap-2">
                    {interestButtons.map((bump) => (
                      <Button
                        key={bump}
                        variant={rateBump === bump ? "primary" : "outline"}
                        size="sm"
                        onClick={() => setRateBump(bump)}
                      >
                        {bump === 0 ? "Base" : `+${(bump * 100).toFixed(2)}%`}
                      </Button>
                    ))}
                  </div>
                </Field>
              </div>
            </Card>

            <Card className="p-6">
              <details className="group" open={isInvestor}>
                <summary className="flex cursor-pointer items-center justify-between gap-2">
                  <SectionTitle title="Bright-line scenario" kicker="Info-only" />
                  <Badge variant={scenarioMetrics.brightlineApplies ? "warning" : "neutral"}>
                    {scenarioMetrics.brightlineApplies ? "Bright-line may apply" : "Outside bright-line"}
                  </Badge>
                </summary>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Intended holding period (years)">
                    <Input type="number" step="0.5" disabled={!isInvestor} {...form.register("holdingYears", { valueAsNumber: true })} />
                  </Field>
                  <Field label="Expected sale price">
                    <Input type="number" step="10000" disabled={!isInvestor} {...form.register("expectedSalePrice", { valueAsNumber: true })} />
                  </Field>
                  <Field label="Purchase price (for reference)">
                    <Input type="number" step="1000" disabled value={values.purchasePrice} />
                  </Field>
                </div>
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                  <p>Bright-line period: {BRIGHTLINE_YEARS} years.</p>
                  {scenarioMetrics.brightlineApplies ? (
                    <p className="text-amber-700">Bright-line may apply. Estimated taxable gain (no tax applied): {formatCurrency(currency, scenarioMetrics.brightlineGain)}.</p>
                  ) : (
                    <p className="text-slate-600">Holding beyond bright-line threshold based on supplied horizon.</p>
                  )}
                  <p className="text-xs text-amber-700 mt-2">Bright-line estimates are informational only. Consult a tax professional.</p>
                </div>
              </details>
            </Card>
          </div>

          <div className="flex flex-col gap-4 lg:sticky lg:top-6">
            <Card className="p-6">
              <SectionTitle
                title="Summary"
                kicker="Outputs"
                right={
                  isInvestor ? (
                    <Badge variant={scenarioMetrics.netCashAnnual >= 0 ? "success" : "danger"}>{scenarioMetrics.netCashAnnual >= 0 ? "Positive" : "Negative"} cashflow</Badge>
                  ) : (
                    <Badge variant={lvrExceeded ? "danger" : "success"}>{lvrExceeded ? "Tight LVR" : "Within LVR"}</Badge>
                  )
                }
              />
              {isInvestor ? (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4 text-white shadow-lg">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-200">Net cash flow</p>
                    <p className={cn("text-3xl font-semibold", cashflowColor)}>{formatCurrency(currency, scenarioMetrics.netCashMonthly)} /mo</p>
                    <p className="text-sm text-slate-200">{formatCurrency(currency, scenarioMetrics.netCashAnnual)} /yr after debt + opex + vacancy</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Cap rate</p>
                    <p className="text-3xl font-semibold text-slate-900">{formatPercent(scenarioMetrics.capRate)}</p>
                    <p className="text-sm text-slate-600">NOI / purchase price. Cash-on-cash {formatPercent(scenarioMetrics.cashOnCash)}.</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Cash invested</p>
                    <p className="text-2xl font-semibold text-slate-900">{formatCurrency(currency, scenarioMetrics.cashInvested)}</p>
                    <p className="text-sm text-slate-600">Deposit + closing costs. Annual ROI {formatPercent(scenarioMetrics.totalRoi)}.</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Equity</p>
                    <p className="text-2xl font-semibold text-slate-900">{formatCurrency(currency, scenarioMetrics.equityYear5)}</p>
                    <p className="text-sm text-slate-600">Year 5 projected (appreciation + amortization).</p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4 text-white shadow-lg">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-200">Housing cost</p>
                    <p className="text-3xl font-semibold text-white">{formatCurrency(currency, scenarioMetrics.ownerHousingAnnual / 12)} /mo</p>
                    <p className="text-sm text-slate-200">{formatCurrency(currency, scenarioMetrics.ownerHousingAnnual)} /yr including debt, insurance, opex.</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500">LVR check</p>
                    <p className="text-2xl font-semibold text-slate-900">{formatPercent(scenarioMetrics.lvr)}</p>
                    <p className="text-sm text-slate-600">Max allowed {formatPercent(scenarioMetrics.lvrLimit)}. Adjust deposit to comply.</p>
                  </div>
                </div>
              )}
            </Card>

            {isInvestor ? (
              <>
                <Card className="p-6">
                  <SectionTitle title="What-if deltas" kicker="Scenario" />
                  <div className="mt-4 space-y-3 text-sm text-slate-700">
                    <div className="flex items-center justify-between">
                      <span>Interest bump {rateBump === 0 ? "(base)" : `(+${(rateBump * 100).toFixed(2)}%)`}</span>
                      <span className={scenarioMetrics.netCashAnnual - baseMetrics.netCashAnnual >= 0 ? "text-emerald-600" : "text-rose-600"}>
                        {formatCurrency(currency, scenarioMetrics.netCashAnnual - baseMetrics.netCashAnnual)} /yr delta
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Rent growth applied</span>
                      <span className="text-slate-900">{values.rentGrowth.toFixed(1)}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Extra principal per payment</span>
                      <span className="text-slate-900">{formatCurrency(currency, values.extraPrincipal)}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                      Total interest saved vs base: {formatCurrency(currency, baseMetrics.schedule.reduce((sum, p) => sum + p.interest, 0) - scenarioMetrics.schedule.reduce((sum, p) => sum + p.interest, 0))}
                      <br />
                      Term reduction: {Math.max(0, baseMetrics.schedule.length - scenarioMetrics.schedule.length)} payments.
                    </div>
                  </div>
                </Card>

                <Card className="p-6">
                  <SectionTitle title="Tax estimation" kicker="Advisory" />
                  <div className="mt-4 space-y-3 text-sm text-slate-700">
                    <div className="flex items-center justify-between">
                      <span>Interest deductibility (yr 1 est.)</span>
                      <span className="text-slate-900">{formatCurrency(currency, scenarioMetrics.interestYearOne)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Depreciation placeholder</span>
                      <span className="text-slate-900">{formatCurrency(currency, values.purchasePrice * 0.02)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Taxable NOI (pre deductions)</span>
                      <span className="text-slate-900">{formatCurrency(currency, scenarioMetrics.noiAnnual)}</span>
                    </div>
                    <p className="text-xs text-amber-700">Estimates only. Consult a qualified accountant.</p>
                  </div>
                </Card>
              </>
            ) : null}
          </div>
        </div>

        <Card className="p-6">
          <SectionTitle title="Amortization & payments" kicker="Schedule" />
          <div className="mt-4 grid gap-6 lg:grid-cols-[1.2fr,1fr]">
            <div className="space-y-3">
              <div className="h-28 overflow-hidden rounded-2xl bg-gradient-to-r from-sky-50 via-slate-50 to-emerald-50 p-4 shadow-inner">
                <p className="text-sm font-semibold text-slate-800">Payment mix</p>
                <div className="mt-3 flex h-10 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                  {schedulePreview.slice(0, 12).map((p) => {
                    const principalRatio = p.principal / p.totalPayment || 0;
                    return (
                      <div
                        key={p.period}
                        className="flex-1"
                        style={{
                          background: `linear-gradient(180deg, rgba(14,165,233,0.25) 0%, rgba(14,165,233,0.25) ${principalRatio * 100}%, rgba(15,118,110,0.15) ${principalRatio * 100}%, rgba(15,118,110,0.15) 100%)`,
                        }}
                      />
                    );
                  })}
                </div>
                <p className="text-xs text-slate-500">Early payments are mostly interest; principal share grows over time.</p>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white/90 shadow-sm">
                <div className="grid grid-cols-5 bg-slate-50 px-4 py-2 text-xs font-semibold uppercase text-slate-600">
                  <span>Period</span>
                  <span className="text-right">Payment</span>
                  <span className="text-right">Principal</span>
                  <span className="text-right">Interest</span>
                  <span className="text-right">Balance</span>
                </div>
                <div className="divide-y divide-slate-100 text-sm">
                  {schedulePreview.map((row) => (
                    <div key={row.period} className="grid grid-cols-5 px-4 py-2">
                      <span className="text-slate-600">{row.period}</span>
                      <span className="text-right text-slate-900">{formatCurrency(currency, row.totalPayment)}</span>
                      <span className="text-right text-slate-900">{formatCurrency(currency, row.principal)}</span>
                      <span className="text-right text-slate-900">{formatCurrency(currency, row.interest)}</span>
                      <span className="text-right text-slate-600">{formatCurrency(currency, row.balance)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Payment per {values.repaymentFrequency}</span>
                <span className="text-lg font-semibold text-slate-900">{formatCurrency(currency, scenarioMetrics.paymentPerPeriod)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Total interest (life)</span>
                <span className="text-lg font-semibold text-slate-900">{formatCurrency(currency, scheduleSummary.totalInterest)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Remaining balance year 5</span>
                <span className="text-lg font-semibold text-slate-900">{formatCurrency(currency, scenarioMetrics.remainingBalanceYear5)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Term length (payments)</span>
                <span className="text-lg font-semibold text-slate-900">{scenarioMetrics.schedule.length}</span>
              </div>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}
