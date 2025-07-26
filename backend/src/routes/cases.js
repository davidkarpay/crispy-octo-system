const express = require('express');
const { body, validationResult } = require('express-validator');
const { Case, Client, Hearing, CaseFile } = require('../models');
const router = express.Router();

// Get all cases for user
router.get('/', async (req, res, next) => {
  try {
    const cases = await Case.findAll({
      where: { userId: req.user.id },
      include: [
        { model: Client, as: 'client' },
        { model: Hearing, as: 'hearings' }
      ],
      order: [['updated_at', 'DESC']]
    });
    res.json(cases);
  } catch (error) {
    next(error);
  }
});

// Get single case
router.get('/:id', async (req, res, next) => {
  try {
    const caseRecord = await Case.findOne({
      where: { id: req.params.id, userId: req.user.id },
      include: [
        { model: Client, as: 'client' },
        { model: Hearing, as: 'hearings' },
        { model: CaseFile, as: 'files' }
      ]
    });
    
    if (!caseRecord) {
      return res.status(404).json({ error: 'Case not found' });
    }
    
    res.json(caseRecord);
  } catch (error) {
    next(error);
  }
});

// Create new case
router.post('/', [
  body('caseNumber').notEmpty().trim(),
  body('clientId').isInt(),
  body('charges').isArray().notEmpty(),
  body('courtDivision').notEmpty().trim()
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const caseRecord = await Case.create({
      ...req.body,
      userId: req.user.id,
      status: 'active'
    });

    res.status(201).json(caseRecord);
  } catch (error) {
    next(error);
  }
});

// Update case
router.put('/:id', async (req, res, next) => {
  try {
    const [updated] = await Case.update(req.body, {
      where: { id: req.params.id, userId: req.user.id },
      returning: true
    });

    if (!updated) {
      return res.status(404).json({ error: 'Case not found' });
    }

    const caseRecord = await Case.findByPk(req.params.id);
    res.json(caseRecord);
  } catch (error) {
    next(error);
  }
});

// Delete case
router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await Case.destroy({
      where: { id: req.params.id, userId: req.user.id }
    });

    if (!deleted) {
      return res.status(404).json({ error: 'Case not found' });
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// Get case timeline
router.get('/:id/timeline', async (req, res, next) => {
  try {
    const hearings = await Hearing.findAll({
      where: { caseId: req.params.id },
      order: [['scheduledDate', 'ASC']]
    });
    
    res.json(hearings);
  } catch (error) {
    next(error);
  }
});

module.exports = router;