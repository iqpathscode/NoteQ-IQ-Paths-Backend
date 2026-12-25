import express from "express";
import { authenticate, requireModule } from "../middlewares/auth.middleware.js";
import {
  getHolidays,
  createHoliday,
  updateHoliday,
  deleteHoliday,
  getWeeklyOffPolicyController,
  updateWeeklyOffPolicy,
} from "../controllers/holiday.controller.js";

const router = express.Router();
router.use(requireModule("leave"));

router.get("/weekly-off", authenticate, getWeeklyOffPolicyController);
router.put("/weekly-off", authenticate, updateWeeklyOffPolicy);
router.get("/", authenticate, getHolidays);
router.post("/", authenticate, createHoliday);
router.patch("/:id", authenticate, updateHoliday);
router.delete("/:id", authenticate, deleteHoliday);

export default router;
