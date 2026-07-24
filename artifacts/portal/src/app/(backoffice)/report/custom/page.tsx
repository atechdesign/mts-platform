"use client";

import CardReport from "@/features/report/components/CardReport";
import {
  PostAddOutlined,
  SearchOutlined,
  VerticalAlignBottomRounded,
  VerticalAlignTopRounded,
} from "@mui/icons-material";
import { Button, Chip, IconButton } from "@mui/material";
import useReportCustom from "@/features/report/reportCustom/hook/useReporCustom";
import InputTextfield from "@/shared/components/global/InputTextfield";
import EyeIcon from "@/assets/icons/report/eyeIcon";
import Pagination from "@/shared/components/global/Pagination";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  checkRole,
  formatDate,
  formatDateTime,
  getColorStatus,
  getTextStatus,
} from "@/shared/hooks/global";
import DelIcon from "@/assets/icons/delIcon";
import { useAppSelector } from "@/shared/store/index";

export default function ReportCustom() {
  const router = useRouter();
  const { dataUser } = useAppSelector((state) => state?.global);
  const {
    dataCard,
    getListMonthlyReport,
    loading,
    search,
    setSearch,
    page,
    setPage,
    limit,
    setLimit,
    totalItem,
    dataMonthlyReport,
    onDeleteItem,
  } = useReportCustom();
  useEffect(() => {
    getListMonthlyReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);
  useEffect(() => {
    setPage(1);
    getListMonthlyReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limit]);
  useEffect(() => {
    getListMonthlyReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section>
      <div className="container max-w-screen-2xl mx-auto px-4 mb-64">
        <h6 className="text-[#616161] dark:text-slate-300 text-md mt-2">ຈັດການລາຍງານ</h6>
        <div className="md:flex justify-between items-center mb-4 mt-2">
          <h2 className="text-lg md:text-xl font-bold">
            ຈັດການລາຍງານ {dataUser?.role}
          </h2>
          {checkRole(dataUser?.role || "", "staff") && (
            <div className="flex justify-center items-center gap-4 mt-4 md:mt-0">
              <Button
                variant="outlined"
                className="!border-[#DEDDFF] dark:border-slate-700 !bg-white dark:bg-slate-800 !rounded-xl"
                startIcon={<VerticalAlignTopRounded />}
              >
                ນຳເຂົ້າເອກະສານບລາຍງານ
              </Button>
              <Button
                variant="contained"
                color="primary"
                className="!rounded-xl"
                startIcon={<PostAddOutlined />}
                disableElevation
                onClick={() => router.push("/report/custom/form")}
              >
                ສ້າງລາຍງານ
              </Button>
            </div>
          )}
        </div>
        <div className=" grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2 md:gap-4">
          {dataCard.map((item) => (
            <CardReport key={item.title} {...item} />
          ))}
        </div>
        {/* table */}
        <div className="mt-4">
          <div className="border border-[#DEDDFF] dark:border-slate-700 rounded-t-xl bg-white dark:bg-slate-800 min-h-[400px] shadow-verify">
            <div className="p-3 flex md:flex-row flex-col justify-between items-center gap-6 md:gap-0">
              <div className="flex items-center gap-2 w-full">
                <div className="w-full max-w-[350px]">
                  <InputTextfield
                    placeholder="ຄົ້ນຫາ"
                    value={search}
                    onChange={setSearch}
                    startIcon={<SearchOutlined />}
                    disabled={loading}
                    onEnter={getListMonthlyReport}
                    data_testid="search-input"
                  />
                </div>
                <div className="border !border-[#DEDDFF] dark:border-slate-700 !bg-white dark:bg-slate-800 !rounded-xl h-10 w-10 flex items-center justify-center">
                  <IconButton
                    size="small"
                    color="primary"
                    disabled={loading}
                    onClick={getListMonthlyReport}
                  >
                    <SearchOutlined />
                  </IconButton>
                </div>
              </div>
              {/* btn download */}
              <div className="w-full flex justify-end">
                <Button
                  variant="outlined"
                  className="!border-[#DEDDFF] dark:border-slate-700 !bg-white dark:bg-slate-800 !rounded-xl"
                  startIcon={<VerticalAlignBottomRounded />}
                >
                  ດາວໂຫຼດ
                </Button>
              </div>
            </div>
            {/* Mobile Card View */}
            <div className="block md:hidden p-3 space-y-3">
              {dataMonthlyReport?.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  ບໍ່ມີຂໍ້ມູນ
                </div>
              ) : (
                dataMonthlyReport.map((elm, idx) => (
                  <div
                    key={elm.id}
                    className="border border-[#DEDDFF] dark:border-slate-700 rounded-xl p-4 bg-white dark:bg-slate-800 hover:shadow-md transition-shadow"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-sm font-bold text-gray-500">
                        #{(page - 1) * limit + idx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <Chip
                          label={getTextStatus(elm.status)}
                          className={`${getColorStatus(elm.status)} !rounded-xl !text-xs`}
                          size="small"
                        />
                        {elm?.status === "REJECTED" && (
                          <IconButton
                            size="small"
                            onClick={() => onDeleteItem(elm?.id || "")}
                            className="!h-8 !w-8 !rounded-lg !p-0"
                          >
                            <div className="h-8 w-8 border-[#FFECEC] border text-red-500 rounded-lg flex items-center justify-center">
                              <DelIcon />
                            </div>
                          </IconButton>
                        )}
                      </div>
                    </div>
                    <h3 className="text-sm font-medium line-clamp-2 mb-2">
                      {elm.report_info?.report_title}
                    </h3>
                    <div className="text-xs text-gray-600 space-y-1 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-gray-400">ໄລຍະເວລາ:</span>
                        <span className="font-medium">
                          {formatDate(elm.report_info?.report_start_date)} -{" "}
                          {formatDate(elm.report_info?.report_end_date)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-gray-400">ອັບເດດລ່າສຸດ:</span>
                        <span className="font-medium">
                          {formatDate(elm?.status_updated_at)}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="outlined"
                      fullWidth
                      className="!border-[#DEDDFF] dark:border-slate-700 !bg-white dark:bg-slate-800 !rounded-xl !text-sm"
                      startIcon={<EyeIcon />}
                      onClick={() => router.push(`/report/custom/${elm.id}`)}
                    >
                      ເບິ່ງລາຍລະອຽດ
                    </Button>
                  </div>
                ))
              )}
            </div>
            {/* Desktop Table View */}
            <div className="report-table hidden md:block">
              <table className="text-sm">
                <thead>
                  <tr className="bg-[#F1F0FFFC]">
                    <th className="w-[80px]">ລ/ດ</th>
                    <th className="text-left w-[350px]">ຫົວຂໍ້ລາຍງານ</th>
                    <th>ຊ່ວງໄລຍະເວລາການລາຍງານ</th>
                    <th className="w-[150px]">ສະຖານະ</th>
                    <th>ອັບເດດລ່າສຸດ</th>
                    <th className="w-[200px]">ຈັດການ</th>
                  </tr>
                </thead>
                <tbody>
                  {dataMonthlyReport?.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center">
                        ບໍ່ມີຂໍ້ມູນ
                      </td>
                    </tr>
                  ) : (
                    dataMonthlyReport.map((elm, idx) => (
                      <tr
                        key={elm.id}
                        className="border-b border-[#DEDDFF] dark:border-slate-700 hover:bg-[#f9f9f9]"
                      >
                        <td className="text-center">
                          {(page - 1) * limit + idx + 1}
                        </td>
                        <td>
                          <span className="line-clamp-2">
                            {elm.report_info?.report_title}
                          </span>
                        </td>
                        <td className="text-center">
                          {formatDate(elm.report_info?.report_start_date)} -{" "}
                          {formatDate(elm.report_info?.report_end_date)}
                        </td>
                        <td className="text-center">
                          <Chip
                            label={getTextStatus(elm.status)}
                            className={`${getColorStatus(elm.status)} !rounded-xl`}
                          />
                        </td>
                        <td className="text-center">
                          {formatDateTime(elm?.status_updated_at)}
                        </td>
                        <td className="space-x-2">
                          <Button
                            variant="outlined"
                            className="!border-[#DEDDFF] dark:border-slate-700 !bg-white dark:bg-slate-800 !rounded-xl !text-sm"
                            startIcon={<EyeIcon />}
                            onClick={() =>
                              router.push(`/report/custom/${elm.id}`)
                            }
                          >
                            ເບິ່ງລາຍລະອຽດ
                          </Button>
                          {/* delete */}
                          {elm?.status === "REJECTED" && (
                            <IconButton
                              size="small"
                              onClick={() => onDeleteItem(elm?.id || "")}
                              className="!h-8 !w-8 !rounded-lg !p-0"
                            >
                              <div className="h-8 w-8 border-[#FFECEC] border text-red-500 rounded-lg flex items-center justify-center">
                                <DelIcon />
                              </div>
                            </IconButton>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          {/* pagination */}
          <div className="border border-[#DEDDFF] dark:border-slate-700 border-t-0 rounded-b-xl bg-white dark:bg-slate-800 px-3">
            <Pagination
              currentPage={page}
              itemsPerPage={limit}
              rowsPerPageOptions={[10, 20, 30]}
              totalItems={totalItem}
              onPageChange={(page) => setPage(page)}
              onItemsPerPageChange={(limit) => setLimit(limit)}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
