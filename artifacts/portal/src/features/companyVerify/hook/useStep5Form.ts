import { useForm, useFieldArray } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Step5FormInput } from "@/shared/types/companyVerify";
import {
  step5Schema,
  step5DefaultValues,
  defaultMiningMachine,
} from "../schemas/step5Schema";
import { useCompanyVerify } from "./useCompanyVerify";
import { UploadedFile } from "@/shared/components/global/FileUploadBox";
import { useAppDispatch, useAppSelector, setDataStep5 } from "@/shared/store";
import { getFileTypeFromMime, notification } from "@/shared/hooks/global";
import { useState, useCallback } from "react";
import { useFileStorage } from "@/shared/hooks/useVerifyFileStorage";

interface FileType {
  file: File;
  url: string;
  type: number;
}

export const useStep5Form = () => {
  const dispatch = useAppDispatch();
  const { dataStep5 } = useAppSelector((state) => state.companyVerify);
  const { nextStep } = useCompanyVerify();

  // Form setup
  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    reset,
  } = useForm<Step5FormInput>({
    resolver: yupResolver(step5Schema) as never,
    defaultValues: step5DefaultValues,
    mode: "onBlur",
  });

  // Watch mining machines
  const miningMachines = watch("mining_machines") || [];

  // Field array for mining machines
  const { fields, append, remove } = useFieldArray({
    control,
    name: "mining_machines",
  });

  // State สำหรับเก็บไฟล์ของแต่ละเครื่องจักร
  const [machineDocuments, setMachineDocuments] = useState<FileType[][]>([]);
  const [machineImages, setMachineImages] = useState<(FileType | null)[]>([]);

  const {
    saveMiningMachineDocsToIndexedDB,
    saveMiningMachineImagesToIndexedDB,
    getMiningMachineDocsFromIndexedDB,
    getMiningMachineImagesFromIndexedDB,
    clearMiningMachineFromIndexedDB,
  } = useFileStorage();

  // Handle machine documents change
  const handleMachineDocumentsChange = useCallback(
    async (index: number, files: UploadedFile[]) => {
      const formattedFiles = files.map((file) => ({
        file_name: file.file_name,
        file_size: file.file_size,
        file_type: file.file_type,
        file_url: file.file_url,
      }));

      // เก็บไฟล์ในรูปแบบ {file, url, type}
      const newDocuments: FileType[] = files
        .filter((f) => f.file)
        .map((f) => ({
          file: f.file as File,
          url: f.file_url,
          type: f.file_type,
        }));

      // อัปเดต state
      setMachineDocuments((prev) => {
        // Ensure array has enough elements (fill gaps with empty arrays)
        const updated: FileType[][] = [];
        for (let i = 0; i <= index; i++) {
          updated[i] = prev[i] || [];
        }
        // Copy remaining elements from prev
        for (let i = index + 1; i < prev.length; i++) {
          updated[i] = prev[i];
        }
        updated[index] = newDocuments;
        return updated;
      });

      setValue(`mining_machines.${index}.documents`, formattedFiles, {
        shouldValidate: true,
      });
    },
    [setValue]
  );

  // Handle machine image change
  const handleMachineImageChange = useCallback(
    (index: number, file: UploadedFile | null) => {
      if (file?.file) {
        const imageFile: FileType = {
          file: file.file,
          url: file.file_url,
          type: file.file_type,
        };

        setMachineImages((prev) => {
          // Ensure array has enough elements (fill gaps with null)
          const updated: (FileType | null)[] = [];
          for (let i = 0; i <= index; i++) {
            updated[i] = prev[i] ?? null;
          }
          // Copy remaining elements from prev
          for (let i = index + 1; i < prev.length; i++) {
            updated[i] = prev[i];
          }
          updated[index] = imageFile;
          return updated;
        });

        setValue(`mining_machines.${index}.machine_image`, file.file_url, {
          shouldValidate: true,
        });
      } else {
        setMachineImages((prev) => {
          // Ensure array has enough elements (fill gaps with null)
          const updated: (FileType | null)[] = [];
          for (let i = 0; i <= index; i++) {
            updated[i] = prev[i] ?? null;
          }
          // Copy remaining elements from prev
          for (let i = index + 1; i < prev.length; i++) {
            updated[i] = prev[i];
          }
          updated[index] = null;
          return updated;
        });

        setValue(`mining_machines.${index}.machine_image`, null, {
          shouldValidate: true,
        });
      }
    },
    [setValue]
  );

  // Get machine documents for a specific index - ใช้จาก machineDocuments state
  const getMachineDocuments = (index: number): UploadedFile[] => {
    const docs = machineDocuments[index] || [];
    const data = docs.map((doc) => ({
      file_name: doc.file.name,
      file_size: Number(doc.file.size),
      file_type: getFileTypeFromMime(doc.file.type),
      file_url: doc.url,
      file: doc.file, // Include File object for FileUploadBox
    }));
    return data;
  };

  // Get machine image for a specific index - ใช้จาก machineImages state
  const getMachineImage = (index: number): string | null => {
    const image = machineImages[index];
    return image?.url || null;
  };

  // Get data from store
  const getDataStep5 = async () => {
    if (dataStep5) {
      reset({ ...dataStep5 });
    }

    // โหลดไฟล์จาก IndexedDB
    try {
      // savedDocsGrouped is File[][] - each index is a machine's docs
      const savedDocsGrouped = await getMiningMachineDocsFromIndexedDB(
        "mining_machine_docs"
      );
      const savedImagesGrouped = await getMiningMachineImagesFromIndexedDB(
        "mining_machine_images"
      );

      // Calculate how many machines we need based on saved files
      const neededMachines = Math.max(
        savedDocsGrouped.length,
        savedImagesGrouped.length,
        1 // At least 1 machine
      );

      // Ensure we have enough machines in the form
      const currentMachines = miningMachines.length;
      if (neededMachines > currentMachines) {
        for (let i = currentMachines; i < neededMachines; i++) {
          append(defaultMiningMachine);
        }
      }

      // Set documents for each machine
      if (savedDocsGrouped.length > 0) {
        const groupedDocs: FileType[][] = savedDocsGrouped.map((machineFiles) =>
          machineFiles.map((file) => ({
            file,
            url: URL.createObjectURL(file),
            type: 0,
          }))
        );
        setMachineDocuments(groupedDocs);

        // Update form state for each machine
        groupedDocs.forEach((docs, machineIndex) => {
          const formattedDocs = docs.map((doc) => ({
            file_name: doc.file.name,
            file_size: Number(doc.file.size),
            file_type: getFileTypeFromMime(doc.file.type),
            file_url: doc.url,
          }));
          setValue(`mining_machines.${machineIndex}.documents`, formattedDocs);
        });
      }

      // Set images for each machine
      if (savedImagesGrouped.length > 0) {
        const convertedImages: (FileType | null)[] = savedImagesGrouped.map(
          (machineFiles) => {
            if (machineFiles.length > 0) {
              const file = machineFiles[0];
              return {
                file,
                url: URL.createObjectURL(file),
                type: 0,
              };
            }
            return null;
          }
        );
        setMachineImages(convertedImages);

        // Update form state for each machine
        convertedImages.forEach((img, machineIndex) => {
          if (img) {
            setValue(`mining_machines.${machineIndex}.machine_image`, img.url);
          }
        });
      }
    } catch (error) {
      console.error("Failed to load machine docs from IndexedDB:", error);
    }
  };

  // Form submit handler
  const onSubmit = async (data: Step5FormInput) => {
    // บันทึกไฟล์ลง IndexedDB ตอน submit
    try {
      await clearMiningMachineFromIndexedDB();
      // Save all machine documents
      for (let i = 0; i < machineDocuments.length; i++) {
        const docs = machineDocuments[i];
        if (docs && docs.length > 0) {
          const filesToSave = docs.map((ft) => ft.file);
          await saveMiningMachineDocsToIndexedDB(
            "mining_machine_docs",
            i,
            filesToSave
          );
        }
      }

      // Save all machine images
      for (let i = 0; i < machineImages.length; i++) {
        const img = machineImages[i];
        if (img) {
          await saveMiningMachineImagesToIndexedDB("mining_machine_images", i, [
            img.file,
          ]);
        }
      }
    } catch (error) {
      console.error("Failed to save files to IndexedDB:", error);
      notification("error", "ບັນທຶກຂໍ້ມູນບໍ່ສຳເລັດ", null);
      return;
    }

    dispatch(setDataStep5(data));
    notification("success", "ບັນທຶກຂໍ້ມູນສຳເລັດ", null);
    nextStep(5);
  };

  // Add new machine
  const handleAddMachine = () => {
    append(defaultMiningMachine);
  };

  // Remove machine
  const handleRemoveMachine = (index: number) => {
    if (fields.length > 1) {
      remove(index);

      // อัปเดต machineDocuments
      setMachineDocuments((prev) => {
        const updated = [...prev];
        updated.splice(index, 1);
        return updated;
      });

      // อัปเดต machineImages
      setMachineImages((prev) => {
        const updated = [...prev];
        updated.splice(index, 1);
        return updated;
      });
    }
  };

  return {
    getDataStep5,
    // Form
    control,
    handleSubmit,
    errors,
    fields,
    handleAddMachine,
    handleRemoveMachine,
    onSubmit,
    // File handlers
    machineDocuments,
    machineImages,
    handleMachineDocumentsChange,
    handleMachineImageChange,
    getMachineDocuments,
    getMachineImage,
  };
};
