const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("../../models/User");
const { logAudit } = require("../../utils/auditService");
const { renderError } = require("../../utils/renderError");

exports.renderLogin = (req, res) => res.render("student/login", { hideNavbar: true });

exports.processLogin = async (req, res) => {
  try {
    const { studentId, password } = req.body;
    // Student IDs are stored uppercase — accept any casing at login.
    const normalizedId = String(studentId || '').trim().toUpperCase();
    let targetStudentId = normalizedId;
    let targetAcademicYear = req.currentAcademicYear;

    // Cheat code: THEC1012526 -> THEC101 and 2025-26
    // An ID that exists as typed always wins (IDs with five or more digits would otherwise be cut in two).
    const asTyped = await User.exists({ studentId: normalizedId, batch: { $in: await mongoose.model("Batch").find({ academicYear: req.currentAcademicYear }).distinct("_id") } });
    const cheatMatch = asTyped ? null : normalizedId.match(/^([a-zA-Z]+[0-9]+)([0-9]{4})$/);
    if (cheatMatch) {
      targetStudentId = cheatMatch[1];
      const yearPart = cheatMatch[2];
      const startYear = "20" + yearPart.substring(0, 2);
      const endYear = yearPart.substring(2, 4);
      targetAcademicYear = `${startYear}-${endYear}`;
    }
    
    // Optimize: fetch batch IDs first
    const activeBatches = await mongoose.model('Batch').find({ academicYear: targetAcademicYear }).distinct('_id');
    
    const student = await User.findOne({ 
      studentId: targetStudentId, 
      batch: { $in: activeBatches } 
    }).select('+password');
    
    if (!student)
      return res.render("student/login", { error: "Invalid ID or password", hideNavbar: true });

    const validPassword = await bcrypt.compare(password, student.password);
    if (validPassword) {
      // A fresh session id once the password is right, so an id set before login cannot be reused.
      await new Promise((resolve, reject) => req.session.regenerate((e) => (e ? reject(e) : resolve())));
      req.session.userId = student._id;
      req.session.pv = require("../../utils/tokenVersion").pwVersion(student); // a password change ends this session
      req.session.userName = student.studentName;
      req.session.userIdString = student.studentId;
      req.session.role = "student";
      
      if (!req.body.rememberMe) {
        req.session.cookie.expires = false; // Becomes a session cookie
      }

      await logAudit(req, {
        action: "LOGIN",
        entityType: "User",
        entityId: student._id,
        details: "Student logged in successfully",
        academicYear: req.currentAcademicYear || "N/A"
      });
      
      res.redirect("/student/dashboard");
    } else {
      res.render("student/login", { error: "Invalid ID or password", hideNavbar: true });
    }
  } catch (err) {
    console.error("Login error:", err);
    res.render("student/login", { error: "Server error. Try again.", hideNavbar: true });
  }
};

exports.processLogout = async (req, res) => {
  if (req.session.userId) {
    await logAudit(req, {
      action: "LOGOUT",
      entityType: "User",
      details: "Student logged out",
      academicYear: req.currentAcademicYear || "N/A"
    });
  }
  
  req.session.destroy((err) => {
    if (err) {
      console.error("Logout error:", err);
      return renderError(req, res, 500, "Logout failed");
    }
    res.redirect("/");
  });
};
