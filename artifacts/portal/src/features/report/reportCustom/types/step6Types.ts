// Interface for event information (used for both environment and accident)
export interface EventInfo {
  event: string; // ເຫດການທີ່ເກີດຂຶ້ນ
  count: string; // ຈຳນວນຄັ້ງທີ່ເກີດຂຶ້ນ
  location: string; // ສະຖານທີ່ເກີດເຫດ
  date: Date | string | null; // ວັນທີເກີດເຫດ
  impact: string; // ມີຜົນກະທົບແນວໃດ
  solution: string; // ໄດ້ແກ້ໄຂແນວໃດ
}

// Interface for Step 6 form data
export interface Step6FormData {
  environment: EventInfo; // 1. ສະພາບແວດລ້ອມ
  accident: EventInfo; // 2. ສະພາບເຫດການເກີດອຸບັດຕິເຫດ
  suggestion: string; // ຂໍ້ສະເໜີ
}
