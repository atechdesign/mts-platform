import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const POLICY_KEY = "public_work_policy";
const TERMS_KEY = "public_work_terms";

const DEFAULT_POLICY_LO = `ນະໂຍບາຍ MTS

1. ການເກັບຮັກສາຂໍ້ມູນ
ລະບົບ MTS ເກັບຮັກສາຂໍ້ມູນສ່ວນຕົວຂອງຜູ້ໃຊ້ເພື່ອຈຸດປະສົງໃນການໃຫ້ບໍລິການເທົ່ານັ້ນ. ຂໍ້ມູນທີ່ເກັບຮວມມີ: ຊື່-ນາມສະກຸນ, ເບີໂທລະສັບ, ອີເມລ, ເອກະສານຢັ້ງຢືນຕົວຕົນ ແລະ ເອກະສານທີ່ກ່ຽວຂ້ອງກັບການຂໍອະນຸຍາດ.

2. ການນຳໃຊ້ຂໍ້ມູນ
ຂໍ້ມູນທີ່ເກັບຈະຖືກນຳໃຊ້ເພື່ອ:
• ດຳເນີນການຂໍອະນຸຍາດປຸກສ້າງ ຫຼື ດັດແປງອາຄານ
• ຕິດຕໍ່ພົວພັນກັບຜູ້ໃຊ້ກ່ຽວກັບສະຖານະການຂໍອະນຸຍາດ
• ປັບປຸງການໃຫ້ບໍລິການຂອງລະບົບ

3. ການປົກປ້ອງຂໍ້ມູນ
ລະບົບໃຊ້ມາດຕະການຄວາມປອດໄພລະດັບສູງເພື່ອປົກປ້ອງຂໍ້ມູນ ລວມທັງການເຂົ້າລະຫັດ ແລະ ການຄວບຄຸມການເຂົ້າເຖິງ.

4. ສິດຂອງຜູ້ໃຊ້
ຜູ້ໃຊ້ມີສິດ:
• ເຂົ້າເຖິງຂໍ້ມູນສ່ວນຕົວຂອງຕົນ
• ຂໍແກ້ໄຂ ຫຼື ລຶບຂໍ້ມູນ
• ຖອນການຍິນຍອມໄດ້ທຸກເວລາ

5. ການປ່ຽນແປງນະໂຍບາຍ
ນະໂຍບາຍນີ້ອາດມີການປ່ຽນແປງ. ລະບົບຈະແຈ້ງໃຫ້ຜູ້ໃຊ້ຊາບເມື່ອມີການອັບເດດ.`;

const DEFAULT_POLICY_EN = `MTS Policy

1. Data Collection
The MTS system collects personal data solely for service delivery purposes. Data collected includes: name, phone number, email, identity documents, and permit-related documents.

2. Data Usage
Collected data will be used to:
• Process building or renovation permit applications
• Communicate with users regarding application status
• Improve system services

3. Data Protection
The system employs high-level security measures to protect data, including encryption and access controls.

4. User Rights
Users have the right to:
• Access their personal data
• Request corrections or deletion
• Withdraw consent at any time

5. Policy Changes
This policy may be updated. Users will be notified of any changes.`;

const DEFAULT_TERMS_LO = `ເງື່ອນໄຂການໃຊ້ບໍລິການ MTS

1. ການຍອມຮັບ
ໂດຍການລົງທະບຽນ ແລະ ໃຊ້ງານລະບົບ MTS, ທ່ານຕົກລົງທີ່ຈະປະຕິບັດຕາມເງື່ອນໄຂເຫຼົ່ານີ້.

2. ການລົງທະບຽນ
• ຜູ້ໃຊ້ຕ້ອງໃຫ້ຂໍ້ມູນທີ່ຖືກຕ້ອງ ແລະ ຄົບຖ້ວນ
• ບັນຊີຜູ້ໃຊ້ແຕ່ລະຄົນເປັນສ່ວນຕົວ ບໍ່ອະນຸຍາດໃຫ້ແບ່ງປັນ
• ຜູ້ໃຊ້ຮັບຜິດຊອບໃນການຮັກສາລະຫັດຜ່ານ

3. ການໃຊ້ງານ
ຜູ້ໃຊ້ຕ້ອງ:
• ໃຊ້ລະບົບເພື່ອຈຸດປະສົງທີ່ຖືກກົດໝາຍ
• ບໍ່ສົ່ງຂໍ້ມູນທີ່ບໍ່ຖືກຕ້ອງ ຫຼື ຫຼອກລວງ
• ບໍ່ພະຍາຍາມເຂົ້າເຖິງລະບົບໂດຍບໍ່ໄດ້ຮັບອະນຸຍາດ

4. ເອກະສານ
• ເອກະສານທີ່ອັບໂຫຼດຕ້ອງເປັນຂອງແທ້ ແລະ ຖືກຕ້ອງ
• ລະບົບຂໍສະຫງວນສິດໃນການກວດສອບເອກະສານ

5. ການລະງັບ ຫຼື ຍົກເລີກບັນຊີ
ລະບົບສາມາດລະງັບ ຫຼື ຍົກເລີກບັນຊີທີ່ລະເມີດເງື່ອນໄຂ ໂດຍບໍ່ຕ້ອງແຈ້ງລ່ວງໜ້າ.

6. ການຈຳກັດຄວາມຮັບຜິດຊອບ
ລະບົບ MTS ບໍ່ຮັບຜິດຊອບຕໍ່ຄວາມເສຍຫາຍທີ່ເກີດຈາກການໃຊ້ງານທີ່ບໍ່ຖືກຕ້ອງ.`;

const DEFAULT_TERMS_EN = `MTS Terms of Service

1. Acceptance
By registering and using the MTS system, you agree to comply with these terms.

2. Registration
• Users must provide accurate and complete information
• Each user account is personal and must not be shared
• Users are responsible for maintaining password security

3. Usage
Users must:
• Use the system for lawful purposes only
• Not submit false or fraudulent information
• Not attempt unauthorized access to the system

4. Documents
• Uploaded documents must be authentic and accurate
• The system reserves the right to verify documents

5. Account Suspension or Termination
The system may suspend or terminate accounts that violate these terms without prior notice.

6. Limitation of Liability
The MTS system is not liable for damages resulting from improper use.`;

interface PolicyData {
  lo: string;
  en: string;
  updatedAt: string;
}

interface PolicyContextType {
  policy: PolicyData;
  terms: PolicyData;
  updatePolicy: (lo: string, en: string) => Promise<void>;
  updateTerms: (lo: string, en: string) => Promise<void>;
  loading: boolean;
}

const PolicyContext = createContext<PolicyContextType | undefined>(undefined);

export function PolicyProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [policy, setPolicy] = useState<PolicyData>({
    lo: DEFAULT_POLICY_LO,
    en: DEFAULT_POLICY_EN,
    updatedAt: new Date().toISOString(),
  });
  const [terms, setTerms] = useState<PolicyData>({
    lo: DEFAULT_TERMS_LO,
    en: DEFAULT_TERMS_EN,
    updatedAt: new Date().toISOString(),
  });

  useEffect(() => {
    (async () => {
      try {
        const [policyRaw, termsRaw] = await Promise.all([
          AsyncStorage.getItem(POLICY_KEY),
          AsyncStorage.getItem(TERMS_KEY),
        ]);
        if (policyRaw) setPolicy(JSON.parse(policyRaw));
        if (termsRaw) setTerms(JSON.parse(termsRaw));
      } catch {}
      setLoading(false);
    })();
  }, []);

  const updatePolicy = useCallback(async (lo: string, en: string) => {
    const data: PolicyData = { lo, en, updatedAt: new Date().toISOString() };
    setPolicy(data);
    await AsyncStorage.setItem(POLICY_KEY, JSON.stringify(data));
  }, []);

  const updateTerms = useCallback(async (lo: string, en: string) => {
    const data: PolicyData = { lo, en, updatedAt: new Date().toISOString() };
    setTerms(data);
    await AsyncStorage.setItem(TERMS_KEY, JSON.stringify(data));
  }, []);

  const value = useMemo(
    () => ({ policy, terms, updatePolicy, updateTerms, loading }),
    [policy, terms, updatePolicy, updateTerms, loading]
  );

  return (
    <PolicyContext.Provider value={value}>
      {children}
    </PolicyContext.Provider>
  );
}

export function usePolicy() {
  const ctx = useContext(PolicyContext);
  if (!ctx) throw new Error("usePolicy must be used within PolicyProvider");
  return ctx;
}
