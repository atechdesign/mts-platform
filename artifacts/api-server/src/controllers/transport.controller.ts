import { Request, Response } from "express";
import { TransportService } from "../services/transport.service";
import { createNotification } from "../lib/notify";

export class TransportController {
  static async getDashboardSummary(req: Request, res: Response) {
    try {
      const summary = await TransportService.getDashboardSummary();
      return res.json({ status: "ok", data: summary });
    } catch (err: any) {
      console.error("[TransportController.getDashboardSummary] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getTracking(req: Request, res: Response) {
    try {
      const data = await TransportService.getTracking();
      return res.json({ status: "ok", data });
    } catch (err: any) {
      console.error("[TransportController.getTracking] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getCheckpointInspection(req: Request, res: Response) {
    try {
      const data = await TransportService.getCheckpointInspection();
      return res.json({ status: "ok", data });
    } catch (err: any) {
      console.error("[TransportController.getCheckpointInspection] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getTransportPermitOverview(req: Request, res: Response) {
    try {
      const data = await TransportService.getTransportPermitOverview();
      return res.json({ status: "ok", data });
    } catch (err: any) {
      console.error("[TransportController.getTransportPermitOverview] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getCheckpointOfficer(req: Request, res: Response) {
    try {
      const data = await TransportService.getCheckpointOfficer();
      return res.json({ status: "ok", data });
    } catch (err: any) {
      console.error("[TransportController.getCheckpointOfficer] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getPermitHistory(req: Request, res: Response) {
    try {
      const data = await TransportService.getPermitHistory();
      return res.json({ status: "ok", data });
    } catch (err: any) {
      console.error("[TransportController.getPermitHistory] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async updatePermitStatus(req: Request, res: Response) {
    const rawPermitNo = req.params.permitNo;
    const permitNo = Array.isArray(rawPermitNo) ? rawPermitNo[0] : rawPermitNo;
    const { status, arrivalTime } = req.body ?? {};

    if (!permitNo || !status) {
      return res
        .status(400)
        .json({ status: "error", message: "permitNo and status are required" });
    }

    try {
      const updated = await TransportService.updatePermitStatus(permitNo, {
        status,
        arrivalTime,
      });

      if (!updated) {
        return res
          .status(404)
          .json({ status: "error", message: "Permit not found" });
      }

      // Notify the owning company that their permit's status changed.
      void createNotification({
        type: "transport_permit_status",
        titleLo: "ສະຖານະໃບກຳກັບການຂົນສົ່ງມີການປ່ຽນແປງ",
        titleEn: "Transport permit status updated",
        messageLo: `${permitNo} → ${status}`,
        messageEn: `${permitNo} → ${status}`,
        recipientCompanyId:
          (updated as any)?.companyId ?? (updated as any)?.company_id ?? undefined,
        recipientCompanyName:
          (updated as any)?.company ?? (updated as any)?.companyName ?? undefined,
        link: `/transport/permits/${permitNo}`,
        entityId: permitNo,
        actorName: req.user?.email,
      });

      return res.json({ status: "ok", data: updated });
    } catch (err: any) {
      console.error("[TransportController.updatePermitStatus] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }
}
