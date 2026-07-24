import multer from "multer";
import path from "path";
import fs from "fs";

const uploadDir = path.join(process.cwd(), "public", "uploads");

// Ensure upload directory exists
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

export const uploadMiddleware = multer({
  storage,
  // Decode multipart filename param as UTF-8 so non-ASCII names (e.g. Lao) survive intact.
  defParamCharset: "utf8",
  limits: { fileSize: 30 * 1024 * 1024 }, // 30 MB limits
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/jpg",
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      // Reject file without throwing an error
      cb(null, false);
    }
  },
});
