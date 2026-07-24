import { Router } from "express";
import { uploadMiddleware } from "../middlewares/upload.middleware";
import { uploadFiles } from "../controllers/upload.controller";

const router = Router();

// Bind route to controller and middleware
router.post("/upload", uploadMiddleware.array("files", 10), uploadFiles);

export default router;
