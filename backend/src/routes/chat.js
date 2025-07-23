const express = require('express');
const { body, validationResult } = require('express-validator');
const { ChatThread, ChatMessage, Case } = require('../models');
const router = express.Router();

// Get all chat threads for a case
router.get('/case/:caseId', async (req, res, next) => {
  try {
    // Verify case ownership
    const caseRecord = await Case.findOne({
      where: { id: req.params.caseId, userId: req.user.id }
    });
    
    if (!caseRecord) {
      return res.status(404).json({ error: 'Case not found' });
    }

    const threads = await ChatThread.findAll({
      where: { caseId: req.params.caseId },
      include: [{ 
        model: ChatMessage, 
        as: 'messages',
        limit: 1,
        order: [['createdAt', 'DESC']]
      }],
      order: [['updatedAt', 'DESC']]
    });
    
    res.json(threads);
  } catch (error) {
    next(error);
  }
});

// Get single chat thread with messages
router.get('/thread/:threadId', async (req, res, next) => {
  try {
    const thread = await ChatThread.findOne({
      where: { id: req.params.threadId },
      include: [
        { 
          model: Case, 
          as: 'case',
          where: { userId: req.user.id }
        },
        { 
          model: ChatMessage, 
          as: 'messages',
          order: [['createdAt', 'ASC']]
        }
      ]
    });
    
    if (!thread) {
      return res.status(404).json({ error: 'Thread not found' });
    }
    
    res.json(thread);
  } catch (error) {
    next(error);
  }
});

// Create new chat thread
router.post('/thread', [
  body('caseId').isInt(),
  body('title').notEmpty().trim(),
  body('context').optional().trim()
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

    const thread = await ChatThread.create(req.body);
    res.status(201).json(thread);
  } catch (error) {
    next(error);
  }
});

// Add message to thread
router.post('/thread/:threadId/message', [
  body('content').notEmpty().trim(),
  body('role').isIn(['user', 'assistant'])
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Verify thread access
    const thread = await ChatThread.findOne({
      where: { id: req.params.threadId },
      include: [{ 
        model: Case, 
        as: 'case',
        where: { userId: req.user.id }
      }]
    });
    
    if (!thread) {
      return res.status(404).json({ error: 'Thread not found' });
    }

    const message = await ChatMessage.create({
      ...req.body,
      threadId: req.params.threadId
    });

    // Update thread timestamp
    await thread.update({ updatedAt: new Date() });

    res.status(201).json(message);
  } catch (error) {
    next(error);
  }
});

// Update thread title
router.patch('/thread/:threadId', [
  body('title').optional().trim()
], async (req, res, next) => {
  try {
    const thread = await ChatThread.findOne({
      where: { id: req.params.threadId },
      include: [{ 
        model: Case, 
        as: 'case',
        where: { userId: req.user.id }
      }]
    });
    
    if (!thread) {
      return res.status(404).json({ error: 'Thread not found' });
    }

    await thread.update(req.body);
    res.json(thread);
  } catch (error) {
    next(error);
  }
});

// Delete thread
router.delete('/thread/:threadId', async (req, res, next) => {
  try {
    const thread = await ChatThread.findOne({
      where: { id: req.params.threadId },
      include: [{ 
        model: Case, 
        as: 'case',
        where: { userId: req.user.id }
      }]
    });
    
    if (!thread) {
      return res.status(404).json({ error: 'Thread not found' });
    }

    await thread.destroy();
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// Search messages
router.get('/search', async (req, res, next) => {
  try {
    const { q, caseId } = req.query;
    
    if (!q) {
      return res.status(400).json({ error: 'Query parameter required' });
    }

    const where = {
      content: { [Op.iLike]: `%${q}%` }
    };

    const include = [{
      model: ChatThread,
      as: 'thread',
      include: [{
        model: Case,
        as: 'case',
        where: { userId: req.user.id }
      }]
    }];

    if (caseId) {
      include[0].where = { caseId };
    }

    const messages = await ChatMessage.findAll({
      where,
      include,
      order: [['createdAt', 'DESC']],
      limit: 50
    });

    res.json(messages);
  } catch (error) {
    next(error);
  }
});

module.exports = router;