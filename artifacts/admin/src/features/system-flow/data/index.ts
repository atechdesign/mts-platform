import type { FlowDefinition } from "../types";
import { overviewFlow } from "./overview.flow";
import { registrationFlow } from "./registration.flow";
import { quotaFlow } from "./quota.flow";
import { calculationFlow } from "./calculation.flow";
import { paymentFlow } from "./payment.flow";
import { epermitFlow } from "./epermit.flow";
import { transportFlow } from "./transport.flow";
import { stockFlow } from "./stock.flow";
import { integrationsFlow } from "./integrations.flow";
import { statusCalculationFlow } from "./status-calculation.flow";
import { statusPermitFlow } from "./status-permit.flow";
import { statusQuotaFlow } from "./status-quota.flow";

// Order = the business chain order; the selector groups by category.
export const FLOW_REGISTRY: FlowDefinition[] = [
  overviewFlow,
  registrationFlow,
  quotaFlow,
  calculationFlow,
  paymentFlow,
  epermitFlow,
  transportFlow,
  stockFlow,
  integrationsFlow,
  statusCalculationFlow,
  statusPermitFlow,
  statusQuotaFlow,
];

export const FLOW_IDS = FLOW_REGISTRY.map((f) => f.id);
