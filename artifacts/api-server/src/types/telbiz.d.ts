// Ambient types for the `telbiz` SMS SDK (Codecamplao/Telbiz.SDK.NODEJS),
// which ships as plain CommonJS with no bundled type declarations.
// Mirrors node_modules/telbiz/index.js (v1.0.8).
declare module "telbiz" {
  export type TelbizSmsHeaderKey =
    | "Default"
    | "News"
    | "Promotion"
    | "OTP"
    | "Info"
    | "Unknown";

  export default class Telbiz {
    constructor(clientId: string, secret: string);
    /** Sender/brand titles. Values e.g. Default→"Telbiz", OTP→"OTP". */
    SMSHeader: Record<TelbizSmsHeaderKey, string>;
    GetAccessToken(): Promise<string>;
    /** header = an SMSHeader value; phone = digits only, start 20/30, ≤10 long. */
    SendSMSAsync(
      header: string,
      phone: string,
      message: string,
    ): Promise<unknown>;
    SendTopupAsync(phone: string, amount: number): Promise<unknown>;
  }
}
