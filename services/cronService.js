const cron = require('node-cron');
const { getTransporter, getFromAddress } = require('../utils/emailService');
const ExamTimetable = require('../models/ExamTimetable');
const Teacher = require('../models/Teacher');
const CronRun = require('../models/CronRun');

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

// Start of "today" in India, as a UTC Date, plus its YYYY-MM-DD label.
function istToday(now = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const label = ist.toISOString().slice(0, 10);
  const start = new Date(`${label}T00:00:00.000+05:30`);
  return { label, start };
}

/**
 * Emails the staff the exams due in the next 7 days. Safe to call more than once a day:
 * only the first call for a given India date sends anything.
 */
async function runExamReminders(now = new Date()) {
  const { label, start } = istToday(now);
  const key = `exam-reminders:${label}`;

  try {
    await CronRun.create({ key });
  } catch (err) {
    if (err && err.code === 11000) {
      const prev = await CronRun.findOne({ key }).lean();
      // A run that crashed part-way may be retried; a finished or in-flight one may not.
      if (!prev || prev.status !== 'failed') return { skipped: true, reason: 'already ran today' };
      await CronRun.updateOne({ key }, { status: 'running', detail: '' });
    } else {
      throw err;
    }
  }

  try {
    const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
    const upcomingExams = await ExamTimetable.find({ examDate: { $gte: start, $lte: end } })
      .populate('batch').sort({ examDate: 1 }).lean();

    if (upcomingExams.length === 0) {
      await CronRun.updateOne({ key }, { status: 'done', detail: 'no exams' });
      return { sent: 0, reason: 'no upcoming exams' };
    }

    let text = "Hello Teachers,\n\nHere are the upcoming exams for the next 7 days:\n\n";
    for (const exam of upcomingExams) {
      const dateStr = exam.examDate.toLocaleDateString('en-IN', {
        weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', timeZone: 'Asia/Kolkata',
      });
      const batchName = exam.batch ? exam.batch.name : 'Unknown Batch';
      text += `- [${dateStr}] ${batchName} - ${exam.subject} (${exam.examType})\n`;
      if (exam.chapters && exam.chapters !== "All") text += `  Chapters: ${exam.chapters}\n`;
    }
    text += "\nBest regards,\nClassConnect Tuition Hub";

    const teachers = await Teacher.find({ email: { $exists: true, $ne: "" }, isActive: { $ne: false } }).select('email').lean();
    const emails = [...new Set(teachers.map(t => t.email))];
    if (process.env.CONTACT_EMAIL_TO && !emails.includes(process.env.CONTACT_EMAIL_TO)) {
      emails.push(process.env.CONTACT_EMAIL_TO);
    }
    if (emails.length === 0) {
      await CronRun.updateOne({ key }, { status: 'done', detail: 'no recipients' });
      return { sent: 0, reason: 'no recipients' };
    }

    // Everyone in BCC so staff addresses are not shown to each other.
    await getTransporter().sendMail({
      from: getFromAddress(),
      to: getFromAddress(),
      bcc: emails,
      subject: "Upcoming Exams for Next Week",
      text,
    });
    await CronRun.updateOne({ key }, { status: 'done', detail: `${upcomingExams.length} exams, ${emails.length} recipients` });
    return { sent: emails.length, exams: upcomingExams.length };
  } catch (err) {
    await CronRun.updateOne({ key }, { status: 'failed', detail: String(err && err.message || err).slice(0, 300) }).catch(() => {});
    throw err;
  }
}

// Only for a long-running server (local dev, a VPS). Vercel functions are not kept alive,
// so there the schedule comes from vercel.json calling /api/cron/exam-reminders.
function initCronJobs() {
  if (process.env.VERCEL) return;
  cron.schedule('0 0 * * *', async () => {
    try {
      console.log('Exam reminders:', await runExamReminders());
    } catch (error) {
      console.error('Error in exam notification cron job:', error);
    }
  }, { timezone: 'Asia/Kolkata' });
}

module.exports = { initCronJobs, runExamReminders, istToday };
