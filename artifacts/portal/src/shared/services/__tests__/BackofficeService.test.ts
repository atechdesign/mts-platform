import { toBackofficeDataUser } from "../BackofficeService";
import { isCompanyRole, roleLabel } from "@/shared/utils/roleLabel";

jest.mock("@/shared/services/axios", () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

describe("backoffice company auth profile normalization", () => {
  it("shows a localized role label for bare company accounts", () => {
    expect(roleLabel("company", "lo")).toBe("ບໍລິສັດ");
    expect(roleLabel("company", "en")).toBe("Company");
  });

  it("recognizes bare company as a company role", () => {
    expect(isCompanyRole("company")).toBe(true);
    expect(isCompanyRole("company_user")).toBe(true);
    expect(isCompanyRole("company_admin")).toBe(true);
    expect(isCompanyRole("admin")).toBe(false);
  });

  it("normalizes a backend company profile into the backoffice DataUser shape", () => {
    const user = toBackofficeDataUser({
      id: 167,
      email: "aidc@mts.test",
      name: "AIDC Trading (Test)",
      role: "company",
      category: "company",
      companyId: 2582,
      companyName: "ບໍລິສັດ AIDC ການຄ້າແຮ່ ຈຳກັດ",
      phone: "02055550000",
      approvalStatus: "approved",
    });

    expect(user).toMatchObject({
      id: "167",
      email: "aidc@mts.test",
      first_name_en: "AIDC Trading (Test)",
      last_name_en: "",
      role: "company_user",
      phone_main: "02055550000",
      company_verification_status: "approved",
      company_detail: {
        id: "2582",
        company_name: "ບໍລິສັດ AIDC ການຄ້າແຮ່ ຈຳກັດ",
        owner_name: "AIDC Trading (Test)",
      },
    });
  });
});
