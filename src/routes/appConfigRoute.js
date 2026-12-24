// routes/appConfigRoute.js
import express from "express";
import {
  getAppConfig,
  updateLoginConfig,
  updateDocumentFormats,
  uploadCampusImage,
  uploadUniversityLogo,
  addCategory,
  updateCategory,
  deleteCategory,
  addAppCategory,
  updateAppCategory,
  deleteAppCategory,
  addNocCategory,
  updateNocCategory,
  deleteNocCategory,
  updateModulesConfig,
} from "../controllers/appConfigController.js";

import { upload } from "../utility/cloudinary.js";
import { authenticate, isAdmin, isSuperAdmin } from "../middlewares/auth.middleware.js";

const handleImageUpload = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: "File nahi mili" });
  }
  req.fileUrl = req.file.path;
  next();
};

const router = express.Router();

// ─── Public ───────────────────────────────────────────────────────────────────
router.get("/", getAppConfig);

// ─── Admin only ───────────────────────────────────────────────────────────────
router.put("/", authenticate, isAdmin, updateLoginConfig);
router.put("/document-formats", authenticate, isAdmin, updateDocumentFormats);

// ─── Super Admin only (Licensing / Modules Toggle) ───────────────────────────
router.put("/modules", authenticate, isAdmin, isSuperAdmin, updateModulesConfig);

router.post(
  "/upload-image",
  authenticate,
  isAdmin,
  upload.single("campus_image"),
  handleImageUpload,
  uploadCampusImage
);

router.post(
  "/upload-logo",
  authenticate,
  isAdmin,
  upload.single("university_logo"),
  handleImageUpload,
  uploadUniversityLogo
);

// ─── Notesheet Categories ─────────────────────────────────────────────────────
router.post("/categories",       authenticate, isAdmin, addCategory);
router.put("/categories/:id",    authenticate, isAdmin, updateCategory);
router.delete("/categories/:id", authenticate, isAdmin, deleteCategory);

// ─── Application Categories ───────────────────────────────────────────────────
router.post("/app-categories",       authenticate, isAdmin, addAppCategory);
router.put("/app-categories/:id",    authenticate, isAdmin, updateAppCategory);
router.delete("/app-categories/:id", authenticate, isAdmin, deleteAppCategory);

// ─── NOC Categories ───────────────────────────────────────────────────────────
router.post("/noc-categories",       authenticate, isAdmin, addNocCategory);
router.put("/noc-categories/:id",    authenticate, isAdmin, updateNocCategory);
router.delete("/noc-categories/:id", authenticate, isAdmin, deleteNocCategory);

export default router;
