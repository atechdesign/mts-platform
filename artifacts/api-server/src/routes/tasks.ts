import { Router } from "express";
import { TasksController } from "../controllers/tasks.controller";
import { requireAuth } from "../middlewares/require-auth";

const router = Router();

router.use(requireAuth);

// Unified inbox + tasks endpoints. The frontend TasksPage uses these
// directly; system-event hooks (e.g. SalesDeclaration POST) call the
// TasksService methods straight rather than going through HTTP.
router.get("/tasks", TasksController.list);
router.post("/tasks", TasksController.create);
router.put("/tasks/:id", TasksController.update);
router.patch("/tasks/:id", TasksController.update);
router.delete("/tasks/:id", TasksController.remove);

export default router;
