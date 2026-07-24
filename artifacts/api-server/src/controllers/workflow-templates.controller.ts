import { Request, Response } from "express";
import { z } from "zod";
import { ok, fail } from "../lib/api-response";
import { workflowTemplateService } from "../services/workflow-template.service";

const stepSchema = z.object({
  stepName: z.string().min(1),
  stepOrder: z.number().int().positive(),
  assignedRole: z.string().min(1),
  description: z.string().optional(),
  isTerminal: z.boolean(),
  slaHours: z.number().int().positive().nullable().optional(),
});

const createSchema = z.object({
  moduleId: z.string().min(1),
  nameLao: z.string().min(1),
  nameEn: z.string().optional(),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  steps: z.array(stepSchema).min(1),
});

const updateSchema = createSchema.partial();

function parseId(raw: string | string[]): number {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(v ?? "", 10);
}

function errorResponse(err: unknown, res: Response) {
  const msg = err instanceof Error ? err.message : "Server error";
  if (
    msg.startsWith("STEP_") ||
    msg === "STEPS_REQUIRED" ||
    msg === "TERMINAL_STEP_REQUIRED"
  ) {
    return res.status(400).json(fail(msg, msg));
  }
  return res.status(500).json(fail(msg));
}

export class WorkflowTemplatesController {
  static async list(req: Request, res: Response) {
    try {
      const moduleId = (req.query.moduleId as string | undefined)?.trim();
      const data = await workflowTemplateService.listTemplates(moduleId);
      return res.json(ok(data));
    } catch (err) {
      return errorResponse(err, res);
    }
  }

  static async getOne(req: Request, res: Response) {
    try {
      const id = parseId(req.params.id);
      if (!Number.isFinite(id))
        return res.status(400).json(fail("Invalid id"));
      const data = await workflowTemplateService.getById(id);
      if (!data) return res.status(404).json(fail("Not found"));
      return res.json(ok(data));
    } catch (err) {
      return errorResponse(err, res);
    }
  }

  static async create(req: Request, res: Response) {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json(fail("Invalid body", "INVALID_BODY"));
    try {
      const data = await workflowTemplateService.create(parsed.data);
      return res.status(201).json(ok(data));
    } catch (err) {
      return errorResponse(err, res);
    }
  }

  static async update(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json(fail("Invalid id"));
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json(fail("Invalid body", "INVALID_BODY"));
    try {
      const data = await workflowTemplateService.update(id, parsed.data);
      if (!data) return res.status(404).json(fail("Not found"));
      return res.json(ok(data));
    } catch (err) {
      return errorResponse(err, res);
    }
  }

  static async setDefault(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json(fail("Invalid id"));
    try {
      const data = await workflowTemplateService.setDefault(id);
      if (!data) return res.status(404).json(fail("Not found"));
      return res.json(ok(data));
    } catch (err) {
      return errorResponse(err, res);
    }
  }

  static async remove(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json(fail("Invalid id"));
    try {
      const removed = await workflowTemplateService.remove(id);
      if (!removed) return res.status(404).json(fail("Not found"));
      return res.json(ok({ id, removed: true }));
    } catch (err) {
      return errorResponse(err, res);
    }
  }
}
