export interface ListTypeInfo {
  icon: React.ReactNode;
  title: string;
  description: string;
}
export interface FormStep2 {
  gender: number;
  name_la: string | null;
  last_name_la: string | null;
  name_en: string | null;
  last_name_en: string | null;
  code_tel_pk: string | null;
  tel_pk: string | null;
  code_tel: string | null;
  tel: string | null;
  email: string | null;
  passworld: string | null;
  doc_type: number;
  national_no: string | null;
  expired_day: Date | null;
}

// step 1
export interface FormStep1 {
  code_phone: string | null;
  phone: string | null;
  email: string | null;

  name: string | null;
  last_name: string | null;
  address: string | null;
  code_phone_contact: string | null;
  phone_contact: string | null;
  // card info
  type_info: number;
  card_no: string | null;
  card_expired: Date | null;
  // passport
  passport_no: string | null;
  passport_startDate: Date | null;
  passport_expired: Date | null;
  // list file
  logoFiles: FileType[] | null;
  logoFilesPdf: FileType[] | null;
  enterpriseFiles: FileType[] | null;
  enterpriseFilesPdf: FileType[] | null;
  imageFiles: FileType[] | null;
  pdfFiles: FileType[] | null;
  userImageFiles: FileType[] | null;
  userPdfFiles: FileType[] | null;
}
export interface FileType {
  url: string;
  file: File;
}
export interface ListTypeUser {
  icon: string;
  title: string;
  value: string;
  detail: string;
}
export interface FILES {
  url: string;
  file: File;
}
// step 3
export interface UserSignin {
  name: string | null;
  lastName: string | null;
  position: string | null;
  email: string | null;
  password?: string | null;
  code_phone?: string | null;
  phone?: string | null;
}
export interface Assistant {
  file?: FileType;
  name: string | null;
  lastName: string | null;
  position: string | null;
  email: string | null;
  code_phone: string | null;
  phone: string | null;
}
export interface StatusRegister {
  track_id: string;
  status: string;
  updated_at: string;
  reviewer_notes?: string | null;
  business_id?: string | null;
  created_at?: string;
}
