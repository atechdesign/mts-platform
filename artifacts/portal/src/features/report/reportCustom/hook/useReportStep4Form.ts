import { useState, useCallback } from "react";
import { generateId } from "@/shared/utils/generateId";
import {
  ObligationsData,
  ObligationsFormData,
} from "../types/obligationsTypes";

import { useAppDispatch, useAppSelector } from "@/shared/store/index";
import { setReportStep4Data } from "@/shared/store/reports/custom/index";
import { useReportCustomForm } from "../hook/reportCustomForm";
import { notification } from "@/shared/hooks/global";
import { monthlyDetailService } from "../../reportCustomDetail/service/monthlyDetailService";
import { useParams } from "next/navigation";

// Interface for beneficiary data
export interface BeneficiaryData {
  id: string;
  receiver: string;
  obligations: ObligationsData[];
}

// Interface for validation errors
export interface BeneficiaryErrors {
  [beneficiaryId: string]: {
    receiver?: string;
    obligations?: string;
  };
}

export const useReportStep4Form = () => {
  const params = useParams();
  const dispatch = useAppDispatch();
  const { reportStep4Data } = useAppSelector((state) => state.customReport);
  const { nextStep } = useReportCustomForm();
  // State for beneficiaries list (each beneficiary has its own obligations)
  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryData[]>([
    { id: generateId(), receiver: "", obligations: [] },
  ]);

  // State for validation errors
  const [errors, setErrors] = useState<BeneficiaryErrors>({});

  // State for managing dialogs and selected items
  const [openInsertObligations, setOpenInsertObligations] = useState(false);
  const [openEditObligations, setOpenEditObligations] = useState(false);
  const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState<
    string | null
  >(null);
  const [selectedObligation, setSelectedObligation] =
    useState<ObligationsData | null>(null);

  // Validate beneficiaries data
  const validateBeneficiaries = useCallback((): boolean => {
    const newErrors: BeneficiaryErrors = {};
    let isValid = true;

    beneficiaries.forEach((beneficiary) => {
      const beneficiaryErrors: { receiver?: string; obligations?: string } = {};

      // Validate receiver (required)
      if (!beneficiary.receiver.trim()) {
        beneficiaryErrors.receiver = "ກະລຸນາລະບຸຜູ້ທີ່ໄດ້ຮັບຜົນປະໂຫຍດ";
        isValid = false;
      }

      // Validate obligations (at least one required)
      if (beneficiary.obligations.length === 0) {
        beneficiaryErrors.obligations =
          "ກະລຸນາເພີ່ມລາຍການພັນທະຢ່າງໜ້ອຍ 1 ລາຍການ";
        isValid = false;
      }

      if (Object.keys(beneficiaryErrors).length > 0) {
        newErrors[beneficiary.id] = beneficiaryErrors;
      }
    });

    setErrors(newErrors);
    return isValid;
  }, [beneficiaries]);

  // Clear error for a specific beneficiary field
  const clearError = useCallback(
    (beneficiaryId: string, field: "receiver" | "obligations") => {
      setErrors((prev) => {
        const updated = { ...prev };
        if (updated[beneficiaryId]) {
          delete updated[beneficiaryId][field];
          if (Object.keys(updated[beneficiaryId]).length === 0) {
            delete updated[beneficiaryId];
          }
        }
        return updated;
      });
    },
    []
  );

  // Add new beneficiary
  const addBeneficiary = useCallback(() => {
    setBeneficiaries((prev) => [
      ...prev,
      { id: generateId(), receiver: "", obligations: [] },
    ]);
  }, []);

  // Add new beneficiary (with API call)
  const addBeneficiaryApi = async () => {
    const newBeneficiary: BeneficiaryData = {
      id: generateId(),
      receiver: "",
      obligations: [],
    };
    setBeneficiaries((prev) => [...prev, newBeneficiary]);
    try {
      const body = {
        section: "obligations",
        action: "add",
        data: {
          beneficiaries: {
            receiver: "",
            obligation_items: [],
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

  // Delete beneficiary
  const deleteBeneficiary = useCallback((id: string) => {
    setBeneficiaries((prev) => prev.filter((item) => item.id !== id));
    // Also clear errors for deleted beneficiary
    setErrors((prev) => {
      const updated = { ...prev };
      delete updated[id];
      return updated;
    });
  }, []);

  // Delete beneficiary (with API call)
  const deleteBeneficiaryApi = (id: string) => {
    deleteBeneficiary(id);
    try {
      const index = beneficiaries.findIndex((item) => item.id === id);
      const body = {
        section: "obligations",
        index: index,
        action: "remove",
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (e) {
      console.log(e);
    }
  };

  // Update beneficiary receiver
  const updateBeneficiaryReceiver = useCallback(
    (id: string, value: string) => {
      setBeneficiaries((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, receiver: value } : item
        )
      );
      // Clear receiver error when user types
      if (value.trim()) {
        clearError(id, "receiver");
      }
    },
    [clearError]
  );
  const updateBeneficiaryReceiverApi = (id: string, value: string) => {
    setBeneficiaries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, receiver: value } : item))
    );
    try {
      const index = beneficiaries.findIndex((item) => item.id === id);
      const body = {
        section: "obligations",
        index: index,
        data: {
          beneficiary: value,
          // obligation_items: beneficiaries[index].obligations?.map((item) => ({
          //   description: item.description,
          //   location: item.location,
          //   monthly_payment: {
          //     value_lak: Number(item?.valueLAK),
          //     value_thb: Number(item?.valueTHB),
          //     value_usd: Number(item?.valueUSD),
          //     invoice_number: item?.invoiceNumber,
          //     invoice_date: item?.invoiceDate,
          //   },
          //   non_payment: {
          //     info: item?.notPerformedInfo,
          //     remark: item?.note,
          //   },
          // })),
        },
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (err) {
      console.log(err);
    }
  };

  // Helper to update obligations for a specific beneficiary
  const updateBeneficiaryObligations = (
    beneficiaries: BeneficiaryData[],
    beneficiaryId: string,
    updateFn: (obligations: ObligationsData[]) => ObligationsData[]
  ): BeneficiaryData[] => {
    return beneficiaries.map((b) =>
      b.id === beneficiaryId
        ? { ...b, obligations: updateFn(b.obligations) }
        : b
    );
  };

  // Add obligation to a specific beneficiary
  const addObligation = useCallback(
    (beneficiaryId: string, data: ObligationsFormData) => {
      const newObligation: ObligationsData = {
        ...data,
        id: generateId(),
      };
      const appendObligation = (obligations: ObligationsData[]) => [
        ...obligations,
        newObligation,
      ];

      setBeneficiaries((prev) =>
        updateBeneficiaryObligations(prev, beneficiaryId, appendObligation)
      );
      // Clear obligations error when adding
      clearError(beneficiaryId, "obligations");
      setOpenInsertObligations(false);
      setSelectedBeneficiaryId(null);
    },
    [clearError]
  );
  const addObligationApi = (
    beneficiaryId: string,
    data: ObligationsFormData
  ) => {
    // Reuse addObligation for the common state update logic
    addObligation(beneficiaryId, data);

    try {
      const index = beneficiaries.findIndex(
        (item) => item.id === beneficiaryId
      );
      const body = {
        section: "obligation_items",
        index: index,
        action: "add",
        data: {
          obligation_items: {
            description: data.description,
            location: data.location,
            monthly_payment: {
              value_lak: Number.parseInt(data.valueLAK),
              value_thb: Number.parseInt(data.valueTHB),
              value_usd: Number.parseInt(data.valueUSD),
              invoice_number: data.invoiceNumber,
              invoice_date: data.invoiceDate,
            },
            non_payment: {
              info: data.notPerformedInfo,
              remark: data.note,
            },
          },
        },
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (e) {
      console.log(e);
    }
  };

  // Delete obligation from a specific beneficiary
  const deleteObligation = useCallback(
    (beneficiaryId: string, obligationId: string) => {
      const filterObligation = (obligations: ObligationsData[]) =>
        obligations.filter((o) => o.id !== obligationId);

      setBeneficiaries((prev) =>
        updateBeneficiaryObligations(prev, beneficiaryId, filterObligation)
      );
    },
    []
  );

  // Delete obligation from a specific beneficiary (with API call)
  const deleteObligationApi = (beneficiaryId: string, obligationId: string) => {
    // Reuse deleteObligation for the common state update logic
    deleteObligation(beneficiaryId, obligationId);

    try {
      const index = beneficiaries.findIndex(
        (item) => item.id === beneficiaryId
      );
      const obligationIndex = beneficiaries[index].obligations.findIndex(
        (item) => item.id === obligationId
      );
      const body = {
        section: "obligation_items",
        index: index,
        subindex: obligationIndex,
        action: "remove",
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (e) {
      console.log(e);
    }
  };

  // Update obligation in a specific beneficiary
  const updateObligation = useCallback(
    (beneficiaryId: string, data: ObligationsData) => {
      const mapObligation = (obligations: ObligationsData[]) =>
        obligations.map((o) => (o.id === data.id ? data : o));

      setBeneficiaries((prev) =>
        updateBeneficiaryObligations(prev, beneficiaryId, mapObligation)
      );
      setOpenEditObligations(false);
      setSelectedBeneficiaryId(null);
      setSelectedObligation(null);
    },
    []
  );
  // Update obligation in a specific beneficiary (with API call)
  const updateObligationApi = (
    beneficiaryId: string,
    data: ObligationsData
  ) => {
    const mapObligation = (obligations: ObligationsData[]) =>
      obligations.map((o) => (o.id === data.id ? data : o));

    setBeneficiaries((prev) =>
      updateBeneficiaryObligations(prev, beneficiaryId, mapObligation)
    );
    setOpenEditObligations(false);
    setSelectedBeneficiaryId(null);
    setSelectedObligation(null);

    try {
      const index = beneficiaries.findIndex(
        (item) => item.id === beneficiaryId
      );
      const obligationIndex = beneficiaries[index].obligations.findIndex(
        (item) => item.id === data.id
      );
      const obligation = beneficiaries[index].obligations[obligationIndex];
      const body = {
        section: "obligation_items",
        index: index,
        subindex: obligationIndex,
        data: {
          obligation_items: {
            description: obligation?.description,
            location: obligation?.location,
            monthly_payment: {
              value_lak: Number.parseInt(obligation?.valueLAK),
              value_thb: Number.parseInt(obligation?.valueTHB),
              value_usd: Number.parseInt(obligation?.valueUSD),
              invoice_number: obligation?.invoiceNumber,
              invoice_date: obligation?.invoiceDate,
            },
            non_payment: {
              info: obligation?.notPerformedInfo,
              remark: obligation?.note,
            },
          },
        },
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (e) {
      console.log(e);
    }
  };

  // Submit handler with validation
  const onSubmit = useCallback(() => {
    const isValid = validateBeneficiaries();
    if (!isValid) {
      return false;
    }
    dispatch(setReportStep4Data(beneficiaries));
    nextStep(4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validateBeneficiaries, beneficiaries]);

  const onSaveDraft = () => {
    dispatch(setReportStep4Data(beneficiaries));
    notification("success", "ບັນທຶກສຳເລັດ", null);
  };

  const getDataReportStep4 = () => {
    if (reportStep4Data && reportStep4Data.length > 0) {
      setBeneficiaries(reportStep4Data);
    }
  };

  return {
    // State
    beneficiaries,
    setBeneficiaries,
    errors,
    openInsertObligations,
    setOpenInsertObligations,
    openEditObligations,
    setOpenEditObligations,
    selectedBeneficiaryId,
    setSelectedBeneficiaryId,
    selectedObligation,
    setSelectedObligation,
    // Actions
    addBeneficiary,
    deleteBeneficiary,
    updateBeneficiaryReceiver,
    addObligation,
    deleteObligation,
    updateObligation,
    onSubmit,
    onSaveDraft,
    getDataReportStep4,
    updateObligationApi,
    updateBeneficiaryReceiverApi,
    addObligationApi,
    deleteObligationApi,
    addBeneficiaryApi,
    deleteBeneficiaryApi,
  };
};
