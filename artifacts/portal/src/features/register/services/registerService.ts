import axios from "@/shared/services/axios";
import { GetEnterpriseRecordResult } from "@/shared/types/verifyBusiness";
import type { AxiosResponse } from "axios";

interface BusinessDetailRequest {
  readonly business_id: string;
}

interface BusinessDetailPayload {
  data: {
    GetEnterpriseRecordResult: GetEnterpriseRecordResult;
  };
}

type BusinessDetailResponse = AxiosResponse<BusinessDetailPayload>;

interface SubmitRegisterResponsePayload {
  success?: boolean;
  track_id?: string;
  data?: {
    track_id?: string;
  };
  request?: {
    trackId?: string;
    track_id?: string;
  };
}

type SubmitRegisterResponse = AxiosResponse<SubmitRegisterResponsePayload>;

interface RequestOtpParams {
  readonly phone?: string;
  readonly email?: string;
}

interface VerifyOtpRequest {
  readonly phone?: string;
  readonly email?: string;
  readonly otp: string;
}

// Friendly Lao message shown when the backend returns 5xx (typically because
// the registration tables haven't been created yet via `pnpm db:push`).
const SERVICE_UNAVAILABLE =
  "ບໍລິການລົງທະບຽນຍັງບໍ່ພ້ອມໃຫ້ບໍລິການ ກະລຸນາລອງໃໝ່ພາຍຫຼັງ ຫຼື ຕິດຕໍ່ admin";

// Wrap an axios call so that 5xx becomes a user-friendly Lao Error. 4xx
// errors (e.g. validation, OTP mismatch) are re-thrown unchanged so callers
// can display the specific backend message.
async function call<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err: any) {
    const status = err?.response?.status;
    if (status === undefined || status >= 500) {
      throw new Error(SERVICE_UNAVAILABLE);
    }
    throw err;
  }
}

function text(value: unknown = "") {
  return { _text: String(value ?? "").trim() };
}

function emptyLocation(address = "") {
  return {
    districtId: text(),
    districtNameEnglish: text(),
    districtNameLao: text(),
    geoLocation: {
      Latitude: text(),
      Longitude: text(),
    },
    provinceId: text(),
    provinceNameEnglish: text(),
    provinceNameLao: text(),
    street: text(address),
    villageId: text(),
    villageNameEnglish: text(),
    villageNameLao: text(),
  };
}

function emptyAddress(address = "") {
  return {
    districtId: text(),
    districtNameEnglish: text(),
    districtNameLao: text(),
    geoLocation: {
      Latitude: text(),
      Longitude: text(),
    },
    provinceId: text(),
    provinceNameEnglish: text(),
    provinceNameLao: text(),
    street: text(address),
    villageId: text(),
    villageNameEnglish: text(),
    villageNameLao: text(),
  };
}

function normalizeBusinessDetail(raw: any): GetEnterpriseRecordResult {
  if (raw?.publicEnterpriseRecord) return raw as GetEnterpriseRecordResult;

  const found =
    raw?.found === true ||
    Boolean(raw?.tin || raw?.name_lao || raw?.name_english || raw?.business_reg_no);
  const address = found ? raw?.address ?? "" : "";
  const enterpriseId = found
    ? raw?.business_id ?? raw?.business_reg_no ?? raw?.tin ?? ""
    : "";
  const tin = found ? raw?.tin ?? raw?.business_id ?? "" : "";
  const phone = found ? raw?.phone ?? "" : "";
  const registeredDate = found
    ? raw?.business_reg_date ?? raw?.registered_date ?? ""
    : "";

  return {
    _attributes: { a: "", i: "" },
    publicEnterpriseRecord: {
      cancellationDate: text(),
      enterpriseId: text(enterpriseId),
      enterpriseLegalStructure: text(),
      enterpriseLocation: emptyLocation(address),
      enterpriseNameEnglish: text(found ? raw?.name_english ?? "" : ""),
      enterpriseNameLao: text(found ? raw?.name_lao ?? "" : ""),
      foreignInvestorFlag: text(),
      investmentAmount: text(),
      investmentCurrency: text(),
      investors: {
        InvestorRecord: {
          address: emptyAddress(address),
          cardNumber: text(tin),
          mobileNumber: text(phone),
          name: text(found ? raw?.director ?? "" : ""),
          nationality: text(),
          ownershipPercentage: text(),
          telephoneNumber: {},
        },
      },
      isicCodes: { SectorCode: [] },
      lastUpdateDate: text(),
      lsicCodes: { SectorCode: [] },
      registrationCertificateNumber: text(found ? raw?.business_reg_no ?? "" : ""),
      registrationDate: text(registeredDate),
      registrationOfficeCode: text(),
      registrationOfficeType: text(),
      representativeGender: text("M"),
      representativeIdCardNumber: text(),
      representativeIdCardType: text(),
      representativeName: text(found ? raw?.director ?? "" : ""),
      representativeNationality: text(),
      representativePhoneNumber: text(phone),
      representativePositionType: text(),
      taxRecord: {
        lastUpdateDate: text(registeredDate),
        registrationDate: text(registeredDate),
        taxFilingStatus: text(),
        taxPaidStatus: text(),
        taxPermanentClosureDate: text(),
        taxStatus: text(found ? "Active" : ""),
        tin: text(tin),
        vatEffectiveDate: text(),
        vatStatus: text(),
      },
    },
    serviceResults: {
      statusCode: text(found ? "200" : "404"),
      statusDescription: text(found ? "Success" : "NotFound"),
      statusdetails: {},
    },
  };
}

function normalizeBusinessDetailPayload(payload: any): BusinessDetailPayload {
  const raw =
    payload?.data?.GetEnterpriseRecordResult ??
    payload?.data?.data?.GetEnterpriseRecordResult ??
    payload?.GetEnterpriseRecordResult ??
    payload;

  return {
    data: {
      GetEnterpriseRecordResult: normalizeBusinessDetail(raw),
    },
  };
}

export const registerService = {
  async getBusinessDetail(
    request: BusinessDetailRequest,
  ): Promise<BusinessDetailResponse> {
    const response = await call(() =>
      axios.post<BusinessDetailPayload>("/api/v1/business-detail/", request),
    );
    response.data = normalizeBusinessDetailPayload(response.data);
    return response;
  },

  async requestOtp(payload: RequestOtpParams): Promise<void> {
    await call(() => axios.post("/api/v1/regis-requests/otp/", payload));
  },

  async verifyOtp(request: VerifyOtpRequest): Promise<void> {
    await call(() => axios.post("/api/v1/regis-requests/verify/", request));
  },
  async submitRegister(data: any): Promise<SubmitRegisterResponse> {
    return await call(() =>
      axios.post<SubmitRegisterResponsePayload>("/api/v1/regis-requests/", data),
    );
  },
  async getStatusRegister(track_id: string): Promise<any> {
    return await call(() =>
      axios.get(`/api/v1/regis-requests/track/${track_id}/`),
    );
  },
};
