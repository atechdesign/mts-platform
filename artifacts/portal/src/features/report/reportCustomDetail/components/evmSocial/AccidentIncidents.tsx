"use client";

import { EditOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import {
  MonthlyReport,
  Incidents,
} from "@/shared/types/report/custom/reportCustom";
import { useEffect, useState } from "react";
import { checkRole, formatDate } from "@/shared/hooks/global";
import EditIncidentsDialog from "./EditIncidentsDialog";
import { monthlyDetailService } from "../../service/monthlyDetailService";
import { useParams } from "next/navigation";

export default function AccidentIncidents({
  dataDetail,
}: Readonly<{ dataDetail: MonthlyReport | null }>) {
  const [dataInfo, setDataInfo] = useState<Incidents | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const params = useParams();

  useEffect(() => {
    if (dataDetail?.step6?.accident_incidents) {
      setDataInfo(dataDetail.step6.accident_incidents);
    }
  }, [dataDetail]);

  const handleSave = async (data: Incidents) => {
    setDataInfo(data);
    try {
      const body = {
        section: "accident_incidents",
        data: {
          accident_incidents: {
            ...data,
          },
        },
      };
      await monthlyDetailService.updateMonthlyReportInfo(
        params.id as string,
        body
      );
    } catch (e) {
      console.log(e);
    }
  };

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h6 className="text-[#202020] text-lg !font-bold">
          2. ສະພາບເຫດການເກີດອຸບັດຕິເຫດ
        </h6>
        {checkRole(dataDetail?.status || "", "PENDING") && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<EditOutlined />}
            className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white"
            onClick={() => setOpenDialog(true)}
          >
            ແກ້ໄຂ
          </Button>
        )}
      </div>
      <div className="border border-[#DEDDFF] rounded-[12px] p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-[#616161] mb-1">ເຫດການທີ່ເກີດຂຶ້ນ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {dataInfo?.event || "-"}
            </p>
          </div>
          <div>
            <p className="text-sm text-[#616161] mb-1">ຈຳນວນຄັ້ງທີ່ເກີດຂຶ້ນ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {dataInfo?.count?.toLocaleString() || "-"}
            </p>
          </div>
          <div>
            <p className="text-sm text-[#616161] mb-1">ສະຖານທີ່ເກີດເຫດ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {dataInfo?.location || "-"}
            </p>
          </div>
          <div>
            <p className="text-sm text-[#616161] mb-1">ວັນທີເກີດເຫດ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {formatDate(dataInfo?.incident_date || "") || "-"}
            </p>
          </div>
          <div>
            <p className="text-sm text-[#616161] mb-1">ມີຜົນກະທົບແນວໃດ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {dataInfo?.impact || "-"}
            </p>
          </div>
          <div>
            <p className="text-sm text-[#616161] mb-1">ໄດ້ແກ້ໄຂແນວໃດ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {dataInfo?.resolution || "-"}
            </p>
          </div>
        </div>
      </div>
      {/* Edit Dialog */}
      <EditIncidentsDialog
        open={openDialog}
        onClose={() => setOpenDialog(false)}
        data={dataInfo}
        onSave={handleSave}
        title="ແກ້ໄຂສະພາບເຫດການເກີດອຸບັດຕິເຫດ"
      />
    </section>
  );
}
