"use client";

import ConcessionInfo from "./ConcessionInfo";
// components
import InvestmentInfo from "./InvestmentInfo";
import MineralParkInfo from "./MineralParkInfo";

export default function ConcessionMain() {
  return (
    <div className="space-y-4 container max-w-screen-2xl mx-auto">
      <InvestmentInfo />
      <ConcessionInfo />
      <MineralParkInfo />
    </div>
  );
}
