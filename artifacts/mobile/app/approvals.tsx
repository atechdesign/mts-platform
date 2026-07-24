// Shared approval inbox route — reachable from the officer/minister hub
// (app/(officer)/mywork.tsx) so approvers get the same 8-domain inbox the
// admin tab uses (registration, verification, mining plans, quota, sales
// declaration, calculation, movement, permit). Role enforcement happens
// server-side per workflow step.
export { default } from "@/components/ApprovalInbox";
