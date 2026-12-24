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
    const name = cleanText(100)(String(req.body.studentName || ""));
    const mobile = cleanMobile(String(req.body.mobileNo || ""));
    const email = cleanText(120)(String(req.body.email || "")).toLowerCase();
    if (name.length < 2) return renderError(req, res, 400, "Please enter your full name.");
    if (mobile.replace(/\D/g, "").length < 10) return renderError(req, res, 400, "Please enter a valid 10-digit mobile number.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return renderError(req, res, 400, "Please enter a valid email address.");

    const updates = { studentName: name, mobileNo: mobile, email };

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
      details: "Student updated their profile",
      academicYear: req.currentAcademicYear || "N/A"
    });
    
    res.redirect("/student/dashboard");
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error updating profile");
  }
};
