// Form imports
import { useForm, useFieldArray } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  Step3FormInput,
  PolygonCoordinate,
} from "@/shared/types/companyVerify";
import {
  step3Schema,
  step3DefaultValues,
  defaultMineralStockyard,
} from "../schemas/step3Schema";
import { useCompanyVerify } from "./useCompanyVerify";
import { UploadedFile } from "@/shared/components/global/FileUploadBox";
import { useAppDispatch, useAppSelector, setDataStep3 } from "@/shared/store";
import { notification } from "@/shared/hooks/global";
import { useState } from "react";
import { useFileStorage } from "@/shared/hooks/useVerifyFileStorage";
import {
  INVESTMENT_FORMS,
  OWNERSHIP_TYPES,
  STOCKYARD_TYPES,
  ENTERPRISE_TYPES,
} from "@/shared/constants/verifyCompany";

export const useStep3Form = () => {
  const dispatch = useAppDispatch();
  const { dataStep3 } = useAppSelector((state) => state.companyVerify);
  const { nextStep } = useCompanyVerify();

  // Form setup
  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    reset,
  } = useForm<Step3FormInput>({
    resolver: yupResolver(step3Schema) as any,
    defaultValues: step3DefaultValues,
    mode: "onBlur",
  });

  // Watch for file fields
  const concessionDocuments = watch("concession_documents") || [];
  const concessionPolygonCoordinates =
    watch("concession_polygon_coordinates") || [];
  const mineralStockyards = watch("mineral_stockyards") || [];

  // Calculate map center from polygon coordinates
  const getMapCenter = (): [number, number] => {
    const defaultCenter: [number, number] = [102.6265615, 17.9637419]; // Default Laos center

    // ดึงค่าจาก store ก่อน ถ้าไม่มีค่อยใช้ค่าจาก form
    const coordinates =
      dataStep3?.concession_polygon_coordinates ||
      concessionPolygonCoordinates ||
      [];

    if (coordinates.length === 0) {
      return defaultCenter;
    }

    // Calculate centroid of polygon
    const sumLng = coordinates.reduce((acc, coord) => acc + coord.lng, 0);
    const sumLat = coordinates.reduce((acc, coord) => acc + coord.lat, 0);
    const count = coordinates.length;

    return [sumLng / count, sumLat / count];
  };

  // Field array for mineral stockyards
  const { fields, append, remove } = useFieldArray({
    control,
    name: "mineral_stockyards",
  });

  // Handle polygon coordinates change
  const handlePolygonCoordinatesChange = (coordinates: PolygonCoordinate[]) => {
    setValue("concession_polygon_coordinates", coordinates, {
      shouldValidate: true,
    });
  };

  // Map center state for two-way binding with input
  const [mapCenter, setMapCenter] = useState<[number, number]>([
    102.6265615, 17.9637419,
  ]);

  // Parse coordinates string format: [lng, lat], [lng, lat], ...
  const parseCoordinatesString = (value: string): PolygonCoordinate[] => {
    const coords: PolygonCoordinate[] = [];
    // Match pattern [number, number]
    const regex = /\[([+-]?\d+(?:\.\d*)?),\s*([+-]?\d+(?:\.\d*)?)\]/g;
    let match;
    while ((match = regex.exec(value)) !== null) {
      const lng = Number.parseFloat(match[1]);
      const lat = Number.parseFloat(match[2]);
      if (
        !Number.isNaN(lng) &&
        !Number.isNaN(lat) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        coords.push({ lng, lat });
      }
    }
    return coords;
  };

  // Handle when user inputs coordinates manually
  const handleCoordinatesInputChange = (value: string) => {
    const coords = parseCoordinatesString(value);
    if (coords.length > 0) {
      // Update polygon on map
      setValue("concession_polygon_coordinates", coords, {
        shouldValidate: true,
      });
      // Calculate center and pan map
      const sumLng = coords.reduce((acc, c) => acc + c.lng, 0);
      const sumLat = coords.reduce((acc, c) => acc + c.lat, 0);
      setMapCenter([sumLng / coords.length, sumLat / coords.length]);
    }
  };

  // Handle when polygon changes - update coordinates input with format [lng, lat], [lng, lat], ...
  const handlePolygonToCoordinatesInput = (coords: PolygonCoordinate[]) => {
    if (coords.length > 0) {
      // Format: [lng, lat], [lng, lat], ... (repeat first point at end for closed polygon)
      const coordStrings = coords.map((c) => `[${c.lng}, ${c.lat}]`);
      // Add first point at end to close the polygon
      coordStrings.push(`[${coords[0].lng}, ${coords[0].lat}]`);
      const coordinateString = coordStrings.join(", ");
      setValue("mine_coordinates", coordinateString, { shouldValidate: true });

      // Update map center
      const sumLng = coords.reduce((acc, c) => acc + c.lng, 0);
      const sumLat = coords.reduce((acc, c) => acc + c.lat, 0);
      setMapCenter([sumLng / coords.length, sumLat / coords.length]);
    } else {
      setValue("mine_coordinates", "", { shouldValidate: true });
    }
  };

  interface FileType {
    file: File;
    url: string;
    type: number;
  }

  const [documentBusines, setDocumentBusines] = useState<FileType[]>([]);

  // Handle concession documents change
  const handleConcessionDocumentsChange = (files: UploadedFile[]) => {
    const formattedFiles = files.map((file) => ({
      file_name: file.file_name,
      file_size: file.file_size,
      file_type: Number(file.file_type),
      file_url: file.file_url,
    }));

    // เก็บไฟล์ทั้งหมดในรูปแบบ {file, url, type}
    const newDocuments: FileType[] = files
      .filter((f) => f.file) // กรองเฉพาะที่มี file object
      .map((f) => ({
        file: f.file as File,
        url: f.file_url,
        type: f.file_type,
      }));

    setDocumentBusines(newDocuments);
    setValue("concession_documents", formattedFiles, {
      shouldValidate: true,
    });
  };

  const [mineral_stockyardsFiles, setMineral_stockyardsFiles] = useState<
    FileType[][]
  >([]);
  // Handle stockyard documents change
  const handleStockyardDocumentsChange = (
    index: number,
    files: UploadedFile[],
  ) => {
    const formattedFiles = files.map((file) => ({
      file_name: file.file_name,
      file_size: file.file_size,
      file_type: file.file_type,
      file_url: file.file_url,
    }));

    // หาไฟล์ใหม่ที่มี file object (เพิ่งอัปโหลด)
    const newFilesWithFileObject: FileType[] = files
      .filter((f) => f.file) // กรองเฉพาะที่มี file object
      .map((f) => ({
        file: f.file as File,
        url: f.file_url,
        type: f.file_type,
      }));

    // หา URL ของไฟล์ปัจจุบันและไฟล์ใหม่เพื่อใช้ในการตรวจสอบโดยไม่ต้องซ้อนฟังก์ชัน
    const currentUrls = new Set(files.map((f) => f.file_url));
    const newFileUrls = new Set(newFilesWithFileObject.map((f) => f.url));

    // อัปเดต state โดยรวมไฟล์เก่า (จาก state) กับไฟล์ใหม่
    setMineral_stockyardsFiles((prev) => {
      const updated = [...prev];
      const existingFiles = updated[index] || [];

      // เก็บไฟล์เก่าที่ยังคงอยู่ใน files list และไม่ซ้ำกับไฟล์ใหม่
      const existingFilesStillPresent = existingFiles.filter(
        (existing) =>
          currentUrls.has(existing.url) && !newFileUrls.has(existing.url),
      );

      // รวมไฟล์เก่าที่ยังอยู่ + ไฟล์ใหม่
      updated[index] = [
        ...existingFilesStillPresent,
        ...newFilesWithFileObject,
      ];
      return updated;
    });

    setValue(`mineral_stockyards.${index}.documents`, formattedFiles, {
      shouldValidate: true,
    });
  };

  // Get stockyard documents for a specific index
  const getStockyardDocuments = (index: number): UploadedFile[] => {
    return (mineralStockyards[index]?.documents || []) as UploadedFile[];
  };
  // getdata
  const getDataStep3 = () => {
    if (dataStep3) {
      reset({ ...dataStep3 });

      // Update map center from stored polygon coordinates
      if (
        dataStep3.concession_polygon_coordinates &&
        dataStep3.concession_polygon_coordinates.length > 0
      ) {
        const coords = dataStep3.concession_polygon_coordinates;
        const sumLng = coords.reduce((acc, coord) => acc + coord.lng, 0);
        const sumLat = coords.reduce((acc, coord) => acc + coord.lat, 0);
        setMapCenter([sumLng / coords.length, sumLat / coords.length]);
      } else if (dataStep3.mine_coordinates) {
        // Try to parse from mine_coordinates string
        const coords = parseCoordinatesString(dataStep3.mine_coordinates);
        if (coords.length > 0) {
          const sumLng = coords.reduce((acc, c) => acc + c.lng, 0);
          const sumLat = coords.reduce((acc, c) => acc + c.lat, 0);
          setMapCenter([sumLng / coords.length, sumLat / coords.length]);
        }
      }
    }
  };

  const {
    loadFilesFromIndexedDB,
    saveFilesToIndexedDB,
    saveGroupedFilesToIndexedDB,
    loadAllGroupedFilesFromIndexedDB,
    clearAllFilesFromIndexedDB,
  } = useFileStorage();
  // Helper function to convert MIME type to file type number (1 = image, 2 = pdf)
  const getFileTypeFromMime = (mimeType: string): number => {
    if (mimeType.startsWith("image/")) return 1;
    if (mimeType === "application/pdf") return 2;
    return 0;
  };

  const getFilesFromIndexedDB = async () => {
    try {
      // Load concession documents
      const loadedDocumentBusines =
        await loadFilesFromIndexedDB("documentBusines");
      const getDocumentBusines = loadedDocumentBusines.map((file) => ({
        file,
        url: URL.createObjectURL(file),
        type: getFileTypeFromMime(file.type),
      }));
      setDocumentBusines(getDocumentBusines);
      const formattedFiles = getDocumentBusines.map((file) => ({
        file_name: file.file.name,
        file_size: file.file.size,
        file_type: getFileTypeFromMime(file.file.type),
        file_url: file.url,
      }));
      setValue("concession_documents", formattedFiles, {
        shouldValidate: true,
      });

      // Load ALL mineral stockyard files from IndexedDB (grouped by index)
      const allStockyardFilesFromDB = await loadAllGroupedFilesFromIndexedDB(
        "mineral_stockyardsFiles",
      );

      const loadedMineralStockyardsFiles: FileType[][] = [];
      for (let i = 0; i < allStockyardFilesFromDB.length; i++) {
        const stockyardFiles = allStockyardFilesFromDB[i];
        const mapData = stockyardFiles.map((file) => ({
          file,
          url: URL.createObjectURL(file),
          type: getFileTypeFromMime(file.type),
        }));
        loadedMineralStockyardsFiles.push(mapData);

        // Set documents for each stockyard
        const formattedStockyardFiles = mapData.map((f) => ({
          file_name: f.file.name,
          file_size: f.file.size,
          file_type: getFileTypeFromMime(f.file.type),
          file_url: f.url,
        }));
        setValue(`mineral_stockyards.${i}.documents`, formattedStockyardFiles, {
          shouldValidate: true,
        });
      }
      setMineral_stockyardsFiles(loadedMineralStockyardsFiles);
    } catch (error) {
      console.error("Error loading files from IndexedDB:", error);
    }
  };

  const saveToIndexedDB = async () => {
    try {
      await clearAllFilesFromIndexedDB();

      // Save concession documents
      if (documentBusines.length > 0) {
        await saveFilesToIndexedDB(
          "documentBusines",
          documentBusines.map((doc) => doc.file),
        );
      }

      // Save mineral stockyard files with group index
      if (mineral_stockyardsFiles?.length > 0) {
        console.log(
          "mineral_stockyardsFiles = ",
          JSON.stringify(mineral_stockyardsFiles, null, 2),
        );
        for (let i = 0; i < mineral_stockyardsFiles.length; i++) {
          const stockyardFiles = mineral_stockyardsFiles[i];
          if (stockyardFiles && stockyardFiles.length > 0) {
            await saveGroupedFilesToIndexedDB(
              "mineral_stockyardsFiles",
              i,
              stockyardFiles.map((f) => f.file),
            );
          }
        }
      }
    } catch (error) {
      console.error("Error saving files to IndexedDB:", error);
    }
  };

  // Helper to format date to ISO string for Redux
  const formatDateToISO = (date: any) => {
    if (!date) return null;
    return typeof date === "object" && date instanceof Date
      ? date.toISOString()
      : date;
  };

  // Form submit handler
  const onSubmit = (data: Step3FormInput) => {
    if (!data) return;

    saveToIndexedDB();

    const serializedData = {
      ...data,
      investment_license_date: formatDateToISO(data.investment_license_date),
      project_start_date: formatDateToISO(data.project_start_date),
      project_end_date: formatDateToISO(data.project_end_date),
    };

    dispatch(setDataStep3(serializedData));
    notification("success", "ບັນທຶກຂໍ້ມູນສຳເລັດ", null);
    nextStep(3);
  };

  // Add new stockyard
  const handleAddStockyard = () => {
    append(defaultMineralStockyard);
  };

  // Remove stockyard
  const handleRemoveStockyard = (index: number) => {
    if (fields.length > 1) {
      remove(index);
    }
  };

  return {
    getDataStep3,
    // Form
    control,
    handleSubmit,
    errors,
    fields,
    handleAddStockyard,
    handleRemoveStockyard,
    onSubmit,
    STOCKYARD_TYPES,
    OWNERSHIP_TYPES,
    INVESTMENT_FORMS,
    ENTERPRISE_TYPES,
    // File upload handlers
    concessionDocuments: concessionDocuments as UploadedFile[],
    handleConcessionDocumentsChange,
    handleStockyardDocumentsChange,
    getStockyardDocuments,
    // Document files with File object
    documentBusines,
    // Polygon coordinates
    concessionPolygonCoordinates,
    handlePolygonCoordinatesChange,
    getMapCenter,
    // Two-way binding for mine coordinates
    mapCenter,
    handleCoordinatesInputChange,
    handlePolygonToCoordinatesInput,
    // IndexedDB file handlers
    getFilesFromIndexedDB,
    mineral_stockyardsFiles,
  };
};
