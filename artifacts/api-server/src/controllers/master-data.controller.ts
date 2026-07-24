import { Request, Response } from "express";
import { MasterDataService } from "../services/master-data.service";

export class MasterDataController {
  static async getAll(req: Request, res: Response) {
    try {
      const summary = await MasterDataService.getAll();
      return res.json({ status: "ok", data: summary });
    } catch (err: any) {
      console.error("[MasterDataController.getAll] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getEsignatureApproval(req: Request, res: Response) {
    try {
      const data = await MasterDataService.getEsignatureApproval();
      return res.json({ status: "ok", data });
    } catch (err: any) {
      console.error("[MasterDataController.getEsignatureApproval] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }
}
