import { Request, Response } from "express";
import { z } from "zod";
import { MineralCalculationService } from "../services/mineral-calculation.service";
import { ok, fail } from "../lib/api-response";

const calculateSchema = z.object({
  mineralCode: z.string().min(1),
  quantity: z.number().positive(),
  quantityUnit: z
    .enum(["ton", "m3", "oz", "gram", "kg", "kwh", "liter", "piece", "tree", "carat"])
    .optional(),
  quality: z.number().min(0).max(100).optional(),
  moisture: z.number().min(0).max(100).optional(),
  marketPrice: z.number().min(0).optional(),
  marketType: z.enum(["domestic", "export"]).optional(),
  calorific: z.number().min(0).optional(),
  grade: z.enum(["A", "B", "C", "D", "E", "high", "common", "white", "gray"]).optional(),
  rareEarthForm: z.enum(["dried", "preliminary", "oxide"]).optional(),
  isConcentrate: z.boolean().optional(),
  gramsPerTon: z.number().min(0).optional(),
  isCompound: z.boolean().optional(),
  brPercentInCompound: z.number().min(0).max(100).optional(),
  goldPurity: z.number().min(0).max(100).optional(),
  weightGrams: z.number().min(0).optional(),
});

export class MineralCalculationController {
  static async listRates(req: Request, res: Response) {
    try {
      const article = typeof req.query.article === "string" ? req.query.article : undefined;
      const group = typeof req.query.group === "string" ? req.query.group : undefined;
      const includeInactive = req.query.includeInactive === "true";
      const data = await MineralCalculationService.listRoyaltyRates({
        article,
        group,
        includeInactive,
      });
      return res.json(ok(data));
    } catch (err: any) {
      return res.status(500).json(fail(err.message ?? "Internal error"));
    }
  }

  static async setVisibility(req: Request, res: Response) {
    try {
      const code = String(req.params.code ?? "");
      if (!code) return res.status(400).json(fail("code required", "VALIDATION_ERROR"));
      const isActive = req.body?.isActive;
      if (typeof isActive !== "boolean") {
        return res.status(400).json(fail("isActive boolean required", "VALIDATION_ERROR"));
      }
      const updated = await MineralCalculationService.setVisibility(code, isActive);
      if (!updated) return res.status(404).json(fail(`Not found: ${code}`, "NOT_FOUND"));
      return res.json(ok(updated));
    } catch (err: any) {
      return res.status(500).json(fail(err.message ?? "Internal error"));
    }
  }

  // PATCH /api/mineral-calculation/rates/:code
  // Body: { rate?, quantityUnit?, priceBasis?, note? } — all fields optional
  static async patchRate(req: Request, res: Response) {
    try {
      const code = String(req.params.code ?? "");
      if (!code) return res.status(400).json(fail("code required", "VALIDATION_ERROR"));

      const { rate, quantityUnit, priceBasis, note } = req.body ?? {};
      const fields: Record<string, string> = {};
      if (rate !== undefined) fields.rate = String(rate);
      if (quantityUnit !== undefined) fields.quantityUnit = String(quantityUnit);
      if (priceBasis !== undefined) fields.priceBasis = String(priceBasis);
      if (note !== undefined) fields.note = String(note);

      if (Object.keys(fields).length === 0) {
        return res.status(400).json(fail("no editable fields provided", "VALIDATION_ERROR"));
      }

      const updated = await MineralCalculationService.patchRate(code, fields);
      if (!updated) return res.status(404).json(fail(`Not found: ${code}`, "NOT_FOUND"));
      return res.json(ok(updated));
    } catch (err: any) {
      return res.status(500).json(fail(err.message ?? "Internal error"));
    }
  }

  static async getRate(req: Request, res: Response) {
    try {
      const code = String(req.params.code ?? "");
      if (!code) return res.status(400).json(fail("code is required", "VALIDATION_ERROR"));
      const row = await MineralCalculationService.getRoyaltyByCode(code);
      if (!row) return res.status(404).json(fail(`Royalty rate not found: ${code}`, "NOT_FOUND"));
      return res.json(ok(row));
    } catch (err: any) {
      return res.status(500).json(fail(err.message ?? "Internal error"));
    }
  }

  static async listSpecialConditions(req: Request, res: Response) {
    try {
      const type =
        typeof req.query.type === "string" ? req.query.type : undefined;
      const data = await MineralCalculationService.listSpecialConditions(type);
      return res.json(ok(data));
    } catch (err: any) {
      return res.status(500).json(fail(err.message ?? "Internal error"));
    }
  }

  static async listPriceSources(req: Request, res: Response) {
    try {
      const code = typeof req.query.code === "string" ? req.query.code : undefined;
      const data = await MineralCalculationService.listPriceSources(code);
      return res.json(ok(data));
    } catch (err: any) {
      return res.status(500).json(fail(err.message ?? "Internal error"));
    }
  }

  static async listCoalTiers(_req: Request, res: Response) {
    try {
      const data = await MineralCalculationService.listAllCoalTiers();
      return res.json(ok(data));
    } catch (err: any) {
      return res.status(500).json(fail(err.message ?? "Internal error"));
    }
  }

  static async getCoalTier(req: Request, res: Response) {
    try {
      const coalType = req.query.coalType as string;
      const kcal = Number(req.query.kcal);
      if (!coalType || !Number.isFinite(kcal)) {
        return res.status(400).json(fail("coalType and kcal required", "VALIDATION_ERROR"));
      }
      const tier = await MineralCalculationService.getCoalTier(coalType as any, kcal);
      if (!tier) return res.status(404).json(fail("Tier not found", "NOT_FOUND"));
      return res.json(ok(tier));
    } catch (err: any) {
      return res.status(500).json(fail(err.message ?? "Internal error"));
    }
  }

  static async calculate(req: Request, res: Response) {
    const parsed = calculateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json(fail(parsed.error.issues.map((i) => i.message).join("; "), "VALIDATION_ERROR"));
    }
    try {
      const result = await MineralCalculationService.calculate(parsed.data);
      return res.json(ok(result));
    } catch (err: any) {
      return res.status(422).json(fail(err.message ?? "Calculation error", "BUSINESS_RULE_VIOLATION"));
    }
  }
}
