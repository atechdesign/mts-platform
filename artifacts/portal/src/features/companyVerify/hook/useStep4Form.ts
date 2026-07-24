import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { useCallback, useState } from "react";
import {
  step4Schema,
  step4DefaultValues,
  Step4FormInput,
  DocumentInput,
  ObligationInput,
} from "../schemas/step4Schema";
import { useCompanyVerify } from "./useCompanyVerify";
import { UploadedFile } from "@/shared/components/global/FileUploadBox";
import { useAppDispatch, useAppSelector, setDataStep4 } from "@/shared/store";
import { notification } from "@/shared/hooks/global";
import {
  saveFilesToIndexedDB,
  getFilesFromIndexedDB,
} from "@/shared/lib/indexedDB";

interface FileType {
  file: File;
  url: string;
  type: number;
}

// Document keys type
type Category1Key = keyof Step4FormInput["category1"];
type Category2Key = keyof Step4FormInput["category2"];
type Category3Key = keyof Step4FormInput["category3"];

export const useStep4Form = () => {
  const dispatch = useAppDispatch();
  const { dataStep4 } = useAppSelector((state) => state.companyVerify);
  const { nextStep, CURRENCY_LIST } = useCompanyVerify();

  // Payment condition options
  const PAYMENT_CONDITIONS = [
    { id: "immediate", name: "ຊຳລະເງິນທັນທີ" },
    { id: "installment", name: "ຊຳລະເປັນງວດ" },
    { id: "monthly", name: "ຊຳລະເງິນເປັນເດືອນ" },
  ];

  // Obligation labels
  const OBLIGATION_LABELS = [
    { key: "concession_fee", label: "ຄ່າສຳປະທານ" },
    { key: "social_development_fund", label: "ທຶນພັດທະນາສັງຄົມ" },
    { key: "local_development_fund", label: "ທຶນພັດທະນາທ້ອງຖີ່ນ" },
    { key: "project_management_fund", label: "ທຶນຄຸ້ມຄອງໂຄງການ" },
    { key: "staff_training_fund", label: "ທຶນກໍ່ສ້າງພະນັກງານ" },
    {
      key: "environmental_protection_fund",
      label: "ທຶນປົກປັກຮັກສາສິ່ງແວດລ້ອມ",
    },
  ] as const;

  // Category 1 document labels
  const CATEGORY1_DOCS = [
    { key: "investment_permit" as Category1Key, label: "ເອກະສານອະນຸຍາດລົງທຶນ" },
    {
      key: "concession_project" as Category1Key,
      label: "ເອກະສານໂຄງການສຳປະທານ",
    },
    {
      key: "import_export_certificate" as Category1Key,
      label: "ໃບຢັ້ງຢືນການລົງທະບຽນຜູ້ນຳເຂົ້າ ແລະ ສົ່ງອອກສິນຄ້າ",
    },
    {
      key: "bank_account_certificate" as Category1Key,
      label:
        "ໜັງສືຢັ້ງຢືນແຈ້ງລົງທະບຽນເພື່ອເປີດ ຫຼື ຫັນບັນຊີເງິນຝາກກ່ຽວກັບການນຳເຂົ້າ - ສົ່ງອອກ",
    },
    {
      key: "annual_tax_certificate" as Category1Key,
      label: "ໃບຢັ້ງຢືນການມອບອາກອນປະຈຳປີ",
    },
  ];

  // Category 2 document labels
  const CATEGORY2_DOCS = [
    {
      key: "exploration_concession" as Category2Key,
      label: "ສັນຍາສຳປະທານເພື່ອດຳເນີນການຊອກຄົ້ນ - ສຳຫຼວດແຮ່ທາດ",
    },
    {
      key: "exploration_contract" as Category2Key,
      label: "ສັນຍາການຊອກຄົ້ນສຳຫຼວດແຮ່ທາດ",
    },
  ];

  // Category 3 document labels
  const CATEGORY3_DOCS = [
    {
      key: "mine_development_concession" as Category3Key,
      label: "ເອກະສານສັນຍາສຳປະທານພັດທະນາບໍ່ແຮ່",
      hasObligations: true,
    },
    {
      key: "mining_permit" as Category3Key,
      label: "ເອກະສານໃບອະນຸຍາດຂຸດຄົ້ນບໍ່ແຮ່",
    },
    {
      key: "processing_permit" as Category3Key,
      label: "ເອກະສານອະນຸຍາດດຳເນີນກິດຈະການປຸງແຕ່ງແຮ່ທາດ",
    },
    {
      key: "trading_permit" as Category3Key,
      label:
        "ເອກະສານອະນຸຍາດດຳເນີນກິດຈະການສະເພາະຊື້ - ຂາຍແຮ່ທາດ ແລະ ຜະລິດຕະພັນແຮ່ທາດ",
    },
    {
      key: "feasibility_study" as Category3Key,
      label: "ບົດວິພາກເສດຖະກິດ (FS)",
    },
    {
      key: "esia" as Category3Key,
      label: "ບົດວິພາກຜົນກະທົບທາງດ້ານສັງຄົມ ແລະ ສິ່ງແວດລ້ອມ (ESIA)",
    },
  ];

  // Form setup
  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    reset,
  } = useForm<Step4FormInput>({
    resolver: yupResolver(step4Schema) as any,
    defaultValues: step4DefaultValues,
    mode: "onBlur",
  });

  // File storage state
  const [documentFiles, setDocumentFiles] = useState<
    Record<string, FileType[]>
  >({});

  type ListFileTag1 = Record<`doc${1 | 2 | 3 | 4 | 5}`, (File | undefined)[]>;

  const [listFileTag1, setListFileTag1] = useState<ListFileTag1>({
    doc1: [],
    doc2: [],
    doc3: [],
    doc4: [],
    doc5: [],
  });

  const setDataListFileTag1 = () => {
    const keyToDocMap: Record<string, keyof ListFileTag1> = {
      investment_permit: "doc1",
      concession_project: "doc2",
      import_export_certificate: "doc3",
      bank_account_certificate: "doc4",
      annual_tax_certificate: "doc5",
    };

    const newFiles: Partial<ListFileTag1> = {};
    CATEGORY1_DOCS.forEach((doc) => {
      const docKey = keyToDocMap[doc.key];
      if (!docKey) return;

      const data = documentFiles[`category1_${doc.key}`];
      newFiles[docKey] = data?.map((f) => f.file) || [];
    });

    setListFileTag1((prev) => ({ ...prev, ...newFiles }));
  };

  type ListFileTag2 = Record<`doc${1 | 2}`, (File | undefined)[]>;

  const [listFileTag2, setListFileTag2] = useState<ListFileTag2>({
    doc1: [],
    doc2: [],
  });

  const setDataListFileTag2 = () => {
    const keyToDocMap: Record<string, keyof ListFileTag2> = {
      exploration_concession: "doc1",
      exploration_contract: "doc2",
    };

    const newFiles: Partial<ListFileTag2> = {};
    CATEGORY2_DOCS.forEach((doc) => {
      const docKey = keyToDocMap[doc.key];
      if (!docKey) return;

      const data = getDocumentFiles("category2", doc.key);
      newFiles[docKey] = data?.map((f) => f.file) || [];
    });

    setListFileTag2((prev) => ({ ...prev, ...newFiles }));
  };

  type ListFileTag3 = Record<
    `doc${1 | 2 | 3 | 4 | 5 | 6}`,
    (File | undefined)[]
  >;

  const [listFileTag3, setListFileTag3] = useState<ListFileTag3>({
    doc1: [],
    doc2: [],
    doc3: [],
    doc4: [],
    doc5: [],
    doc6: [],
  });

  const setDataListFileTag3 = () => {
    const keyToDocMap: Record<string, keyof ListFileTag3> = {
      mine_development_concession: "doc1",
      mining_permit: "doc2",
      processing_permit: "doc3",
      trading_permit: "doc4",
      feasibility_study: "doc5",
      esia: "doc6",
    };

    const newFiles: Partial<ListFileTag3> = {};
    CATEGORY3_DOCS.forEach((doc) => {
      const docKey = keyToDocMap[doc.key];
      if (!docKey) return;

      const data = getDocumentFiles("category3", doc.key);
      newFiles[docKey] = data?.map((f) => f.file) || [];
    });

    setListFileTag3((prev) => ({ ...prev, ...newFiles }));
  };

  // Handle file change for any document
  const handleDocumentFilesChange = useCallback(
    async (
      category: "category1" | "category2" | "category3",
      docKey: string,
      files: UploadedFile[],
    ) => {
      const formattedFiles = files.map((file) => ({
        file_name: file.file_name,
        file_size: file.file_size,
        file_type: file.file_type,
        file_url: file.file_url,
      }));

      const newDocuments: FileType[] = files
        .filter((f) => f.file)
        .map((f) => ({
          file: f.file as File,
          url: f.file_url,
          type: f.file_type,
        }));

      const storageKey = `${category}_${docKey}`;
      setDocumentFiles((prev) => ({
        ...prev,
        [storageKey]: newDocuments,
      }));

      // Save to IndexedDB
      try {
        await saveFilesToIndexedDB(`step4_${storageKey}`, newDocuments);
      } catch (error) {
        console.error(`Failed to save ${storageKey} to IndexedDB:`, error);
      }

      setValue(`${category}.${docKey}.files` as any, formattedFiles, {
        shouldValidate: true,
      });
    },
    [setValue],
  );

  // Get files for a specific document
  const getDocumentFiles = useCallback(
    (category: string, docKey: string): UploadedFile[] => {
      const formData = watch(`${category}.${docKey}.files` as any);
      return (formData || []) as UploadedFile[];
    },
    [watch],
  );

  // Get completion count for a category
  const getCategoryCompletion = useCallback(
    (
      category: "category1" | "category2" | "category3",
    ): { completed: number; total: number } => {
      const categoryData = watch(category);
      if (!categoryData) return { completed: 0, total: 0 };

      const docs = Object.values(categoryData);
      const total = docs.length;
      let completed = 0;

      for (const doc of docs) {
        if (
          doc.document_no &&
          doc.issue_date &&
          doc.expiry_date &&
          doc.files.length > 0
        ) {
          completed++;
        }
      }

      return { completed, total };
    },
    [watch],
  );

  // Get data from store
  const getDataStep4 = useCallback(() => {
    if (dataStep4) {
      reset({ ...dataStep4 });
    }
  }, [dataStep4, reset]);

  // Helper function to get file type from MIME
  const getFileTypeFromMime = (mimeType: string): number => {
    if (mimeType.startsWith("image/")) return 1;
    if (mimeType === "application/pdf") return 2;
    return 0;
  };

  // Load files from IndexedDB and create new blob URLs (fixes reload issue)
  const loadStep4FilesFromIndexedDB = useCallback(async () => {
    const allDocs = [
      ...CATEGORY1_DOCS.map((d) => ({ ...d, category: "category1" as const })),
      ...CATEGORY2_DOCS.map((d) => ({ ...d, category: "category2" as const })),
      ...CATEGORY3_DOCS.map((d) => ({ ...d, category: "category3" as const })),
    ];

    for (const doc of allDocs) {
      const storageKey = `step4_${doc.category}_${doc.key}`;
      try {
        const storedFiles = await getFilesFromIndexedDB(storageKey);

        if (storedFiles.length > 0) {
          // Create NEW blob URLs from File objects (old URLs are invalid after reload)
          const filesWithNewUrls = storedFiles.map((f) => ({
            file: f.file,
            url: URL.createObjectURL(f.file),
            type: getFileTypeFromMime(f.file.type),
          }));

          // Update documentFiles state
          setDocumentFiles((prev) => ({
            ...prev,
            [`${doc.category}_${doc.key}`]: filesWithNewUrls,
          }));

          // Update form state with new URLs
          const formattedFiles = filesWithNewUrls.map((f) => ({
            file_name: f.file.name,
            file_size: f.file.size,
            file_type: f.type,
            file_url: f.url,
            file: f.file,
          }));

          setValue(`${doc.category}.${doc.key}.files` as any, formattedFiles, {
            shouldValidate: true,
          });
        }
      } catch (error) {
        console.error(`Failed to load ${storageKey} from IndexedDB:`, error);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setValue]);

  // Form submit handler
  const onSubmit = useCallback(
    (data: Step4FormInput) => {
      // Serialize dates and remove File objects for Redux (non-serializable)
      const serializeDocument = (doc: DocumentInput) => ({
        ...doc,
        issue_date:
          doc.issue_date instanceof Date
            ? doc.issue_date.toISOString()
            : doc.issue_date,
        expiry_date:
          doc.expiry_date instanceof Date
            ? doc.expiry_date.toISOString()
            : doc.expiry_date,
        // Remove File objects from files array (non-serializable)
        files: doc.files.map((f) => {
          const { file, ...rest } = f as typeof f & { file?: File };
          return rest;
        }),
      });

      const serializeObligation = (obl: ObligationInput) => ({
        ...obl,
        payment_date:
          obl.payment_date instanceof Date
            ? obl.payment_date.toISOString()
            : obl.payment_date,
      });

      const serializedData = {
        category1: {
          investment_permit: serializeDocument(
            data.category1.investment_permit,
          ),
          concession_project: serializeDocument(
            data.category1.concession_project,
          ),
          import_export_certificate: serializeDocument(
            data.category1.import_export_certificate,
          ),
          bank_account_certificate: serializeDocument(
            data.category1.bank_account_certificate,
          ),
          annual_tax_certificate: serializeDocument(
            data.category1.annual_tax_certificate,
          ),
        },
        category2: {
          exploration_concession: serializeDocument(
            data.category2.exploration_concession,
          ),
          exploration_contract: serializeDocument(
            data.category2.exploration_contract,
          ),
        },
        category3: {
          mine_development_concession: {
            ...serializeDocument(data.category3.mine_development_concession),
            concession_fee: serializeObligation(
              data.category3.mine_development_concession.concession_fee,
            ),
            social_development_fund: serializeObligation(
              data.category3.mine_development_concession
                .social_development_fund,
            ),
            local_development_fund: serializeObligation(
              data.category3.mine_development_concession.local_development_fund,
            ),
            project_management_fund: serializeObligation(
              data.category3.mine_development_concession
                .project_management_fund,
            ),
            staff_training_fund: serializeObligation(
              data.category3.mine_development_concession.staff_training_fund,
            ),
            environmental_protection_fund: serializeObligation(
              data.category3.mine_development_concession
                .environmental_protection_fund,
            ),
          },
          mining_permit: serializeDocument(data.category3.mining_permit),
          processing_permit: serializeDocument(
            data.category3.processing_permit,
          ),
          trading_permit: serializeDocument(data.category3.trading_permit),
          feasibility_study: serializeDocument(
            data.category3.feasibility_study,
          ),
          esia: serializeDocument(data.category3.esia),
        },
      };

      dispatch(setDataStep4(serializedData));
      notification("success", "ບັນທຶກຂໍ້ມູນສຳເລັດ", null);
      nextStep(4);
    },
    [dispatch, nextStep],
  );

  return {
    // Form
    control,
    handleSubmit,
    errors,
    onSubmit,
    getDataStep4,
    // Constants
    CURRENCY_LIST,
    PAYMENT_CONDITIONS,
    OBLIGATION_LABELS,
    CATEGORY1_DOCS,
    CATEGORY2_DOCS,
    CATEGORY3_DOCS,
    // File handlers
    handleDocumentFilesChange,
    getDocumentFiles,
    documentFiles,
    loadStep4FilesFromIndexedDB,
    // Completion tracking
    getCategoryCompletion,
    setDataListFileTag1,
    listFileTag1,
    setDataListFileTag2,
    listFileTag2,
    setDataListFileTag3,
    listFileTag3,
  };
};
