const express = require('express');
const { body, validationResult } = require('express-validator');
const { Hearing, Case } = require('../models');
const { Op } = require('sequelize');
const router = express.Router();

// Get all hearings
router.get('/', async (req, res, next) => {
  try {
    const { startDate, endDate, caseId } = req.query;
    const where = {};
    
    if (caseId) where.caseId = caseId;
    if (startDate) where.scheduledDate = { [Op.gte]: startDate };
    if (endDate) where.scheduledDate = { ...where.scheduledDate, [Op.lte]: endDate };

    const hearings = await Hearing.findAll({
      where,
      include: [{ 
        model: Case, 
        as: 'case',
        where: { userId: req.user.id }
      }],
      order: [['scheduledDate', 'ASC']]
    });
    
    res.json(hearings);
  } catch (error) {
    next(error);
  }
});

// Get single hearing
router.get('/:id', async (req, res, next) => {
  try {
    const hearing = await Hearing.findOne({
      where: { id: req.params.id },
      include: [{ 
        model: Case, 
        as: 'case',
        where: { userId: req.user.id }
      }]
    });
    
    if (!hearing) {
      return res.status(404).json({ error: 'Hearing not found' });
    }
    
    res.json(hearing);
  } catch (error) {
    next(error);
  }
});

// Create new hearing
router.post('/', [
  body('caseId').isInt(),
  body('scheduledDate').isISO8601(),
  body('hearingType').notEmpty().trim(),
  body('courtroom').optional().trim(),
  body('judge').optional().trim()
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Verify case ownership
    const caseRecord = await Case.findOne({
      where: { id: req.body.caseId, userId: req.user.id }
    });
    
    if (!caseRecord) {
      return res.status(404).json({ error: 'Case not found' });
    }

    const hearing = await Hearing.create(req.body);
    res.status(201).json(hearing);
  } catch (error) {
    next(error);
  }
});

// Update hearing
router.put('/:id', async (req, res, next) => {
  try {
    const hearing = await Hearing.findOne({
      where: { id: req.params.id },
      include: [{ 
        model: Case, 
        as: 'case',
        where: { userId: req.user.id }
      }]
    });

    if (!hearing) {
      return res.status(404).json({ error: 'Hearing not found' });
    }

    await hearing.update(req.body);
    res.json(hearing);
  } catch (error) {
    next(error);
  }
});

// Delete hearing
router.delete('/:id', async (req, res, next) => {
  try {
    const hearing = await Hearing.findOne({
      where: { id: req.params.id },
      include: [{ 
        model: Case, 
        as: 'case',
        where: { userId: req.user.id }
      }]
    });

    if (!hearing) {
      return res.status(404).json({ error: 'Hearing not found' });
    }

    await hearing.destroy();
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// Bulk import hearings from CSV
router.post('/import', async (req, res, next) => {
  try {
    const { hearings } = req.body;
    
    if (!Array.isArray(hearings)) {
      return res.status(400).json({ error: 'Invalid hearings data' });
    }

    const results = [];
    for (const hearingData of hearings) {
      try {
        const caseRecord = await Case.findOne({
          where: { 
            caseNumber: hearingData.caseNumber,
            userId: req.user.id 
          }
        });

        if (caseRecord) {
          const hearing = await Hearing.create({
            ...hearingData,
            caseId: caseRecord.id
          });
          results.push({ success: true, hearing });
        } else {
          results.push({ 
            success: false, 
            error: `Case ${hearingData.caseNumber} not found` 
          });
        }
      } catch (error) {
        results.push({ 
          success: false, 
          error: error.message 
        });
      }
    }

    res.json({ results });
  } catch (error) {
    next(error);
  }
});

module.exports = router;