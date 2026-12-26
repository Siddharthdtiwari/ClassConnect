const AuditLog = require("../models/AuditLog");

/**
 * Logs an action to the AuditTrail
 * @param {Object} req The Express request object containing session data
 * @param {Object} options
 * @param {String} options.action CREATE, UPDATE, DELETE, REPOST, BULK_UPDATE
 * @param {String} options.entityType User, Fee, Batch, Test, Attendance, StudyMaterial, Score
 * @param {String|mongoose.Types.ObjectId} [options.entityId] Optional entity ID
 * @param {String} options.details Description of the action
 * @param {String} options.academicYear The active academic year
 * @param {String} [options.performedBy] Explicit override — for JWT-authenticated
 *   API routes, which have no req.session to read the actor from
 * @param {String} [options.performedById] Explicit override, paired with performedBy
 * @param {String} [options.userRole] Explicit override, paired with performedBy
 */
const logAudit = async (req, {
  action, entityType, entityId, details, academicYear,
  performedBy: performedByOverride, performedById: performedByIdOverride, userRole: userRoleOverride
}) => {
  try {
    if (!academicYear) {
      console.warn("Audit Log missing academicYear. Skipping.");
      return;
    }

    let performedBy = "System";
    let performedById = "Unknown";
    let userRole = "System";

    if (req && req.session) {
      if (['teacher', 'admin', 'owner'].includes(req.session.role)) {
        userRole = req.session.role.charAt(0).toUpperCase() + req.session.role.slice(1);
        performedBy = req.session.userName || "Teacher/Admin";
        performedById = req.session.userIdString || "Unknown";
      } else if (req.session.role === "student") {
        userRole = "Student";
        performedBy = req.session.userName || "Student";
        performedById = req.session.userIdString || "Unknown";
      }
    }

    // Mobile API requests have no session; the signed-in staff member is on req.teacher.
    if (performedBy === "System" && req && req.teacher && req.teacher.teacherName) {
      performedBy = req.teacher.teacherName;
      performedById = req.teacher.teacherId || performedById;
      userRole = req.teacher.role ? req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1) : "Teacher";
    }

    if (performedByOverride) performedBy = performedByOverride;
    if (performedByIdOverride) performedById = performedByIdOverride;
    if (userRoleOverride) userRole = userRoleOverride;

    await AuditLog.create({
      action,
      entityType,
      entityId,
      details,
      academicYear,
      performedBy,
      performedById,
      userRole
    });
  } catch (error) {
    console.error("Failed to save audit log:", error);
  }
};

module.exports = { logAudit };
