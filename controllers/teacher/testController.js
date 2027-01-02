const Batch = require("../../models/Batch");
const Test = require("../../models/Test");
const Score = require("../../models/Score");
const axios = require("axios");
const User = require("../../models/User");
const ExamTimetable = require("../../models/ExamTimetable");
const mongoose = require("mongoose");
const { sortStudentsByBatchAndId, sortBatches } = require("../../utils/sortHelpers");
const { uploadToCloudinary } = require("../../utils/upload");
const { logAudit } = require("../../utils/auditService");
const crypto = require("crypto");
const { sendTestMarks } = require("../../utils/emailService");
const { sanitizeTest } = require("../../utils/sanitizeHtml");
const { renderError } = require("../../utils/renderError");

exports.renderManageTests = async (req, res) => {
  try {
    const batches = await Batch.find({ academicYear: req.viewingYear });
    batches.sort(sortBatches);
    const batchIds = batches.map(b => b._id);
    const tests = await Test.find({ batch: { $in: batchIds } }).populate('batch').sort({ testDate: -1 });

    const byClass = {};
    batches.forEach(b => { byClass[b.name] = []; });
    tests.forEach(test => {
      const bName = test.batch ? test.batch.name : 'Unknown';
      if (!byClass[bName]) byClass[bName] = [];
      byClass[bName].push(test);
    });

    res.render("teacher/manage_tests", { tests, byClass, batches });
  } catch (err) {
    console.error("Manage tests error:", err);
    renderError(req, res, 500, "Error");
  }
};
exports.renderGeneratePaper = async (req, res) => {
  try {
    const editId = req.query.editId;
    let editTest = null;
    if (editId) {
      editTest = await Test.findById(editId).populate('batch');
    }
    const batches = await Batch.find({ academicYear: req.viewingYear });
    batches.sort(sortBatches);
    res.render("teacher/generate_paper", { batches, editTest });
  } catch (err) {
    console.error("Render generate paper page error:", err);
    renderError(req, res, 500, "Error");
  }
};

exports.renderViewPaper = async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return renderError(req, res, 404, "Paper not found");
    const test = await Test.findById(req.params.id);
    if (!test || (!test.htmlContent && !test.questionPaper)) {
      return renderError(req, res, 404, "Paper not found");
    }
    res.render("teacher/view_paper", { test });
  } catch (err) {
    console.error("View paper error:", err);
    renderError(req, res, 500, "Error rendering paper");
  }
};

exports.viewPublicPaper = async (req, res) => {
  try {
    const { id, signature } = req.params;
    
    const secret = process.env.SESSION_SECRET || 'secret';
    const expectedSignature = crypto.createHmac('sha256', secret).update(id).digest('hex');
    if (signature !== expectedSignature) {
      return renderError(req, res, 403, "Invalid or expired test paper link");
    }

    const test = await Test.findById(id);
    if (!test || (!test.htmlContent && !test.questionPaper)) {
      return renderError(req, res, 404, "Paper not found");
    }
    // Render using the existing teacher view since it doesn't actually display sensitive teacher data
    res.render("teacher/view_paper", { test });
  } catch (err) {
    console.error("View public paper error:", err);
    renderError(req, res, 500, "Error rendering paper");
  }
};



// Lock a test's question paper for students until a set time, or unlock it. Marks stay visible either way.
// Body: { unlockAt: ISO time } to lock, { unlockAt: null } to unlock.
exports.processPaperLock = async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ success: false, message: "Test not found" });
    const test = await Test.findById(req.params.id);
    const allowed = new Set((req.viewingBatches || []).map(String));
    if (!test || (allowed.size && !allowed.has(String(test.batch)))) return res.status(404).json({ success: false, message: "Test not found" });
    const raw = req.body ? req.body.unlockAt : null;
    let when = null;
    if (raw) {
      when = new Date(raw);
      if (isNaN(when.getTime())) return res.status(400).json({ success: false, message: "Choose a valid date and time." });
      if (when.getTime() <= Date.now()) return res.status(400).json({ success: false, message: "That time has already passed. Pick a time in the future, or use Unlock." });
    }
    test.paperUnlockAt = when;
    await test.save();
    const { istText } = require('../../utils/paperLock');
    await logAudit(req, { action: "UPDATE", entityType: "Test", entityId: test._id, details: when ? `Locked paper of ${test.testName} until ${istText(when)} IST` : `Unlocked paper of ${test.testName}`, academicYear: req.viewingYear });
    res.json({ success: true, message: when ? `Paper locked until ${istText(when)}` : "Paper unlocked", paperUnlockAt: when });
  } catch (err) {
    console.error("Paper lock error:", err);
    res.status(500).json({ success: false, message: "Could not change the lock." });
  }
};

exports.processDeleteTest = async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return renderError(req, res, 404, "Paper not found");
    const test = await Test.findById(req.params.id);
    const batchId = test ? test.batch : null;
    await Test.findByIdAndDelete(req.params.id);
    await Score.deleteMany({ testId: req.params.id });
    if (batchId) {
      await User.recalculatePoints(batchId);
    }
    await logAudit(req, {
      action: "DELETE",
      entityType: "Test",
      entityId: req.params.id,
      details: `Deleted test`,
      academicYear: req.viewingYear
    });
    res.redirect("/teacher/manage_tests");
  } catch (err) {
    console.error("Delete test error:", err);
    renderError(req, res, 500, "An error occurred while deleting the test");
  }
};

exports.processBulkDeleteTests = async (req, res) => {
  try {
    const ids = [...new Set([].concat(req.body.ids || []).map(String))].filter(id => mongoose.Types.ObjectId.isValid(id));
    if (!ids.length) return res.status(400).json({ success: false, message: "No tests selected." });
    if (ids.length > 200) return res.status(400).json({ success: false, message: "Select at most 200 tests at a time." });

    const allowed = (req.viewingBatches || []).map(String);
    const tests = await Test.find({ _id: { $in: ids }, batch: { $in: allowed } }).select("_id batch").lean();
    if (!tests.length) return res.status(404).json({ success: false, message: "No matching tests found." });

    const testIds = tests.map(t => t._id);
    await Test.deleteMany({ _id: { $in: testIds } });
    await Score.deleteMany({ testId: { $in: testIds } });
    for (const b of new Set(tests.map(t => String(t.batch)))) await User.recalculatePoints(b);

    await logAudit(req, {
      action: "DELETE",
      entityType: "Test",
      details: `Bulk deleted ${tests.length} test(s)`,
      academicYear: req.viewingYear
    });
    res.json({ success: true, deleted: tests.length });
  } catch (err) {
    console.error("Bulk delete tests error:", err);
    res.status(500).json({ success: false, message: "Failed to delete tests." });
  }
};

exports.renderManageScore = async (req, res) => {
  try {
    const batches = await Batch.find({ academicYear: req.viewingYear });
    batches.sort(sortBatches);
    res.render("teacher/manage_score", { batches });
  } catch (err) {
    console.error("Manage score error:", err);
    renderError(req, res, 500, "Error");
  }
};

exports.apiGetTests = async (req, res) => {
  try {
    const allowedBatchIds = (req.viewingBatches || []).map(String);
    if (!allowedBatchIds.includes(req.params.batchId)) {
      return res.status(403).json({ error: "Not authorized for this batch" });
    }
    const tests = await Test.find({ batch: req.params.batchId }).sort({ testDate: -1 });
    res.json(tests);
  } catch (err) {
    console.error("GET /api/tests/:batchId error:", err);
    res.status(500).json({ error: "Failed to fetch tests" });
  }
};

exports.apiGetScores = async (req, res) => {
  try {
    const { batchId, testId } = req.params;
    const allowedBatchIds = (req.viewingBatches || []).map(String);
    if (!allowedBatchIds.includes(batchId)) {
      return res.status(403).json({ error: "Not authorized for this batch" });
    }
    const test = await Test.findById(testId).lean();
    if (!test) return res.status(404).json({ error: "Test not found" });

    const students = await User.find({ batch: batchId }).populate('batch').lean();
    students.sort(sortStudentsByBatchAndId);
    const existingScores = await Score.find({ testId, batch: batchId });

    const scoreMap = {};
    existingScores.forEach(s => {
      scoreMap[s.studentId] = s.score;
    });

    const responseData = students.map(student => ({
      studentId: student.studentId,
      studentName: student.studentName,
      mobileNo: student.mobileNo,
      score: scoreMap[student.studentId] !== undefined ? scoreMap[student.studentId] : null,
      testName: test.testName,
      totalMarks: test.totalMarks
    }));

    res.json(responseData);
  } catch (err) {
    console.error("GET /api/scores error:", err);
    res.status(500).json({ error: "Failed to fetch student scores" });
  }
};

const { calculatePercentage } = require("../../utils/constants");

exports.apiSaveScores = async (req, res) => {
  try {
    const { testId, scores } = req.body;
    if (!testId || !scores || !Array.isArray(scores)) {
      return res.status(400).json({ error: "Invalid data" });
    }

    if (!require('mongoose').Types.ObjectId.isValid(String(testId))) return res.status(400).json({ error: "Invalid data" });
    const test = await Test.findById(testId);
    if (!test) {
      return res.status(404).json({ error: "Test not found" });
    }

    if (!(req.viewingBatches || []).map(String).includes(String(test.batch))) {
      return res.status(403).json({ success: false, message: "Not authorized for this batch" });
    }
    if (scores.length > 1000) {
      return res.status(400).json({ success: false, message: "Too many rows in one save." });
    }
    // A mark must be blank (absent) or between 0 and the test's total; reject the whole save so nothing is half-written.
    const bad = scores.filter(s => s.score !== null && s.score !== undefined && !(typeof s.score === "number" && Number.isFinite(s.score) && s.score >= 0 && s.score <= test.totalMarks));
    if (bad.length) {
      return res.status(400).json({ success: false, message: `Marks must be between 0 and ${test.totalMarks}. Check: ${bad.slice(0, 5).map(b => b.studentId).join(", ")}${bad.length > 5 ? ` and ${bad.length - 5} more` : ""}.` });
    }

    // Look everything up once instead of once per student.
    const rows = scores.filter(r => r && typeof r === "object" && typeof r.studentId === "string");
    const ids = [...new Set(rows.map(r => r.studentId))];
    const students = await User.find({ studentId: { $in: ids }, batch: test.batch });
    const studentMap = new Map(students.map(st => [st.studentId, st]));

    const operations = [];
    for (const s of rows) {
      const student = studentMap.get(s.studentId);
      if (!student) continue;

      const percentage = calculatePercentage(s.score, test.totalMarks);

      operations.push({
        updateOne: {
          filter: { studentId: s.studentId, testId: test._id },
          update: {
            $set: {
              studentName: student.studentName,
              batch: test.batch,
              testName: test.testName,
              score: s.score,
              percentage: percentage
            }
          },
          upsert: true
        }
      });

    }

    if (operations.length > 0) {
      await Score.bulkWrite(operations);
      await logAudit(req, {
        action: "BULK_UPDATE",
        entityType: "Score",
        details: `Saved scores for test: ${test.testName} (${operations.length} students)`,
        academicYear: req.viewingYear
      });

      // Saving never emails anyone; the teacher sends marks with the Notify button.
      await User.recalculatePoints(test.batch);
    }

    res.json({ success: true, message: "Scores saved successfully!" });
  } catch (err) {
    console.error("POST /api/scores/save error:", err);
    res.status(500).json({ error: "Failed to save scores" });
  }
};

exports.apiConsolidatedScores = async (req, res) => {
  try {
    const batches = await Batch.find({ academicYear: req.viewingYear });
    batches.sort(sortBatches);
    const responseData = {};

    const batchIds = batches.map(b => b._id);
    const [allTests, allStudents, allScores] = await Promise.all([
      Test.find({ batch: { $in: batchIds } }).sort({ testDate: 1 }).lean(),
      User.find({ batch: { $in: batchIds } }).populate('batch').lean(),
      Score.find({ batch: { $in: batchIds } }).lean()
    ]);

    for (const batch of batches) {
      const tests = allTests.filter(t => String(t.batch) === String(batch._id));
      const students = allStudents.filter(s => s.batch && String(s.batch._id) === String(batch._id));
      students.sort(sortStudentsByBatchAndId);

      if (tests.length === 0 || students.length === 0) continue;

      const studentScoresData = [];
      const testIds = tests.map(t => String(t._id));
      const scores = allScores.filter(s => String(s.batch) === String(batch._id) && testIds.includes(String(s.testId)));

      const scoreMap = {};
      scores.forEach(s => {
        if (!scoreMap[s.studentId]) scoreMap[s.studentId] = {};
        scoreMap[s.studentId][s.testId.toString()] = {
          percentage: s.percentage,
          score: s.score
        };
      });

      students.forEach(student => {
        const sScores = {};
        tests.forEach(t => {
          const key = t._id.toString();
          if (scoreMap[student.studentId] && scoreMap[student.studentId][key] !== undefined) {
            sScores[key] = scoreMap[student.studentId][key];
          }
        });

        studentScoresData.push({
          studentId: student.studentId,
          studentName: student.studentName,
          scores: sScores
        });
      });

      responseData[batch.name] = {
        tests: tests.map(t => ({ _id: t._id, testName: t.testName, subject: t.subject, topic: t.topic, totalMarks: t.totalMarks })),
        students: studentScoresData
      };
    }

    res.json(responseData);
  } catch (err) {
    console.error("GET consolidated error:", err);
    res.status(500).json({ error: "Failed to fetch consolidated scores" });
  }
};

exports.printConsolidatedScores = async (req, res) => {
  try {
    const batches = await Batch.find({ academicYear: req.viewingYear });
    batches.sort(sortBatches);
    const responseData = {};

    const batchIds = batches.map(b => b._id);
    const [allTests, allStudents, allScores] = await Promise.all([
      Test.find({ batch: { $in: batchIds } }).sort({ testDate: 1 }).lean(),
      User.find({ batch: { $in: batchIds } }).populate('batch').lean(),
      Score.find({ batch: { $in: batchIds } }).lean()
    ]);

    for (const batch of batches) {
      const tests = allTests.filter(t => String(t.batch) === String(batch._id));
      const students = allStudents.filter(s => s.batch && String(s.batch._id) === String(batch._id));
      students.sort(sortStudentsByBatchAndId);

      if (tests.length === 0 || students.length === 0) continue;

      const studentScoresData = [];
      const testIds = tests.map(t => String(t._id));
      const scores = allScores.filter(s => String(s.batch) === String(batch._id) && testIds.includes(String(s.testId)));

      const scoreMap = {};
      scores.forEach(s => {
        if (!scoreMap[s.studentId]) scoreMap[s.studentId] = {};
        scoreMap[s.studentId][s.testId.toString()] = {
          percentage: s.percentage,
          score: s.score
        };
      });

      students.forEach(student => {
        const sScores = {};
        tests.forEach(t => {
          const key = t._id.toString();
          if (scoreMap[student.studentId] && scoreMap[student.studentId][key] !== undefined) {
            sScores[key] = scoreMap[student.studentId][key];
          }
        });

        studentScoresData.push({
          studentId: student.studentId,
          studentName: student.studentName,
          scores: sScores
        });
      });

      responseData[batch.name] = {
        tests: tests.map(t => ({ _id: t._id, testName: t.testName, subject: t.subject, topic: t.topic, totalMarks: t.totalMarks })),
        students: studentScoresData
      };
    }

    res.render("teacher/print_all_scores", { data: responseData, viewingYear: req.viewingYear });
  } catch (err) {
    console.error("Print consolidated error:", err);
    renderError(req, res, 500, "Failed to fetch consolidated scores for printing");
  }
};

exports.renderTimetable = async (req, res) => {
  try {
    const batches = await Batch.find({ academicYear: req.viewingYear });
    batches.sort(sortBatches);
    const batchIds = batches.map(b => b._id);
    
    const selectedBatch = req.query.batchId || "";

    const exams = await ExamTimetable.find({ batch: { $in: batchIds } })
      .populate('batch')
      .sort({ examDate: 1 });

    // Build grouped-by-batch view (existing)
    const groupedEntriesByStandard = {};
    exams.forEach(entry => {
      const bName = entry.batch ? entry.batch.name : 'Unknown';
      if (!groupedEntriesByStandard[bName]) {
        groupedEntriesByStandard[bName] = [];
      }
      
      const existing = groupedEntriesByStandard[bName].find(g => 
        g.subject === entry.subject &&
        g.examType === entry.examType &&
        new Date(g.examDate).getTime() === new Date(entry.examDate).getTime() &&
        g.chapters === entry.chapters
      );
      
      if (existing) {
        existing.ids.push(entry._id.toString());
        if (entry.addedBy === 'student') {
          existing.studentNames.push(entry.addedByName);
        }
      } else {
        groupedEntriesByStandard[bName].push({
          ids: [entry._id.toString()],
          examType: entry.examType,
          subject: entry.subject,
          examDate: entry.examDate,
          chapters: entry.chapters,
          isTeacherAdded: entry.addedBy === 'teacher',
          studentNames: entry.addedBy === 'student' ? [entry.addedByName] : [],
          batchId: entry.batch ? entry.batch._id.toString() : ''
        });
      }
    });

    // Build per-batch → per-student grouped view (new tab)
    // Structure: { batchName: { studentName: [ { subject, examType, examDate, chapters } ] } }
    const groupedByStudent = {};
    exams.forEach(entry => {
      if (entry.addedBy !== 'student') return; // only student-added entries
      const bName = entry.batch ? entry.batch.name : 'Unknown';
      const sName = entry.addedByName || 'Unknown Student';
      if (!groupedByStudent[bName]) groupedByStudent[bName] = {};
      if (!groupedByStudent[bName][sName]) groupedByStudent[bName][sName] = [];
      groupedByStudent[bName][sName].push({
        subject: entry.subject,
        examType: entry.examType,
        examDate: entry.examDate,
        chapters: entry.chapters
      });
    });

    res.render("teacher/timetable", {
      batches,
      selectedBatch,
      groupedEntriesByStandard,
      groupedByStudent,
      success: req.session.success || null,
      error: req.session.error || null
    });
    req.session.success = null;
    req.session.error = null;
  } catch (err) {
    console.error("Timetable GET error:", err);
    renderError(req, res, 500, "Error loading timetable");
  }
};


exports.processTimetableBulk = async (req, res) => {
  try {
    const { standard, examType, subjects, dates, chapters } = req.body;
    const batchId = standard;
    
    if (!batchId || !examType || !subjects || !dates || !chapters) {
      req.session.error = "Missing required fields.";
      return res.redirect("/teacher/timetable");
    }

    const batch = await Batch.findById(batchId);
    if (!batch) {
      req.session.error = "Selected batch not found.";
      return res.redirect("/teacher/timetable");
    }

    const operations = [];
    for (let i = 0; i < subjects.length; i++) {
      if (!subjects[i] || !dates[i]) continue;
      operations.push({
        batch: batch._id,
        examType,
        subject: subjects[i],
        examDate: new Date(dates[i]),
        chapters: chapters[i] || "All",
        addedBy: "teacher",
        addedById: req.session.userId || "teacher",
        addedByName: "Teacher"
      });
    }

    if (operations.length > 0) {
      await ExamTimetable.insertMany(operations);
      await logAudit(req, {
        action: "CREATE",
        entityType: "Test",
        details: `Scheduled ${operations.length} exams for ${batch.name}`,
        academicYear: req.viewingYear
      });
      req.session.success = `Successfully scheduled ${operations.length} exams for ${batch.name}!`;
    } else {
      req.session.error = "No valid exam rows to add.";
    }
    res.redirect("/teacher/timetable");
  } catch (err) {
    console.error("Timetable bulk add error:", err);
    req.session.error = "Failed to schedule exams.";
    res.redirect("/teacher/timetable");
  }
};

exports.processTimetableEdit = async (req, res) => {
  try {
    const examIds = req.params.id.split(",");
    const { examType, subject, examDate, chapters, standard } = req.body;
    
    let targetBatchId = null;
    if (mongoose.Types.ObjectId.isValid(standard)) {
      targetBatchId = standard;
    } else {
      const matchBatch = await Batch.findOne({ name: standard, academicYear: req.viewingYear });
      if (matchBatch) {
        targetBatchId = matchBatch._id;
      } else {
        req.session.error = `Batch "${standard}" not found in current academic year.`;
        return res.redirect("/teacher/timetable");
      }
    }

    await ExamTimetable.updateMany(
      { _id: { $in: examIds } },
      {
        $set: {
          batch: targetBatchId,
          examType,
          subject,
          examDate: new Date(examDate),
          chapters
        }
      }
    );

    await logAudit(req, {
      action: "UPDATE",
      entityType: "Test",
      details: `Updated exam timetable entry for ${subject}`,
      academicYear: req.viewingYear
    });

    req.session.success = "Successfully updated exam entry!";
    res.redirect("/teacher/timetable");
  } catch (err) {
    console.error("Timetable edit error:", err);
    req.session.error = "Failed to update exam entry.";
    res.redirect("/teacher/timetable");
  }
};

exports.processTimetableDelete = async (req, res) => {
  try {
    const examIds = req.params.id.split(",");
    await ExamTimetable.deleteMany({ _id: { $in: examIds } });
    await logAudit(req, {
      action: "DELETE",
      entityType: "Test",
      details: `Deleted ${examIds.length} exam timetable entries`,
      academicYear: req.viewingYear
    });
    req.session.success = "Successfully deleted exam entry!";
    res.redirect("/teacher/timetable");
  } catch (err) {
    console.error("Timetable delete error:", err);
    req.session.error = "Failed to delete exam entry.";
    res.redirect("/teacher/timetable");
  }
};

exports.processAddTest = async (req, res) => {
  try {
    const { testName, batchId, subject, topic, totalMarks, testDate, questionPaperLink, htmlContent } = req.body;

    let questionPaperUrl = "";
    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, "question-papers");
      questionPaperUrl = result.secure_url;
    } else if (questionPaperLink) {
      questionPaperUrl = questionPaperLink;
    } else if (htmlContent) {
      questionPaperUrl = "HTML_CONTENT";
    }

    if (!questionPaperUrl) {
      return res.status(400).json({ success: false, message: "Please upload a question paper file or provide a link." });
    }

    // The main batch plus any "also add to" batches, de-duplicated and limited to batches this user may manage.
    const extra = [].concat(req.body.extraBatchIds || []);
    const allowed = new Set((req.viewingBatches || []).map(String));
    const batchIds = [...new Set([batchId, ...extra].filter(Boolean).map(String))]
      .filter(id => mongoose.Types.ObjectId.isValid(id));
    if (!batchIds.length || batchIds.some(id => !allowed.has(id))) {
      return res.status(403).json({ success: false, message: "You can only add tests to your own batches." });
    }

    const cleanHtml = htmlContent ? sanitizeTest(htmlContent) : "";
    const created = [];
    for (const id of batchIds) {
      const newTest = new Test({
        testName,
        batch: id,
        subject,
        topic: topic || "General",
        totalMarks: totalMarks ? Number(totalMarks) : 100,
        testDate: testDate || new Date(),
        questionPaper: questionPaperUrl,
        htmlContent: cleanHtml
      });
      await newTest.save();
      created.push(newTest);
    }
    await logAudit(req, {
      action: "CREATE",
      entityType: "Test",
      entityId: created[0]._id,
      details: created.length === 1 ? `Created new test: ${testName}` : `Created test "${testName}" in ${created.length} batches`,
      academicYear: req.viewingYear
    });
    res.json({ success: true, message: created.length === 1 ? "Test added successfully!" : `Test added to ${created.length} batches!`, tests: created.map((t) => ({ id: String(t._id), batch: String(t.batch) })) });
  } catch (err) {
    console.error("Add test process error:", err);
    res.status(500).json({ success: false, message: "Failed to add test." });
  }
};


exports.renderBulkTests = async (req, res) => {
  try {
    const batches = await Batch.find({ academicYear: req.viewingYear });
    batches.sort(sortBatches);
    const tests = await Test.find({ batch: { $in: batches.map(b => b._id) } }).sort({ testDate: -1 }).lean();
    const counts = await Score.aggregate([
      { $match: { testId: { $in: tests.map(t => t._id) } } },
      { $group: { _id: "$testId", n: { $sum: 1 } } }
    ]);
    const scored = Object.fromEntries(counts.map(c => [String(c._id), c.n]));
    res.render("teacher/bulk_tests", { batches, tests, scored });
  } catch (err) {
    console.error("Bulk tests page error:", err);
    renderError(req, res, 500, "Error");
  }
};

exports.renderBulkMarks = async (req, res) => {
  try {
    const batches = await Batch.find({ academicYear: req.viewingYear });
    batches.sort(sortBatches);
    res.render("teacher/bulk_marks", { batches });
  } catch (err) {
    console.error("Bulk marks page error:", err);
    renderError(req, res, 500, "Error");
  }
};

// Create many tests in one go. All rows are checked first; if any row is wrong nothing is created.
exports.processBulkCreateTests = async (req, res) => {
  try {
    const rows = req.body && req.body.tests;
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ success: false, message: "Add at least one test." });
    }
    if (rows.length > 100) {
      return res.status(400).json({ success: false, message: "At most 100 tests per save." });
    }
    const allowed = new Set((req.viewingBatches || []).map(String));
    const docs = [];
    const problems = [];
    rows.forEach((r, i) => {
      const n = i + 1;
      const name = String((r && r.testName) || "").trim();
      const subject = String((r && r.subject) || "").trim();
      const marks = Number(r && r.totalMarks);
      const date = new Date(r && r.testDate);
      if (!name) return problems.push(`Row ${n}: test name is missing.`);
      if (!subject) return problems.push(`Row ${n}: subject is missing.`);
      if (!mongoose.Types.ObjectId.isValid(r.batchId) || !allowed.has(String(r.batchId))) return problems.push(`Row ${n}: pick one of your batches.`);
      if (!Number.isFinite(marks) || marks < 1 || marks > 1000) return problems.push(`Row ${n}: total marks must be 1 to 1000.`);
      if (isNaN(date.getTime())) return problems.push(`Row ${n}: date is not valid.`);
      docs.push({
        testName: name,
        batch: r.batchId,
        subject,
        topic: String(r.topic || "").trim() || "General",
        totalMarks: marks,
        testDate: date,
        questionPaper: String(r.questionPaperLink || "").trim(),
        htmlContent: ""
      });
    });
    if (problems.length) {
      return res.status(400).json({ success: false, message: problems.slice(0, 8).join(" ") + (problems.length > 8 ? ` (+${problems.length - 8} more)` : "") });
    }
    const created = [];
    for (const d of docs) {
      const t = new Test(d);
      await t.save();
      created.push(t);
    }
    await logAudit(req, {
      action: "CREATE",
      entityType: "Test",
      entityId: created[0]._id,
      details: `Bulk created ${created.length} test(s)`,
      academicYear: req.viewingYear
    });
    res.json({ success: true, message: `${created.length} test${created.length === 1 ? "" : "s"} created.`, count: created.length });
  } catch (err) {
    console.error("Bulk create tests error:", err);
    res.status(500).json({ success: false, message: "Failed to create tests." });
  }
};


// Edit many existing tests at once. The batch of an existing test never changes here (that would orphan its marks).
exports.processBulkUpdateTests = async (req, res) => {
  try {
    const rows = req.body && req.body.tests;
    if (!Array.isArray(rows) || !rows.length) return res.status(400).json({ success: false, message: "Nothing to update." });
    if (rows.length > 200) return res.status(400).json({ success: false, message: "At most 200 tests per save." });
    const allowed = new Set((req.viewingBatches || []).map(String));
    const ids = rows.map(r => r && r.id).filter(id => mongoose.Types.ObjectId.isValid(id));
    const found = await Test.find({ _id: { $in: ids } });
    const byId = new Map(found.map(t => [String(t._id), t]));
    const problems = [], work = [];
    rows.forEach((r, i) => {
      const n = i + 1;
      const t = r && byId.get(String(r.id));
      if (!t || !allowed.has(String(t.batch))) return problems.push(`Row ${n}: test not found.`);
      const name = String(r.testName || "").trim(), subject = String(r.subject || "").trim();
      const marks = Number(r.totalMarks), date = new Date(r.testDate);
      if (!name || !subject) return problems.push(`Row ${n}: name and subject are required.`);
      if (!Number.isFinite(marks) || marks < 1 || marks > 1000) return problems.push(`Row ${n}: total marks must be 1 to 1000.`);
      if (isNaN(date.getTime())) return problems.push(`Row ${n}: date is not valid.`);
      work.push({ t, name, subject, marks, date, topic: String(r.topic || "").trim() || "General", link: String(r.questionPaperLink || "").trim() });
    });
    for (const w of work) {
      if (w.marks !== w.t.totalMarks) {
        const n = await require("../../utils/testMarks").marksAbove(w.t._id, w.marks);
        if (n) problems.push(`${w.name}: ${require("../../utils/testMarks").tooLowMessage(n, w.marks)}`);
      }
    }
    if (problems.length) return res.status(400).json({ success: false, message: problems.slice(0, 8).join(" ") });
    for (const w of work) {
      w.t.testName = w.name; w.t.subject = w.subject; w.t.topic = w.topic;
      w.t.totalMarks = w.marks; w.t.testDate = w.date;
      if (w.link) w.t.questionPaper = w.link;
      await w.t.save();
    }
    await logAudit(req, { action: "UPDATE", entityType: "Test", entityId: work[0].t._id, details: `Bulk edited ${work.length} test(s)`, academicYear: req.viewingYear });
    res.json({ success: true, message: `${work.length} test${work.length === 1 ? "" : "s"} updated.`, count: work.length });
  } catch (err) {
    console.error("Bulk update tests error:", err);
    res.status(500).json({ success: false, message: "Failed to update tests." });
  }
};

// Whole-batch marks matrix: every student against every test.
exports.apiScoreMatrix = async (req, res) => {
  try {
    const allowed = (req.viewingBatches || []).map(String);
    const { batchId } = req.params;
    const all = batchId === "all";
    if (!all && !allowed.includes(batchId)) return res.status(403).json({ error: "Not authorized for this batch" });
    const ids = all ? allowed : [batchId];
    const [tests, students, scores] = await Promise.all([
      Test.find({ batch: { $in: ids } }).sort({ testDate: 1 }).lean(),
      User.find({ batch: { $in: ids } }).populate("batch").lean(),
      Score.find({ batch: { $in: ids } }).select("studentId testId score").lean()
    ]);
    students.sort(sortStudentsByBatchAndId);
    const marks = {};
    scores.forEach(s => { (marks[s.studentId] = marks[s.studentId] || {})[String(s.testId)] = s.score; });
    res.json({
      tests: tests.map(t => ({ id: String(t._id), batch: String(t.batch), name: t.testName, subject: t.subject, total: t.totalMarks, date: t.testDate })),
      students: students.map(s => ({ id: s.studentId, name: s.studentName, batch: s.batch ? String(s.batch._id) : "", batchName: s.batch ? s.batch.name : "" })),
      marks
    });
  } catch (err) {
    console.error("Score matrix error:", err);
    res.status(500).json({ error: "Failed to load marks" });
  }
};

// A few AI requests a minute per signed-in teacher: the AI bill and the request time are not unlimited.
const aiHits = new Map();
function aiAllowed(key, max = 6, windowMs = 60 * 1000) {
  const now = Date.now();
  const recent = (aiHits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) { aiHits.set(key, recent); return false; }
  recent.push(now); aiHits.set(key, recent);
  if (aiHits.size > 500) for (const [k, v] of aiHits) if (!v.some((t) => now - t < windowMs)) aiHits.delete(k);
  return true;
}

exports.generatePaperAI = async (req, res) => {
  try {
    if (!aiAllowed(String((req.session && req.session.userId) || req.ip))) {
      return res.status(429).json({ success: false, message: "You are asking for papers too quickly. Please wait a minute and try again." });
    }
    const cap = (v, n) => (typeof v === "string" ? v.slice(0, n) : v);
    let { 
      contextText, subject, topic, totalMarks, instructions, currentHtml, refinePrompt,
      batchName, testName, time, testDate, includeLogo, includeSlanting
    } = req.body;
    // Limits so a huge paste cannot run up the AI bill or the request time.
    contextText = cap(contextText, 20000); currentHtml = cap(currentHtml, 60000); refinePrompt = cap(refinePrompt, 2000);
    instructions = cap(instructions, 2000); subject = cap(subject, 100); topic = cap(topic, 200); batchName = cap(batchName, 100); testName = cap(testName, 200);

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ success: false, message: "Gemini API key is not configured on the server." });
    }

    let prompt = "";

    if (refinePrompt && currentHtml) {
      prompt = `
You are an expert school teacher. You are editing an existing question paper.
Below is the current question paper HTML:
"""
${currentHtml}
"""

The user has requested the following modifications to this question paper:
"${refinePrompt}"

Apply the requested changes to the question paper HTML and return ONLY the updated, valid HTML.
Follow these constraints strictly:
1. Return ONLY valid HTML that can be directly inserted inside a div container.
2. DO NOT wrap the output in markdown code blocks like \`\`\`html ... \`\`\`. Start directly with the HTML tag (e.g., <div> or <style>).
3. Do not include <html>, <head>, or <body> tags. Just the content elements.
4. Maintain the existing styling (e.g., the embedded <style> tag) and structure of the document unless specifically asked to change it.
5. If questions or marks are added/removed/edited, ensure the question numbers and sections are clean, and the marks are explicitly updated where appropriate.
6. Ensure that you return the ENTIRE updated HTML document content (not just a snippet or diff) so that it can completely replace the editor canvas.
`;
    } else {
      if (!contextText) {
        return res.status(400).json({ success: false, message: "Please provide textbook context/questions." });
      }

      prompt = `
You are an expert school teacher. Generate a professional, print-ready question paper based on the textbook context and parameters provided below.

PARAMETERS:
- Batch / Class: ${batchName || ""}
- Subject: ${subject || "General Science"}
- Class Test Name/Number: ${testName || ""}
- Time: ${time || ""}
- Total Marks: ${totalMarks || ""}
- Topic/Chapter: ${topic || "General"}
- Custom Instructions: ${instructions || "None"}

TEXTBOOK CONTEXT / SOURCE QUESTIONS:
"""
${contextText}
"""

OUTPUT FORMAT REQUIREMENTS:
1. Return ONLY valid HTML. Start directly with the HTML tag (e.g., <div class="paper-container">).
2. DO NOT wrap the output in markdown code blocks like \`\`\`html ... \`\`\`.
3. Do not include <html>, <head>, <body>, or <style> tags. Just the HTML content elements.
4. Use the following predefined CSS classes for styling (the CSS is already loaded by the application):
   - \`paper-container\`: The main wrapper
   - \`watermark\`: For the slanting text background
   - \`watermark-logo\`: For the logo background
   - \`paper-top-branding\`: For the header image wrapper
   - \`branding-image\`: For the header image itself
   - \`paper-body\`: For the main content area below the banner
   - \`paper-meta-row\`: For the row containing class, subject, etc.
   - \`section-title\`: For section headers
   - \`question-list\`: For the list of questions
   - \`question-item\`: For each question
   - \`question-text\`: For the question title/text
   - \`question-marks\`: For the marks

5. Use the exact structure below:
\`\`\`html
<div class="paper-container">
  ${includeSlanting ? '<div class="watermark"></div>' : ''}
  ${includeLogo ? '<div class="watermark-logo"></div>' : ''}
  <div class="paper-top-branding">
    <img src="${process.env.CLOUDINARY_HEADER_URL || 'https://res.cloudinary.com/dcb40l6ou/image/upload/v1731653835/yep84k7z6k0yozh4sptd.png'}" class="branding-image" alt="Header Banner" />
  </div>
  <div class="paper-body">
    <div class="paper-meta-row" style="flex-direction: column; text-align: center; border-bottom: none; margin-bottom: 5px;">
        <h2 style="font-size: 16px; margin: 0 0 5px 0; text-transform: uppercase;">${testName || 'Class Test'}</h2>
        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #000; padding-bottom: 8px;">
          <span>Class: <strong>${batchName || '____'}</strong></span>
          <span>Subject: <strong>${subject || '____'}</strong></span>
          <span>Marks: <strong>${totalMarks || '____'}</strong></span>
          ${time ? `<span>Time: <strong>${time}</strong></span>` : ''}
          <span>Date: <strong>${testDate || new Date().toLocaleDateString('en-IN')}</strong></span>
        </div>
    </div>
    <!-- Sections and questions using .section-title, .question-list, .question-item, .question-text, .question-marks -->
  </div>
</div>
\`\`\`
6. Clearly denote marks for each question at the end of the question (e.g., [2]).
7. Make sure the total marks of all questions sum up to exactly the specified total marks.
8. DO NOT use LaTeX formatting (like \\frac, $$, \\alpha). Strictly use standard HTML tags (like <sup>, <sub>, &frac12;, &pi;) for all mathematical symbols and equations.
`;
    }

    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || "gemini-3.5-flash"}:generateContent`,
      {
        contents: [
          {
            parts: [
              {
                text: prompt
              }
            ]
          }
        ]
      },
      {
        timeout: 45000,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        }
      }
    );

    let htmlContent = "";
    if (
      response.data &&
      response.data.candidates &&
      response.data.candidates[0] &&
      response.data.candidates[0].content &&
      response.data.candidates[0].content.parts &&
      response.data.candidates[0].content.parts[0]
    ) {
      htmlContent = response.data.candidates[0].content.parts[0].text;
    } else {
      throw new Error("Invalid response structure from Gemini API");
    }

    // Clean up markdown block wrapping if Gemini decides to ignore instructions and returns it
    htmlContent = htmlContent.trim();
    if (htmlContent.startsWith("```html")) {
      htmlContent = htmlContent.substring(7);
    } else if (htmlContent.startsWith("```")) {
      htmlContent = htmlContent.substring(3);
    }
    if (htmlContent.endsWith("```")) {
      htmlContent = htmlContent.substring(0, htmlContent.length - 3);
    }
    htmlContent = sanitizeTest(htmlContent.trim());

    res.json({ success: true, html: htmlContent });
  } catch (err) {
    const errorDetails = err.response ? JSON.stringify(err.response.data) : err.message;
    console.error("Gemini AI API Call Error:", errorDetails);
    // The upstream error text stays in the server log; users get a plain message.
    res.status(500).json({ success: false, message: "The AI could not generate the paper right now. Please try again in a moment." });
  }
};

exports.processEditTest = async (req, res) => {
  try {
    const { testName, batchId, subject, topic, totalMarks, testDate, questionPaperLink, htmlContent } = req.body;
    const testId = req.params.id;

    const test = await Test.findById(testId);
    if (!test) {
      return res.status(404).json({ success: false, message: "Test not found." });
    }

    let questionPaperUrl = test.questionPaper;
    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, "question-papers");
      questionPaperUrl = result.secure_url;
    } else if (questionPaperLink && questionPaperLink.trim() !== "") {
      questionPaperUrl = questionPaperLink;
    }

    if (!questionPaperUrl) {
      return res.status(400).json({ success: false, message: "Please upload a question paper file or provide a link." });
    }

    const renamedFrom = test.testName;
    // Marks already entered belong to the test's batch: moving the test would orphan them.
    if (batchId && String(batchId) !== String(test.batch) && await Score.exists({ testId: test._id })) {
      return res.status(400).json({ success: false, message: "Marks are already entered for this test, so it cannot be moved to another class. Create a new test for that class instead." });
    }
    test.testName = testName;
    test.batch = batchId || test.batch;
    test.subject = subject;
    test.topic = topic;
    if (Number(totalMarks) !== test.totalMarks) {
      const n = await require("../../utils/testMarks").marksAbove(test._id, Number(totalMarks));
      if (n) return res.status(400).json({ success: false, message: require("../../utils/testMarks").tooLowMessage(n, Number(totalMarks)) });
    }
    test.totalMarks = Number(totalMarks);
    test.testDate = testDate ? new Date(testDate) : test.testDate;
    test.questionPaper = questionPaperUrl;
    if (htmlContent !== undefined) {
      test.htmlContent = htmlContent ? sanitizeTest(htmlContent) : htmlContent;
    }

    await test.save(); // Triggers save hooks for score percentage recalculation
    // Marks keep a copy of the test name; keep it in step when the test is renamed.
    if (renamedFrom !== test.testName) await Score.updateMany({ testId: test._id }, { $set: { testName: test.testName } });

    await logAudit(req, {
      action: "UPDATE",
      entityType: "Test",
      entityId: test._id,
      details: `Updated test: ${testName}`,
      academicYear: req.viewingYear
    });

    res.json({ success: true, message: "Test updated successfully!" });
  } catch (err) {
    console.error("Edit test process error:", err);
    res.status(500).json({ success: false, message: "Failed to update test. Server error." });
  }
};





// Emails the marks to students whose mark is new or has changed since they were last emailed.
// Mail goes out about one message a second, so each press works for a few seconds and then
// reports how many are left; press again to continue.
exports.notifyScores = async (req, res) => {
  try {
    const { testId } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(testId)) return res.status(400).json({ success: false, message: "Invalid test." });
    const test = await Test.findById(testId);
    if (!test) return res.status(404).json({ success: false, message: "Test not found." });
    if (!(req.viewingBatches || []).map(String).includes(String(test.batch))) {
      return res.status(403).json({ success: false, message: "Not authorized for this batch" });
    }

    const scores = await Score.find({ testId: test._id }).lean();
    const pending = scores.filter(sc => sc.score !== null && sc.score !== undefined && sc.notifiedScore !== sc.score);
    const students = await User.find({ studentId: { $in: pending.map(p => p.studentId) }, batch: test.batch, isActive: { $ne: false } }).lean();
    const byId = new Map(students.map(st => [st.studentId, st]));

    const deadline = Date.now() + 8000;
    let sent = 0, noEmail = 0, failed = 0, left = 0;
    for (const sc of pending) {
      const st = byId.get(sc.studentId);
      if (!st || !st.email) { noEmail++; continue; }
      if (Date.now() > deadline) { left++; continue; }
      try {
        const ok = await sendTestMarks(st.email, st.studentName, test.testName, test.subject, sc.score, test.totalMarks, sc.percentage,
          { studentRef: st._id, academicYear: req.viewingYear });
        // Only a message the mail server accepted counts as notified; failures stay pending for next time.
        if (ok === true) {
          await Score.updateOne({ _id: sc._id }, { $set: { notifiedScore: sc.score } });
          sent++;
        } else {
          failed++;
        }
      } catch (e) {
        console.error("Failed to send test marks email:", e);
        failed++;
      }
    }
    await logAudit(req, {
      action: "NOTIFY", entityType: "Score", entityId: test._id,
      details: `Emailed marks for ${test.testName}: ${sent} sent, ${left} left, ${failed} failed, ${noEmail} without email`,
      academicYear: req.viewingYear
    });
    const parts = [`${sent} email${sent === 1 ? "" : "s"} sent`];
    if (left) parts.push(`${left} still to send: press the button again`);
    if (failed) parts.push(`${failed} failed`);
    if (noEmail) parts.push(`${noEmail} have no email on file`);
    if (!pending.length) parts[0] = "Nothing new to send: every student already has their latest mark";
    res.json({ success: true, message: parts.join(", ") + ".", sent, left, failed, noEmail });
  } catch (err) {
    console.error("Notify scores error:", err);
    res.status(500).json({ success: false, message: "Could not send marks emails." });
  }
};
