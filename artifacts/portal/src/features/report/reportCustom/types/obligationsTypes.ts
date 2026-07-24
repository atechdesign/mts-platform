// Interface for obligations form data
export interface ObligationsFormData {
  description: string; // ລາຍລະອຽດຂອງພັນທະ
  location: string; // ສະຖານທີ່ມອບ
  // ປະຕິບັດພັນທະໃນເດືອນ
  valueLAK: string; // ມູນຄ່າ (ກີບ)
  valueTHB: string; // ມູນຄ່າ (ບາດ)
  valueUSD: string; // ມູນຄ່າ (ໂດລາ)
  invoiceNumber: string; // ເລກທີໃບບິນ
  invoiceDate: Date | string | null; // ລົງວັນທີ
  // ບໍ່ໄດ້ປະຕິບັດພັນທະໃນເດືອນ
  notPerformedInfo: string; // ຂໍ້ມູນ
  note: string; // ໝາຍເຫດ
}

export interface ObligationsData extends ObligationsFormData {
  id: string;
}
