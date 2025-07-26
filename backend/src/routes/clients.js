const express = require('express');
const { body, validationResult } = require('express-validator');
const { Client, Case } = require('../models');
const router = express.Router();

// Get all clients
router.get('/', async (req, res, next) => {
  try {
    const clients = await Client.findAll({
      where: { userId: req.user.id },
      include: [{ model: Case, as: 'cases' }],
      order: [['lastName', 'ASC']]
    });
    res.json(clients);
  } catch (error) {
    next(error);
  }
});

// Get single client
router.get('/:id', async (req, res, next) => {
  try {
    const client = await Client.findOne({
      where: { id: req.params.id, userId: req.user.id },
      include: [{ model: Case, as: 'cases' }]
    });
    
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }
    
    res.json(client);
  } catch (error) {
    next(error);
  }
});

// Create new client
router.post('/', [
  body('firstName').notEmpty().trim(),
  body('lastName').notEmpty().trim(),
  body('dateOfBirth').isISO8601(),
  body('phoneNumber').optional().isMobilePhone(),
  body('email').optional().isEmail()
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const client = await Client.create({
      ...req.body,
      userId: req.user.id
    });

    res.status(201).json(client);
  } catch (error) {
    next(error);
  }
});

// Update client
router.put('/:id', [
  body('firstName').optional().notEmpty().trim(),
  body('lastName').optional().notEmpty().trim(),
  body('dateOfBirth').optional().isISO8601(),
  body('phoneNumber').optional().isMobilePhone(),
  body('email').optional().isEmail()
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const [updated] = await Client.update(req.body, {
      where: { id: req.params.id, userId: req.user.id },
      returning: true
    });

    if (!updated) {
      return res.status(404).json({ error: 'Client not found' });
    }

    const client = await Client.findByPk(req.params.id);
    res.json(client);
  } catch (error) {
    next(error);
  }
});

// Delete client
router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await Client.destroy({
      where: { id: req.params.id, userId: req.user.id }
    });

    if (!deleted) {
      return res.status(404).json({ error: 'Client not found' });
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// Get client jail status
router.get('/:id/jail-status', async (req, res, next) => {
  try {
    const client = await Client.findOne({
      where: { id: req.params.id, userId: req.user.id }
    });
    
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }
    
    // This would integrate with actual jail API
    res.json({
      inCustody: client.jailStatus === 'in_custody',
      facility: client.jailFacility,
      bookingNumber: client.bookingNumber,
      bondAmount: client.bondAmount,
      lastUpdated: client.jailStatusUpdated
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;