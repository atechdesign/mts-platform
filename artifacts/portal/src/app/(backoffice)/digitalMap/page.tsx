"use client";

import DigitalMapArea from "@/shared/components/global/DigitalMapArea";
import { useEffect } from "react";
import useDigitalMap from "@/features/digitalMap/hook/useDigitalMap";
import { CircularProgress } from "@mui/material";

export default function DigitalMap() {
  const { dataDigitalMapArea, getDataDigitalMapArea, loading } =
    useDigitalMap();

  useEffect(() => {
    getDataDigitalMapArea();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <div className="container max-w-screen-2xl px-4 mx-auto">
        {loading ? (
          <div className="flex items-center justify-center h-screen">
            <CircularProgress />
          </div>
        ) : (
          <DigitalMapArea
            height={"90vh"}
            dataDigitalMapArea={dataDigitalMapArea}
          />
        )}
      </div>
    </div>
  );
}
