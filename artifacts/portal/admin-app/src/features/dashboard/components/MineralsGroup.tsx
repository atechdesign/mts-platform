import React from "react";
import { MineralMovementCard } from "./MineralMovementCard";

export const MineralsGroup = ({
  dashboardData,
  isLoading,
}: {
  dashboardData: any;
  isLoading: boolean;
}) => {
  if (isLoading)
    return (
      <div className="h-48 animate-pulse bg-white rounded-xl col-span-2"></div>
    );

  return (
    <MineralMovementCard dashboardData={dashboardData} isLoading={isLoading} />
  );
};
