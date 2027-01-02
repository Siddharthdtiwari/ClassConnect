const StudyMaterial = require("../../models/StudyMaterial");
const Batch = require("../../models/Batch");
const { uploadToCloudinary } = require("../../utils/upload");
const { sortBatches } = require("../../utils/sortHelpers");
const mongoose = require("mongoose");
const { logAudit } = require("../../utils/auditService");
const { renderError } = require("../../utils/renderError");

exports.renderStudyMaterial = async (req, res) => {
  try {
    const batches = await Batch.find({ academicYear: req.viewingYear });
    batches.sort(sortBatches);
    const batchIds = batches.map(b => b._id);
    const materials = await StudyMaterial.find({ batch: { $in: batchIds } }).populate('batch').lean();
    
    materials.forEach(m => {
      m.standard = m.batch ? m.batch.name : 'Unknown';
    });

    res.render("teacher/study_material", { batches, materials });
  } catch (err) {
    console.error("Study material GET error:", err);
    renderError(req, res, 500, "Error loading study materials");
  }
};

exports.processStudyMaterialUpload = async (req, res) => {
  try {
    const { batchId, subject, materialType, description, link } = req.body;
    if (!batchId || !subject || !materialType) {
      return res.status(400).json({ success: false, message: "Missing required fields." });
    }
    if (!mongoose.Types.ObjectId.isValid(batchId)) return res.status(400).json({ success: false, message: "Choose a valid batch." });

    let filePath = "";
    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, "study-materials");
      filePath = result.secure_url;
    } else if (link && link.trim() !== "") {
      filePath = link.trim();
    }

    // The model blanks anything that is not an http(s) link, which used to save an empty material and say "added".
    if (!req.file && !require("../../utils/inputClean").cleanUrl(filePath)) {
      return res.status(400).json({ success: false, message: "Please enter a valid link starting with http:// or https://, or upload a file." });
    }
    const material = new StudyMaterial({
      batch: batchId,
      subject,
      materialType,
      description,
      filePath
    });

    await material.save();
    await logAudit(req, {
      action: "CREATE",
      entityType: "StudyMaterial",
      entityId: material._id,
      details: `Uploaded new study material for ${subject}`,
      academicYear: req.viewingYear
    });
    res.json({ success: true, message: "Study material published successfully!" });
  } catch (err) {
    console.error("Study material add error:", err);
    res.status(500).json({ success: false, message: "Failed to publish study material." });
  }
};

exports.processStudyMaterialUpdate = async (req, res) => {
  try {
    const { batchId, subject, materialType, description, link } = req.body;
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ success: false, message: "Resource not found." });
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ success: false, message: "Resource not found." });
    }

    if (batchId && !mongoose.Types.ObjectId.isValid(batchId)) return res.status(400).json({ success: false, message: "Choose a valid batch." });
    if (!req.file && link && link.trim() !== "" && !require("../../utils/inputClean").cleanUrl(link.trim())) {
      return res.status(400).json({ success: false, message: "Please enter a valid link starting with http:// or https://." });
    }
    if (batchId) material.batch = batchId;
    if (subject) material.subject = subject;
    if (materialType) material.materialType = materialType;
    if (description !== undefined) material.description = description;

    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, "study-materials");
      material.filePath = result.secure_url;
    } else if (link && link.trim() !== "") {
      material.filePath = link.trim();
    }

    await material.save();
    await logAudit(req, {
      action: "UPDATE",
      entityType: "StudyMaterial",
      entityId: material._id,
      details: `Updated study material for ${material.subject}`,
      academicYear: req.viewingYear
    });
    res.json({ success: true, message: "Study material updated successfully!" });
  } catch (err) {
    console.error("Study material update API error:", err);
    res.status(500).json({ success: false, message: "Failed to update study material." });
  }
};

exports.processStudyMaterialDelete = async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ success: false, message: "Resource not found." });
    await StudyMaterial.findByIdAndDelete(req.params.id);
    await logAudit(req, {
      action: "DELETE",
      entityType: "StudyMaterial",
      details: `Deleted study material`,
      academicYear: req.viewingYear
    });
    res.json({ success: true, message: "Study material deleted successfully!" });
  } catch (err) {
    console.error("Study material delete API error:", err);
    res.status(500).json({ success: false, message: "Failed to delete study material." });
  }
};

exports.repostSingleMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    const currentYear = req.currentAcademicYear;

    const sourceMaterial = await StudyMaterial.findById(id).populate('batch');
    if (!sourceMaterial) {
      return res.status(404).json({ success: false, message: "Resource not found." });
    }

    if (!sourceMaterial.batch) {
      return res.status(400).json({ success: false, message: "Source batch not found." });
    }

    const batchName = sourceMaterial.batch.name;
    // Escape regex metacharacters — a batch name like "Std. 10" or "A+B" would
    // otherwise be interpreted as a pattern instead of matched literally.
    const escapedBatchName = batchName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    // Find the corresponding batch in the current active academic year
    const targetBatch = await Batch.findOne({
      name: { $regex: new RegExp(`^${escapedBatchName}$`, "i") },
      academicYear: currentYear
    });

    if (!targetBatch) {
      return res.status(400).json({
        success: false,
        message: `No matching batch named "${batchName}" found in the current year ${currentYear}. Please create this batch in the current year first.`
      });
    }

    // Check if duplicate already exists
    const duplicate = await StudyMaterial.findOne({
      batch: targetBatch._id,
      subject: sourceMaterial.subject,
      materialType: sourceMaterial.materialType,
      filePath: sourceMaterial.filePath
    });

    if (duplicate) {
      return res.status(400).json({ success: false, message: `This material has already been reposted to the current year (${currentYear}).` });
    }

    await StudyMaterial.create({
      batch: targetBatch._id,
      subject: sourceMaterial.subject,
      materialType: sourceMaterial.materialType,
      description: sourceMaterial.description,
      filePath: sourceMaterial.filePath
    });

    await logAudit(req, {
      action: "REPOST",
      entityType: "StudyMaterial",
      details: `Reposted "${sourceMaterial.subject}" from previous year to ${currentYear} (${batchName})`,
      academicYear: currentYear
    });

    res.json({ success: true, message: `Successfully reposted "${sourceMaterial.subject}" to ${currentYear} (${batchName})!` });
  } catch (err) {
    console.error("Repost single material error:", err);
    res.status(500).json({ success: false, message: "Failed to repost material." });
  }
};

exports.repostMultipleMaterials = async (req, res) => {
  try {
    const currentYear = req.currentAcademicYear;
    const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).map(String).filter((id) => mongoose.Types.ObjectId.isValid(id));

    if (!ids.length) {
      return res.status(400).json({ success: false, message: "No material IDs provided." });
    }
    if (ids.length > 200) {
      return res.status(400).json({ success: false, message: "Select at most 200 materials at a time." });
    }

    const sourceMaterials = await StudyMaterial.find({ _id: { $in: ids } }).populate('batch').lean();
    
    // Find all batches in current year
    const currentBatches = await Batch.find({ academicYear: currentYear }).lean();
    const batchMap = {};
    currentBatches.forEach(b => {
      batchMap[b.name.toLowerCase().trim()] = b._id;
    });

    let clonedCount = 0;
    let skippedCount = 0;

    for (const mat of sourceMaterials) {
      const name = mat.batch ? mat.batch.name.toLowerCase().trim() : null;
      if (!name || !batchMap[name]) {
        skippedCount++;
        continue;
      }

      const duplicate = await StudyMaterial.findOne({
        batch: batchMap[name],
        subject: mat.subject,
        materialType: mat.materialType,
        filePath: mat.filePath
      });

      if (duplicate) {
        skippedCount++;
        continue;
      }

      await StudyMaterial.create({
        batch: batchMap[name],
        subject: mat.subject,
        materialType: mat.materialType,
        description: mat.description,
        filePath: mat.filePath
      });
      clonedCount++;
    }

    await logAudit(req, {
      action: "REPOST",
      entityType: "StudyMaterial",
      details: `Bulk reposted ${clonedCount} material(s) to ${currentYear}`,
      academicYear: currentYear
    });

    res.json({
      success: true,
      message: `Successfully reposted ${clonedCount} material(s) to ${currentYear}!${skippedCount ? ` (${skippedCount} skipped due to missing batches or duplicates)` : ''}`
    });
  } catch (err) {
    console.error("Repost multiple materials error:", err);
    res.status(500).json({ success: false, message: "Failed to repost materials." });
  }
};
