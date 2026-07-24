import { Router } from "express";

const router = Router();

const OCR_API_BASE = (
  process.env.OCR_API_BASE || "http://202.137.155.37:8888"
).replace(/\/+$/, "");

router.post("/ocr-screenshot", async (req, res) => {
  try {
    const upstream = await fetch(`${OCR_API_BASE}/api/ocr-screenshot`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body ?? {}),
    });
    const text = await upstream.text();
    res.status(upstream.status);
    res.type(upstream.headers.get("content-type") ?? "application/json");
    return res.send(text);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res
      .status(502)
      .json({ ok: false, error: `OCR proxy failed: ${message}` });
  }
});

export default router;
