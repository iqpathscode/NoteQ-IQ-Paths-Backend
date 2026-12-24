import express from "express";

// Controllers
import { createAdmin } from "../controllers/admin.controller.js";

// Auth
import {
  login,
  changePassword,
  getMe,
  // createUserByAdmin,
  logout,
  forgotPassword,
  resetPassword,
} from "../controllers/login/auth.controller.js";

import {
  createUserByAdmin
} from "../controllers/userController.js"
// import { signup, 
//  } from "../controllers/signup/auth.controller.js";

// School & Department
import {
  createSchool,
  getSchools,
  deleteSchool,
} from "../controllers/school.controller.js";

import {
  createDepartment,
  getDepartments,
  deleteDepartment,
} from "../controllers/department.controller.js";

// Notesheet Creation
import {
  createNotesheet,
  getEligibleRoles,
  forwardChainOnly,
  getExecutionNotesheets,
  forwardExecutionNotesheet,
  completeExecutionNotesheet,
  getNotesheetForRef,
  deleteNotesheet,
  editNotesheet,
} from "../controllers/createNote.controller.js";

// Roles
import {
  createRole,
  getAllRoles,
  // assignPowerToRole,
  // assignDeptToRole,
  updateDeptOfRole,
  deleteRole,
  getRoleAssignedEmployee,
  updateRole,
} from "../controllers/role.controller.js";

// Power
import {
  createPower,
  getAllPowers,
  // updatePowerOfFaculty,
  deletePower,
} from "../controllers/power.controller.js";

// Employee
import {
  getEmployeeDetailsById,
  getEmployeeNotesheetSummary,
  getEmployeesWithDetails,
  updateEmployeeStatus,
  switchEmployeeRole,
  transferRole,
  assignRoleToFaculty,
  // updateRoleOfFaculty,
  getProfile,
  updateProfile,
} from "../controllers/employe.controller.js";

// Notesheet
import {
  getNotesheetById,
  getNotesheetsForEmployee,
  getAllNotesheets,
  getApprovalFlow,
  getRecentNotesheets,
  getAllNotesheetsByScope,
  getDepartmentsByRole,
} from "../controllers/notesheet.controller.js";

import { getCombinedDashboardData } from "../controllers/dashboard.controller.js";

// Actions
import {
  approveNotesheetDirect,
  approveNotesheetChain,
  rejectNotesheet,
  sendQuery,
  replyQuery,
  getReceivedNotesheets,
  getQueriesByNoteId,
  forwardNotesheetDirect,
  getProcessedNotesheets,
  getApprovedNotesheetsByRole,
  locateNotesheet,
} from "../controllers/notesheetAction.controller.js";

// Upload
import { upload } from "../utility/cloudinary.js";
import { uploadAttachment } from "../controllers/upload.controller.js";

// Excel
import { bulkSignup } from "../controllers/execl.contorller.js";
import { uploadExcel } from "../utility/excel.js";


// Middleware
import { authenticate, isAdmin, verifyAdminSecret, ensureNotTemporaryRole, requireModule } from "../middlewares/auth.middleware.js";
import { loginRateLimiter, forgotPasswordRateLimiter } from "../middlewares/rateLimiter.middleware.js"

import {
  createNotesheetHeader,
  getActiveNotesheetHeader,
  getAllNotesheetHeaders,
  updateNotesheetHeader,
  deleteNotesheetHeader,
} from "../controllers/notesheetHeader.controller.js";

const router = express.Router();

const blockTempRoleNotesheet = ensureNotTemporaryRole("Notesheet");

router.post("/admin", verifyAdminSecret, createAdmin); 


// ======================== AUTH ========================
router.post("/login", loginRateLimiter, login);
router.get("/me", authenticate, getMe);
router.put("/change-password", authenticate, changePassword);
router.post("/admin/create-user", authenticate, isAdmin, createUserByAdmin);
router.post("/logout", logout);
router.post("/forgot-password", forgotPasswordRateLimiter, forgotPassword);
router.post("/reset-password/:token", resetPassword);


// ======================== UPLOAD ========================
router.post("/upload", authenticate, upload.single("file"), uploadAttachment); 


// ======================== SCHOOL ========================
router.post("/school", authenticate, isAdmin, createSchool);
router.get("/school", authenticate, getSchools);
router.delete("/school/:id", authenticate, isAdmin, deleteSchool);


// ======================== DEPARTMENT ========================
router.post("/department", authenticate, isAdmin, createDepartment);
router.get("/department", authenticate, getDepartments);
router.delete("/department/:id", authenticate, isAdmin, deleteDepartment);


// ======================== POWER ========================
router.post("/power", authenticate, isAdmin, createPower);
router.get("/power", authenticate, getAllPowers);
router.delete("/power/:id", authenticate, isAdmin, deletePower);


// ======================== ROLE ========================
router.put("/role/switch-role", authenticate, switchEmployeeRole);
router.post("/role", authenticate, isAdmin, createRole);
router.get("/role", authenticate, getAllRoles);
router.get("/roles/eligible", authenticate, getEligibleRoles);
router.put("/role/:id", authenticate, isAdmin, updateRole);
router.put("/role", authenticate, isAdmin, updateRole);
router.delete("/role/:id", authenticate, isAdmin, deleteRole);
router.get("/role/:role_id/assigned-employee", authenticate, getRoleAssignedEmployee);
router.post("/assign-role", authenticate, isAdmin, assignRoleToFaculty);



router.put("/update-dept-role", authenticate, isAdmin, updateDeptOfRole);
router.put("/transfer-role", authenticate, transferRole);
router.get("/profile", authenticate, getProfile);
router.put("/update-profile", authenticate, upload.single("signature"), updateProfile);


// ======================== EMPLOYEES ========================
router.get("/employees", authenticate, getEmployeesWithDetails);
router.get("/employee/:empId", authenticate, getEmployeeDetailsById);
router.put("/employee/:empId/status", authenticate, isAdmin, updateEmployeeStatus);
router.get("/employee/:empId/notesheets/summary", authenticate, requireModule("notesheet"), getEmployeeNotesheetSummary);
router.get("/notesheets/approved", authenticate, requireModule("notesheet"), getApprovedNotesheetsByRole);


// ======================== NOTESHEET ========================
router.post("/notesheet", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), createNotesheet);
router.get("/notesheets/execution", authenticate, requireModule("notesheet"), getExecutionNotesheets);
router.get("/notesheet/for-ref", authenticate, requireModule("notesheet"), getNotesheetForRef);

router.get("/notesheets", authenticate, requireModule("notesheet"), getAllNotesheets);
router.get("/notesheets/recent", authenticate, requireModule("notesheet"), getRecentNotesheets);
router.get("/notesheets/received", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), getReceivedNotesheets);
router.get("/notesheets/employee", authenticate, requireModule("notesheet"), getNotesheetsForEmployee);
router.get("/notesheets/scope", authenticate, requireModule("notesheet"), getAllNotesheetsByScope);
router.get("/notesheets/processed", authenticate, requireModule("notesheet"), getProcessedNotesheets);
router.get("/departments/by-role", authenticate, getDepartmentsByRole);
router.get("/dashboard/combined", authenticate, getCombinedDashboardData);

router.get("/notesheets/:noteId/locate", authenticate, requireModule("notesheet"), locateNotesheet);
router.get("/notesheets/:noteId/approval-flow", authenticate, requireModule("notesheet"), getApprovalFlow);
router.get("/notesheets/:noteId", authenticate, requireModule("notesheet"), getNotesheetById); 
router.delete("/notesheet/:note_id", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), deleteNotesheet);
router.put("/notesheet/:note_id/edit", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), editNotesheet);


// ======================== NOTESHEET ACTIONS ========================
router.put("/notesheets/:noteId/approve-direct", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), approveNotesheetDirect);
router.put("/notesheets/:noteId/approve-chain", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), approveNotesheetChain);
router.put("/notesheets/:noteId/forward-direct", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), forwardNotesheetDirect);
router.put("/notesheets/forward", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), forwardChainOnly);
router.put("/notesheets/:noteId/reject", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), rejectNotesheet);
router.put("/notesheets/:noteId/query", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), sendQuery);
router.put("/notesheets/:noteId/reply-query", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), replyQuery);
router.get("/notesheets/:noteId/queries", authenticate, requireModule("notesheet"), getQueriesByNoteId);
router.put("/notesheets/:noteId/forward-execution", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), forwardExecutionNotesheet);
router.put("/notesheets/:noteId/complete-execution", authenticate, blockTempRoleNotesheet, requireModule("notesheet"), completeExecutionNotesheet);


// ======================== NOTESHEET HEADERS ========================
router.post(
  "/notesheet/headers",
  authenticate, isAdmin,         
  upload.fields([{ name: "left_logo", maxCount: 1 }, { name: "right_logo", maxCount: 1 }]),
  createNotesheetHeader
);
router.put(
  "/notesheet/headers/:id",
  authenticate, isAdmin,        
  upload.fields([{ name: "left_logo", maxCount: 1 }, { name: "right_logo", maxCount: 1 }]),
  updateNotesheetHeader
);
router.get("/notesheet/headers/active", getActiveNotesheetHeader); 
router.get("/notesheet/headers", authenticate, getAllNotesheetHeaders);   
router.delete("/notesheet/headers/:id", authenticate, isAdmin, deleteNotesheetHeader);

// ======================== EXCEL ========================
router.post(
  "/bulk-upload",
  authenticate, isAdmin,          
  uploadExcel.single("file"),
  bulkSignup
);


export default router;