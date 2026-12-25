import Holiday from "../models/leave/Holiday.model.js";
import AppConfig from "../models/counter/AppConfig.js";
import Role from "../models/userPowers/role.model.js";
import Power from "../models/userPowers/power.model.js";
import { Counter } from "../models/counter/counter.model.js";
import { getCache, setCache, deleteCache } from "../utility/cache.utils.js";
import {
  VALID_SATURDAY_RULES,
  WEEKLY_OFF_CACHE_KEY,
  normalizeWeeklyOffPolicy,
  getWeeklyOffPolicy,
} from "../utility/leaveCalc.utils.js";

/**
 * Helper: check if the authenticated user is Admin/Super Admin or holds an HR role
 */
async function canManageWeeklyOff(req) {
  if (req.user?.isAdmin || req.user?.is_super_admin) return true;

  const candidateRoleIds = [];
  const headerRoleId = Number(req.headers?.["x-active-role-id"]);
  if (headerRoleId && !isNaN(headerRoleId)) candidateRoleIds.push(headerRoleId);
  const activeRoleId = Number(req.user?.active_role_id);
  if (activeRoleId && !isNaN(activeRoleId) && !candidateRoleIds.includes(activeRoleId)) {
    candidateRoleIds.push(activeRoleId);
  }

  if (candidateRoleIds.length === 0) return false;

  const roles = await Role.find({ role_id: { $in: candidateRoleIds } }).lean();
  const powerIds = roles.map((r) => r.power_id).filter(Boolean);
  const powers = powerIds.length > 0 ? await Power.find({ power_id: { $in: powerIds } }).lean() : [];
  const powerMap = new Map(powers.map((p) => [p.power_id, p]));

  return roles.some((r) => {
    const p = powerMap.get(r.power_id);
    return (
      String(r.role_name || "").toLowerCase().includes("hr") ||
      p?.power_type === "HR" ||
      String(p?.power_name || "").toLowerCase().includes("hr")
    );
  });
}

/**
 * GET /api/holidays/weekly-off
 * Fetch organization weekly off policy (defaults to Sunday + all Saturdays off)
 */
export const getWeeklyOffPolicyController = async (req, res) => {
  try {
    const policy = await getWeeklyOffPolicy();
    return res.status(200).json({
      success: true,
      data: policy,
    });
  } catch (error) {
    console.error("getWeeklyOffPolicyController error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch weekly off policy",
      error: error.message,
    });
  }
};

/**
 * PUT /api/holidays/weekly-off
 * Update organization weekly off policy (HR / Admin)
 */
export const updateWeeklyOffPolicy = async (req, res) => {
  try {
    const allowed = await canManageWeeklyOff(req);
    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "Only HR or Admin can update weekly off policy.",
      });
    }

    const { sunday_off, saturday_rule, other_off_days } = req.body || {};

    if (typeof sunday_off !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "sunday_off must be a boolean (true or false).",
      });
    }

    const normalizedRule = String(saturday_rule || "").toUpperCase();
    if (!VALID_SATURDAY_RULES.includes(normalizedRule)) {
      return res.status(400).json({
        success: false,
        message: `saturday_rule must be one of: ${VALID_SATURDAY_RULES.join(", ")}.`,
      });
    }

    if (other_off_days !== undefined && !Array.isArray(other_off_days)) {
      return res.status(400).json({
        success: false,
        message: "other_off_days must be an array of weekday numbers (1=Mon to 5=Fri).",
      });
    }

    if (Array.isArray(other_off_days)) {
      const invalid = other_off_days.some((d) => !Number.isInteger(Number(d)) || Number(d) < 1 || Number(d) > 5);
      if (invalid) {
        return res.status(400).json({
          success: false,
          message: "other_off_days values must be integers between 1 (Mon) and 5 (Fri).",
        });
      }
    }

    const policy = normalizeWeeklyOffPolicy({
      sunday_off,
      saturday_rule: normalizedRule,
      other_off_days: other_off_days || [],
    });

    await AppConfig.findOneAndUpdate(
      { key: "app_config" },
      { $set: { "value.weekly_off_policy": policy } },
      { upsert: true, returnDocument: "after" }
    );

    await deleteCache(WEEKLY_OFF_CACHE_KEY);
    await deleteCache("app_config:*");

    return res.status(200).json({
      success: true,
      message: "Weekly off policy updated successfully.",
      data: policy,
    });
  } catch (error) {
    console.error("updateWeeklyOffPolicy error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update weekly off policy",
      error: error.message,
    });
  }
};

/**
 * GET /api/holidays
 * Fetch holidays for calendar and dropdowns
 */
export const getHolidays = async (req, res) => {
  try {
    const { year, academic_year, school_id, type } = req.query;

    const isStandardQuery = !school_id && !type;
    const cacheKey = `holidays:${academic_year || year || "all"}`;

    if (isStandardQuery) {
      const cached = await getCache(cacheKey);
      if (cached) {
        return res.status(200).json({
          success: true,
          data: cached,
          count: cached.length,
        });
      }
    }

    const andConditions = [];

    if (academic_year) {
      andConditions.push({ academic_year });
    } else if (year) {
      const y = Number(year);
      const startOfYear = new Date(y, 0, 1);
      const endOfYear = new Date(y, 11, 31, 23, 59, 59);
      andConditions.push({
        $or: [
          { holiday_date: { $gte: startOfYear, $lte: endOfYear } },
          { from_date: { $gte: startOfYear, $lte: endOfYear } },
          { to_date: { $gte: startOfYear, $lte: endOfYear } },
          { from_date: { $lte: startOfYear }, to_date: { $gte: endOfYear } },
        ],
      });
    }

    if (school_id !== undefined && school_id !== "") {
      andConditions.push({
        $or: [{ school_id: 0 }, { school_id: Number(school_id) }],
      });
    }

    if (type) {
      andConditions.push({ type: String(type).toUpperCase() });
    }

    const filter = andConditions.length > 0 ? { $and: andConditions } : {};
    const holidays = await Holiday.find(filter).sort({ holiday_date: 1, from_date: 1 }).lean();

    if (isStandardQuery && holidays) {
      await setCache(cacheKey, holidays, 3600); // 1 hr cache
    }

    return res.status(200).json({
      success: true,
      data: holidays,
      count: holidays.length,
    });
  } catch (error) {
    console.error("getHolidays error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch holidays",
      error: error.message,
    });
  }
};

/**
 * POST /api/holidays
 * Create a new holiday entry (HR / Admin) - supports single date or from_date to to_date range
 */
export const createHoliday = async (req, res) => {
  try {
    const {
      name,
      holiday_date,
      from_date,
      to_date,
      type,
      academic_year,
      school_id = 0,
      dept_id = 0,
    } = req.body;

    const effFromDate = from_date || holiday_date;
    const effToDate = to_date || effFromDate;

    if (!name || !effFromDate || !type) {
      return res.status(400).json({
        success: false,
        message: "name, from_date (or holiday_date), and type (PUBLIC/OPTIONAL/COMPANY) are required.",
      });
    }

    const fromDateObj = new Date(effFromDate);
    const toDateObj = new Date(effToDate);
    fromDateObj.setHours(0, 0, 0, 0);
    toDateObj.setHours(0, 0, 0, 0);

    if (isNaN(fromDateObj.getTime()) || isNaN(toDateObj.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format provided for holiday.",
      });
    }

    if (fromDateObj > toDateObj) {
      return res.status(400).json({
        success: false,
        message: "from_date cannot be after to_date.",
      });
    }

    // Calculate number of calendar days (inclusive)
    const diffTime = Math.abs(toDateObj.getTime() - fromDateObj.getTime());
    const noOfDays = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;

    const counter = await Counter.findOneAndUpdate(
      { name: "holiday_id" },
      { $inc: { seq: 1 } },
      { returnDocument: "after", upsert: true }
    );

    const yr = fromDateObj.getFullYear();
    const defaultAcadYear = academic_year || `${yr}-${yr + 1}`;

    const holiday = await Holiday.create({
      holiday_id: counter.seq,
      name: name.trim(),
      holiday_date: fromDateObj,
      from_date: fromDateObj,
      to_date: toDateObj,
      no_of_days: noOfDays,
      type: String(type).toUpperCase(),
      academic_year: defaultAcadYear,
      school_id: Number(school_id) || 0,
      dept_id: Number(dept_id) || 0,
      created_by_emp_id: req.user?.emp_id ? Number(req.user.emp_id) : 1,
    });

    await deleteCache("holidays:*");

    return res.status(201).json({
      success: true,
      message: "Holiday created successfully",
      data: holiday,
    });
  } catch (error) {
    console.error("createHoliday error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create holiday",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/holidays/:id
 * Update holiday details
 */
export const updateHoliday = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      holiday_date,
      from_date,
      to_date,
      type,
      academic_year,
      school_id,
      dept_id,
    } = req.body;

    const query = isNaN(Number(id)) ? { _id: id } : { holiday_id: Number(id) };
    const existing = await Holiday.findOne(query);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Holiday not found" });
    }

    const updateFields = {};
    if (name) updateFields.name = name.trim();
    if (type) updateFields.type = String(type).toUpperCase();
    if (academic_year) updateFields.academic_year = academic_year;
    if (school_id !== undefined) updateFields.school_id = Number(school_id);
    if (dept_id !== undefined) updateFields.dept_id = Number(dept_id);

    const effFromDate = from_date || holiday_date || (existing.from_date || existing.holiday_date);
    const effToDate = to_date || (from_date ? effFromDate : (existing.to_date || existing.holiday_date));

    if (from_date || to_date || holiday_date) {
      const fromDateObj = new Date(effFromDate);
      const toDateObj = new Date(effToDate);
      fromDateObj.setHours(0, 0, 0, 0);
      toDateObj.setHours(0, 0, 0, 0);

      if (fromDateObj > toDateObj) {
        return res.status(400).json({
          success: false,
          message: "from_date cannot be after to_date.",
        });
      }

      const diffTime = Math.abs(toDateObj.getTime() - fromDateObj.getTime());
      const noOfDays = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;

      updateFields.holiday_date = fromDateObj;
      updateFields.from_date = fromDateObj;
      updateFields.to_date = toDateObj;
      updateFields.no_of_days = noOfDays;
    }

    const updated = await Holiday.findOneAndUpdate(query, { $set: updateFields }, { returnDocument: "after" });
    await deleteCache("holidays:*");

    return res.status(200).json({
      success: true,
      message: "Holiday updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("updateHoliday error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update holiday",
      error: error.message,
    });
  }
};

/**
 * DELETE /api/holidays/:id
 * Delete holiday
 */
export const deleteHoliday = async (req, res) => {
  try {
    const { id } = req.params;
    const query = isNaN(Number(id)) ? { _id: id } : { holiday_id: Number(id) };

    const deleted = await Holiday.findOneAndDelete(query);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Holiday not found" });
    }

    await deleteCache("holidays:*");

    return res.status(200).json({
      success: true,
      message: "Holiday deleted successfully",
    });
  } catch (error) {
    console.error("deleteHoliday error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete holiday",
      error: error.message,
    });
  }
};
