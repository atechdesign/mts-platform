import React from "react";
import { MineralMovementCard } from "./MineralMovementCard";
import { SkeletonPanel } from "./DashboardSkeleton";

export const MineralsGroup = ({
  dashboardData,
  isLoading,
  periodLabel,
}: {
  dashboardData: any;
  isLoading: boolean;
  periodLabel?: string;
}) => {
  if (isLoading) return <SkeletonPanel className="h-96 col-span-2" />;

  return (
    <MineralMovementCard
      dashboardData={dashboardData}
      isLoading={isLoading}
      periodLabel={periodLabel}
    />
  );
};
