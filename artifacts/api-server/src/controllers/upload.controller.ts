import { Request, Response } from "express";

export const uploadFiles = (req: Request, res: Response) => {
  try {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      return res.status(400).json({ error: "no files uploaded" });
    }
    
    // Map files to URL paths
    const urls = files.map((f) => `/uploads/${f.filename}`);
    
    return res.json({ urls });
  } catch (e) {
    console.error("Upload failed:", e);
    return res.status(500).json({ error: "upload failed" });
  }
};
