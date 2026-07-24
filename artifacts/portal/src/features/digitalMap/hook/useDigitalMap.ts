import { useState } from "react";
import { DigitalMap as DigitalMapType } from "@/shared/types/digitalMap";
import { digitalService } from "../service/digitalservice";
import { useAppSelector } from "@/shared/store/index";

export default function useDigitalMap() {
  const { dataUser } = useAppSelector((state) => state.global);
  const [dataDigitalMapArea, setDataDigitalMapArea] = useState<
    DigitalMapType[]
  >([]);
  const [loading, setLoading] = useState(false);
  const getDataDigitalMapArea = async () => {
    try {
      setLoading(true);
      const data = await digitalService.getDigitalMapArea(
        dataUser?.company_detail?.id || "",
      );
      const format =
        data.map((item) => {
          return {
            id: item.verification_id,
            name: item.company_name,
            description: item.project_name,
            coordinates: item.location_details,
            is_own_company: item.is_own_company,
          };
        }) || [];
      setDataDigitalMapArea(format);
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };
  return {
    dataDigitalMapArea,
    getDataDigitalMapArea,
    loading,
  };
}
