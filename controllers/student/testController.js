const mongoose = require("mongoose");
const Test = require("../../models/Test");
const Score = require("../../models/Score");
const crypto = require("crypto");
const { renderError } = require("../../utils/renderError");
exports.renderTestScore = async (req, res) => {
  try {
    const studentId = req.user.studentId;

    if (!req.user.batch) return res.render("student/test_score", { scoresBySubject: {}, studentBatchName: 'Unknown' });
    const scores = await Score.find({ studentId, batch: req.user.batch._id }).populate("testId").lean();

    const scoresBySubject = {};
    scores.forEach((score) => {
      const subject = score.testId?.subject || "Unknown";
      if (!scoresBySubject[subject]) scoresBySubject[subject] = [];
      const testIdStr = score.testId?._id ? score.testId._id.toString() : "";
      const signId = testIdStr ? require('../../utils/hashUtils').signId(testIdStr) : "";
      scoresBySubject[subject].push({
        testId: testIdStr,
        signature: signId,
        testName: score.testName,
        topic: score.testId?.topic || "No topic",
        score: score.score,
        percentage: score.percentage,
        subject: score.testId?.subject,
        total: score.testId?.totalMarks || 100,
        questionPaper: require('../../utils/paperLock').isLocked(score.testId) ? "" : (score.testId?.questionPaper || ""),
        locked: require('../../utils/paperLock').isLocked(score.testId),
        unlocksAt: score.testId?.paperUnlockAt || null,
      });
    });
    const studentBatchName = req.user.batch ? req.user.batch.name : 'Unknown';
    res.render("student/test_score", { scoresBySubject, studentBatchName });
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error fetching scores");
  }
};

exports.renderTakeTest = async (req, res) => {
  try {
    const studentBatchId = req.user.batch ? req.user.batch._id : null;
    const studentBatchName = req.user.batch ? req.user.batch.name : 'Unknown';
    const subject = req.query.subject || "overall";
    
    // Papers for tests that have not happened yet stay hidden until the day of the test.
    // (Test dates are stored as midnight UTC of the chosen day, so "today" is the Indian calendar day.)
    const endOfToday = new Date(new Date(Date.now() + 19800000).toISOString().slice(0, 10) + "T23:59:59.999Z");
    let query = { batch: studentBatchId, $or: [{ testDate: { $lte: endOfToday } }, { testDate: null }, { testDate: { $exists: false } }] };
    if (subject !== "overall") {
      query.subject = subject;
    }
    const tests = (await Test.find(query).lean()).map(require('../../utils/paperLock').maskIfLocked);
    res.render("student/take_test", { tests, studentStandard: studentBatchName, subject });
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error loading tests");
  }
};

exports.renderViewPaper = async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return renderError(req, res, 404, "Paper not found");
    const test = await Test.findById(req.params.id);
    if (!test || (!test.htmlContent && !test.questionPaper)) {
      return renderError(req, res, 404, "Paper not found");
    }
    if (require('../../utils/paperLock').isLocked(test)) {
      return renderError(req, res, 403, `This question paper opens on ${require('../../utils/paperLock').istText(test.paperUnlockAt)} (IST).`);
    }
    // Reuse teacher's view_paper since it has no teacher-specific layout
    res.render("teacher/view_paper", { test });
  } catch (err) {
    console.error("View paper error:", err);
    renderError(req, res, 500, "Error rendering paper");
  }
};
