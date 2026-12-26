const User = require("../../models/User");
const { uploadToCloudinary } = require("../../utils/upload");
const { logAudit } = require("../../utils/auditService");
const { renderError } = require("../../utils/renderError");

exports.renderEditProfile = async (req, res) => {
  try {
    const student = await User.findById(req.session.userId).populate('batch').lean();
    if (!student) return res.redirect("/student/login");

    res.render("student/edit_profile", { student });
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error loading edit profile page");
  }
};

exports.processEditProfile = async (req, res) => {
  try {
    const { cleanText, cleanMobile } = require("../../utils/inputClean");
    const mobile = cleanMobile(String(req.body.mobileNo || ""));
    const email = cleanText(120)(String(req.body.email || "")).toLowerCase();
    if (mobile.replace(/\D/g, "").length < 10) return renderError(req, res, 400, "Please enter a valid 10-digit mobile number.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return renderError(req, res, 400, "Please enter a valid email address.");

    // The name is set by the centre (it appears on receipts and reports), so students cannot change it.
    const updates = { mobileNo: mobile, email };

    // Optional password change: needs the current password, and a new one of 6+ characters.
    const { currentPassword, newPassword, confirmPassword } = req.body;
    let passwordChanged = false;
    if (newPassword || currentPassword || confirmPassword) {
      if (!currentPassword || !newPassword) return renderError(req, res, 400, "To change your password, enter your current password and a new one.");
      if (String(newPassword).length < 6 || String(newPassword).length > 72) return renderError(req, res, 400, "The new password must be 6 to 72 characters.");
      if (newPassword !== confirmPassword) return renderError(req, res, 400, "The new password and its repeat do not match.");
      const bcrypt = require("bcrypt");
      const me = await User.findById(req.session.userId).select("+password");
      if (!me || !(await bcrypt.compare(String(currentPassword), me.password))) {
        return renderError(req, res, 400, "Your current password is not correct.");
      }
      updates.password = await bcrypt.hash(String(newPassword), 12);
      passwordChanged = true;
    }

    if (req.file) {
      const result = await uploadToCloudinary(
        req.file.buffer,
        "student-profiles"
      );
      updates.profilePhoto = result.secure_url;
    }

    await User.findByIdAndUpdate(req.session.userId, updates, { new: true, runValidators: true });
    
    await logAudit(req, {
      action: "UPDATE",
      entityType: "User",
      entityId: req.session.userId,
      details: passwordChanged ? "Student updated their profile and changed their password" : "Student updated their profile",
      academicYear: req.currentAcademicYear || "N/A"
    });
    
    res.redirect("/student/dashboard");
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error updating profile");
  }
};
