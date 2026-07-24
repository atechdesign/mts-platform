import { Request, Response } from "express";
import { HrService } from "../services/hr.service";

export class HrController {
  static async getWorkforcePlanning(req: Request, res: Response) {
    try {
      const summary = await HrService.getWorkforcePlanningSummary();
      return res.json({ status: "ok", data: summary });
    } catch (err: any) {
      console.error("[HrController.getWorkforcePlanning] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getForeignWorkers(req: Request, res: Response) {
    try {
      const summary = await HrService.getForeignWorkersSummary();
      return res.json({ status: "ok", data: summary });
    } catch (err: any) {
      console.error("[HrController.getForeignWorkers] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getLaborManagement(req: Request, res: Response) {
    try {
      const summary = await HrService.getLaborSummary();
      return res.json({ status: "ok", data: summary });
    } catch (err: any) {
      console.error("[HrController.getLaborManagement] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }
}
