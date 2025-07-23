const express = require('express');
const multer = require('multer');
const path = require('path');
const { CaseFile, Case } = require('../models');
const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, process.env.UPLOAD_PATH || './data/documents');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 50 * 1024 * 1024 // 50MB
  },
  fileFilter: (req, file, cb) => {
    // Security: Only allow specific file types
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/png',
      'text/plain',
      'audio/mpeg',
      'audio/wav'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('File type not allowed'), false);
    }
  }
});

// Upload file to case
router.post('/upload/:caseId', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Verify case ownership
    const caseRecord = await Case.findOne({
      where: { id: req.params.caseId, userId: req.user.id }
    });
    
    if (!caseRecord) {
      return res.status(404).json({ error: 'Case not found' });
    }

    const caseFile = await CaseFile.create({
      caseId: req.params.caseId,
      fileName: req.file.originalname,
      filePath: req.file.path,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      fileType: req.body.fileType || 'document',
      description: req.body.description,
      uploadedBy: req.user.id
    });

    res.status(201).json(caseFile);
  } catch (error) {
    next(error);
  }
});

// Get files for case
router.get('/case/:caseId', async (req, res, next) => {
  try {
    // Verify case ownership
    const caseRecord = await Case.findOne({
      where: { id: req.params.caseId, userId: req.user.id }
    });
    
    if (!caseRecord) {
      return res.status(404).json({ error: 'Case not found' });
    }

    const files = await CaseFile.findAll({
      where: { caseId: req.params.caseId },
      order: [['createdAt', 'DESC']]
    });

    res.json(files);
  } catch (error) {
    next(error);
  }
});

// Download file
router.get('/download/:fileId', async (req, res, next) => {
  try {
    const file = await CaseFile.findOne({
      where: { id: req.params.fileId },
      include: [{
        model: Case,
        as: 'case',
        where: { userId: req.user.id }
      }]
    });

    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    res.download(file.filePath, file.fileName);
  } catch (error) {
    next(error);
  }
});

// Delete file
router.delete('/:fileId', async (req, res, next) => {
  try {
    const file = await CaseFile.findOne({
      where: { id: req.params.fileId },
      include: [{
        model: Case,
        as: 'case',
        where: { userId: req.user.id }
      }]
    });

    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    // Delete physical file
    const fs = require('fs').promises;
    try {
      await fs.unlink(file.filePath);
    } catch (fsError) {
      console.error('Error deleting physical file:', fsError);
    }

    // Delete database record
    await file.destroy();
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// Update file metadata
router.patch('/:fileId', async (req, res, next) => {
  try {
    const file = await CaseFile.findOne({
      where: { id: req.params.fileId },
      include: [{
        model: Case,
        as: 'case',
        where: { userId: req.user.id }
      }]
    });

    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    const { fileType, description } = req.body;
    await file.update({ fileType, description });

    res.json(file);
  } catch (error) {
    next(error);
  }
});

module.exports = router;