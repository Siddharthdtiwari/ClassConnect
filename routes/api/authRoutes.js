const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const validate = require('../../middlewares/validate');
const { loginSchema, studentLoginSchema } = require('../../validations/authSchema');

const User = require('../../models/User');
const Teacher = require('../../models/Teacher');
const Batch = require('../../models/Batch');
const { logAudit } = require('../../utils/auditService');

// app.js hard-fails at boot if SESSION_SECRET is unset, so no fallback is needed here.
const JWT_SECRET = require('../../utils/jwtSecret').signSecret();

const loginLimiter = rateLimit({
  skipSuccessfulRequests: true, // a centre behind one shared connection must not lock itself out by logging in
  store: new (require("../../utils/mongoRateStore"))("api-login"),
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many login attempts, please try again after 15 minutes' }
});

// Helper to generate token
const generateToken = (user, role) => {
  return jwt.sign(
    { id: user._id, role: role, pv: require('../../utils/tokenVersion').pwVersion(user) },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
};

// Student Login API
router.post('/student/login', loginLimiter, validate(studentLoginSchema), async (req, res) => {
  try {
    const { studentId, password } = req.body;

    // Student IDs are stored uppercase — accept any casing at login.
    const normalizedId = String(studentId || '').trim().toUpperCase();
    let targetStudentId = normalizedId;
    let targetAcademicYear = req.currentAcademicYear || '2026-27'; // fallback just in case

    // Cheat code: THEC1012526 -> THEC101 and 2025-26
    const cheatMatch = normalizedId.match(/^([a-zA-Z]+[0-9]+)([0-9]{4})$/);
    if (cheatMatch) {
      targetStudentId = cheatMatch[1];
      const yearPart = cheatMatch[2];
      const startYear = "20" + yearPart.substring(0, 2);
      const endYear = yearPart.substring(2, 4);
      targetAcademicYear = `${startYear}-${endYear}`;
    }

    const activeBatches = await Batch.find({ academicYear: targetAcademicYear }).distinct('_id');

    const student = await User.findOne({
      studentId: targetStudentId,
      batch: { $in: activeBatches }
    }).select('+password').populate('batch');

    if (!student) {
      return res.status(401).json({ error: 'Invalid ID or password' });
    }

    const validPassword = await bcrypt.compare(password, student.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid ID or password' });
    }

    const token = generateToken(student, 'student');

    await logAudit(req, {
      action: 'LOGIN',
      entityType: 'User',
      entityId: student._id,
      details: 'Student logged in successfully (mobile app)',
      academicYear: req.currentAcademicYear || 'N/A',
      performedBy: student.studentName,
      performedById: student.studentId,
      userRole: 'Student'
    });

    res.json({
      token,
      user: {
        id: student._id,
        name: student.studentName,
        studentId: student.studentId,
        role: 'student',
        batch: student.batch
      }
    });

  } catch (err) {
    console.error('Student API login error:', err);
    res.status(500).json({ error: 'Server error. Try again.' });
  }
});

// Teacher Login API
router.post('/teacher/login', loginLimiter, validate(loginSchema), async (req, res) => {
  try {
    const { teacherId, password } = req.body;

    const teacher = await Teacher.findOne({ teacherId }).select('+password');
    if (!teacher) {
      return res.status(401).json({ error: 'Invalid ID or password' });
    }

    const validPassword = await bcrypt.compare(password, teacher.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid ID or password' });
    }

    const token = generateToken(teacher, 'teacher');

    await logAudit(req, {
      action: 'LOGIN',
      entityType: 'Teacher',
      entityId: teacher._id,
      details: 'Teacher logged in successfully (mobile app)',
      academicYear: req.currentAcademicYear || 'N/A',
      performedBy: teacher.teacherName,
      performedById: teacher.teacherId,
      userRole: teacher.role ? (teacher.role.charAt(0).toUpperCase() + teacher.role.slice(1)) : 'Teacher'
    });

    res.json({
      token,
      user: {
        id: teacher._id,
        name: teacher.teacherName,
        teacherId: teacher.teacherId,
        role: 'teacher'
      }
    });

  } catch (err) {
    console.error('Teacher API login error:', err);
    res.status(500).json({ error: 'Server error. Try again.' });
  }
});

module.exports = router;
