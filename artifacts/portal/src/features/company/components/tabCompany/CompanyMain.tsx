"use client";
import Enterpriseinfo from "./companyinfo/Enterpriseinfo";
import Personalinfo from "./companyinfo/Personalinfo";
import Headoffice from "./companyaddress/Headoffice";
import Localoffice from "./companyaddress/Localoffice";
import AccinportExport from "./bankAcc/AccinportExport";
import AccCollateral from "./bankAcc/AccCollateral";
export default function CompanyMain() {
  return (
    <section className="space-y-4">
      <div className="container max-w-screen-2xl mx-auto p-4 md:p-6 bg-white rounded-[12px] shadow-company">
        <h4 className="text-[#202020] font-bold text-lg md:text-xl mb-3">
          ຂໍ້ມູນບໍລິສັດ
        </h4>
        <div className=" space-y-4">
          <Enterpriseinfo />
          <Personalinfo />
        </div>
      </div>
      <div className="container max-w-screen-2xl mx-auto p-4 md:p-6 bg-white rounded-[12px] shadow-company">
        <h4 className="text-[#202020] font-bold text-lg md:text-xl mb-3">
          ຂໍ້ມູນທີ່ຢູ່ບໍລິສັດ
        </h4>
        <div className=" space-y-4">
          <Headoffice />
          <Localoffice />
        </div>
      </div>
      <div className="container max-w-screen-2xl mx-auto p-4 md:p-6 bg-white rounded-[12px] shadow-company">
        <h4 className="text-[#202020] font-bold text-lg md:text-xl mb-3">
          ຂໍ້ມູນບັນຊີທະນາຄານ
        </h4>
        <div className=" space-y-4">
          <AccinportExport />
          <AccCollateral />
        </div>
      </div>
    </section>
  );
}
