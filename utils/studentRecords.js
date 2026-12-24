const Fee = require("../models/Fee");
const Score = require("../models/Score");
const Attendance = require("../models/Attendance");
const StudentSyllabusProgress = require("../models/StudentSyllabusProgress");
const User = require("../models/User");

/**
 * Fees, marks and attendance are linked to a student by the pair (studentId, batch),
 * not by a database reference. So when a student is renamed, given a new ID, or moved to
 * another batch, their history has to move with them or it silently disappears from every page.
 *
 * `before` is the student as it was; `after` is what it is now ({ studentId, batch, studentName }).
 * Call it after the student document has been saved. History follows the student, including
 * marks for tests that belong to the old batch.
 */
async function migrateStudentRecords(before, after) {
  const oldId = String(before.studentId);
  const oldBatch = String(before.batch);
  const newId = String(after.studentId);
  const newBatch = String(after.batch);
  const idChanged = oldId !== newId;
  const batchChanged = oldBatch !== newBatch;
  const nameChanged = before.studentName !== after.studentName;
  if (!idChanged && !batchChanged && !nameChanged) return;

  const set = { studentName: after.studentName };
  if (idChanged) set.studentId = newId;
  if (batchChanged) set.batch = after.batch;

  await Promise.all([
    Fee.updateMany({ studentId: oldId, batch: before.batch }, { $set: set }),
    Score.updateMany({ studentId: oldId, batch: before.batch }, { $set: set }),
  ]);

  if (batchChanged) {
    await StudentSyllabusProgress.updateMany({ userRef: before._id }, { $set: { batch: after.batch } });
  }

  if (idChanged || batchChanged) {
    const sheets = await Attendance.find({ batch: before.batch, "records.studentId": oldId });
    for (const sheet of sheets) {
      const mine = sheet.records.find(r => r.studentId === oldId);
      if (!mine) continue;
      if (!batchChanged) {
        mine.studentId = newId;
        await sheet.save();
        continue;
      }
      const record = { studentId: newId, userRef: mine.userRef || before._id, status: mine.status };
      sheet.records = sheet.records.filter(r => r.studentId !== oldId);
      await sheet.save();
      const target = await Attendance.findOne({ batch: after.batch, date: sheet.date });
      if (target) {
        if (!target.records.some(r => r.studentId === newId)) {
          target.records.push(record);
          await target.save();
        }
      } else {
        await Attendance.create({ batch: after.batch, date: sheet.date, records: [record] });
      }
    }
  }

  // Leaderboard points are per batch, so both the old and the new batch need recounting.
  await User.recalculatePoints(before.batch);
  if (batchChanged) await User.recalculatePoints(after.batch);
}

module.exports = { migrateStudentRecords };
