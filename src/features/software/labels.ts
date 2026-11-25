import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];
export type LicensingModel = Enums["licensing_model"];
export type BillingPeriod = Enums["billing_period"];
export type SubscriptionStatus = Enums["subscription_status"];

export const licensingModelLabels: Record<LicensingModel, string> = {
  per_seat: "Per användare",
  company_wide: "Hela företaget",
};

export const billingPeriodLabels: Record<BillingPeriod, string> = {
  monthly: "Per månad",
  yearly: "Per år",
};

// Short form after an amount: "1 200,00 kr / månad".
export const billingPeriodSuffix: Record<BillingPeriod, string> = {
  monthly: "/ månad",
  yearly: "/ år",
};

export const subscriptionStatusLabels: Record<SubscriptionStatus, string> = {
  active: "Aktivt",
  cancelled: "Uppsagt",
};

export const licensingModels = Object.keys(licensingModelLabels) as LicensingModel[];
export const billingPeriods = Object.keys(billingPeriodLabels) as BillingPeriod[];
export const subscriptionStatuses = Object.keys(subscriptionStatusLabels) as SubscriptionStatus[];
