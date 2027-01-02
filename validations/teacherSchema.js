const { z } = require('zod');

const createBatchSchema = z.object({
  name: z.string().min(1, "Batch name is required"),
  whatsappLink: z.string().url("Must be a valid URL").optional().or(z.literal('')),
}).passthrough();

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid batch");
const feeAmount = z.union([z.string(), z.number()]).optional().refine(
  (v) => v === undefined || v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 1000000),
  "Monthly fee must be a number between 0 and 1,000,000"
);
const createStudentSchema = z.object({
  studentName: z.string().trim().min(2, "Student name is required").max(100),
  studentId: z.string().trim().min(1, "Student ID is required").max(40),
  batchId: objectId,
  mobileNo: z.string().trim().regex(/^[0-9 +()-]{10,15}$/, "Enter a valid mobile number").optional().or(z.literal('')),
  email: z.string().trim().email().max(120).optional().or(z.literal('')),
  password: z.string().min(6, "Password must be at least 6 characters").max(72).optional(),
  monthlyFee: feeAmount,
}).passthrough();

const createTeacherSchema = z.object({
  teacherName: z.string().min(1, "Teacher name is required"),
  teacherId: z.string().min(1, "Teacher ID is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
}).passthrough();

const createFeeSchema = z.object({
  studentId: z.string().min(1, "Student ID is required"),
  amount: z.union([z.string(), z.number()]),
  month: z.string().min(1, "Month is required"),
  method: z.string().min(1, "Payment method is required"),
}).passthrough();

// The website sends `batch`, the phone app sends `batchId` (or neither, when it saves every batch at once); the route reads batchId.
const saveAttendanceSchema = z.object({
  batch: z.string().optional(),
  batchId: z.string().optional(),
  date: z.string().min(1, "Date is required"),
}).passthrough();

const createTestSchema = z.object({
  batch: z.string().min(1, "Batch is required"),
  testName: z.string().min(1, "Test name is required"),
  testDate: z.string().min(1, "Test date is required"),
  totalMarks: z.union([z.string(), z.number()]),
}).passthrough();

module.exports = {
  createBatchSchema,
  createStudentSchema,
  createTeacherSchema,
  createFeeSchema,
  saveAttendanceSchema,
  createTestSchema
};
