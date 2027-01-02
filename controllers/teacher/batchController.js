const Batch = require("../../models/Batch");
const User = require("../../models/User");
const { sortBatches } = require("../../utils/sortHelpers");
const { logAudit } = require("../../utils/auditService");
const { renderError } = require("../../utils/renderError");

exports.renderManageBatches = async (req, res) => {
  try {
    const batches = await Batch.find({ academicYear: req.viewingYear }).lean();
    batches.sort(sortBatches);
    
    // Calculate dynamic student count for each batch
    const batchesWithCounts = await Promise.all(
      batches.map(async (batch) => {
        const studentCount = await User.countDocuments({ batch: batch._id });
        return { ...batch, studentCount };
      })
    );

    res.render("teacher/manage_batches", { batches: batchesWithCounts });
  } catch (err) {
    console.error("Manage batches error:", err);
    renderError(req, res, 500, "Error loading batches");
  }
};

const WA_OK = (v) => !v || /^https:\/\/(chat\.whatsapp\.com|wa\.me)\//i.test(v);
exports.processAddBatch = async (req, res) => {
  try {
    const { name, description } = req.body;
    const whatsappLink = String((req.body && req.body.whatsappLink) || "").trim();
    const academicYear = req.viewingYear;
    if (!WA_OK(whatsappLink)) { req.session.error = "WhatsApp link must start with https://chat.whatsapp.com/"; return res.redirect("/teacher/manage_batches"); }

    if (!name || name.trim() === "") {
      return res.redirect("/teacher/manage_batches");
    }

    const existing = await Batch.findOne({ name: name.trim(), academicYear });
    if (existing) {
      return res.redirect("/teacher/manage_batches");
    }

    const newBatch = new Batch({
      name: name.trim(),
      academicYear,
      description: description ? description.trim() : "",
      whatsappLink,
      isActive: true,
    });

    await newBatch.save();
    await logAudit(req, {
      action: "CREATE",
      entityType: "Batch",
      entityId: newBatch._id,
      details: `Created new batch: ${newBatch.name}`,
      academicYear
    });
    res.redirect("/teacher/manage_batches");
  } catch (err) {
    console.error("Add batch error:", err);
    res.redirect("/teacher/manage_batches");
  }
};

exports.processEditBatch = async (req, res) => {
  try {
    const { name, description, isActive } = req.body;
    const whatsappLink = req.body && req.body.whatsappLink === undefined ? undefined : String((req.body && req.body.whatsappLink) || "").trim();
    if (!WA_OK(whatsappLink)) { req.session.error = "WhatsApp link must start with https://chat.whatsapp.com/"; return res.redirect("/teacher/manage_batches"); }
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return res.redirect("/teacher/manage_batches");
    const batch = await Batch.findById(req.params.id);
    if (!batch) {
      return res.redirect("/teacher/manage_batches");
    }

    if (!name || name.trim() === "") {
      return res.redirect("/teacher/manage_batches");
    }

    // Check duplicate (if name changed)
    if (name.trim() !== batch.name) {
      const existing = await Batch.findOne({ name: name.trim(), academicYear: batch.academicYear });
      if (existing) {
        return res.redirect("/teacher/manage_batches");
      }
    }

    batch.name = name.trim();
    batch.description = description ? description.trim() : "";
    if (isActive !== undefined) batch.isActive = isActive === "true" || isActive === true; // left out of the request = keep as is
    if (whatsappLink !== undefined) batch.whatsappLink = whatsappLink;

    await batch.save();
    await logAudit(req, {
      action: "UPDATE",
      entityType: "Batch",
      entityId: batch._id,
      details: `Updated batch: ${batch.name}`,
      academicYear: batch.academicYear
    });
    res.redirect("/teacher/manage_batches");
  } catch (err) {
    console.error("Edit batch POST error:", err);
    res.redirect("/teacher/manage_batches");
  }
};
