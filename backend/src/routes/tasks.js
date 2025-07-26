const express = require('express');
const { body, validationResult } = require('express-validator');
const { Task, Case } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// GET /api/tasks - Get all tasks for user
router.get('/', async (req, res, next) => {
  try {
    const tasks = await Task.findAll({
      where: { userId: req.user.id },
      include: [{
        model: Case,
        as: 'case',
        attributes: ['id', 'caseNumber'],
        required: false
      }],
      order: [['dueDate', 'ASC'], ['priority', 'DESC']]
    });

    res.json(tasks);
  } catch (error) {
    next(error);
  }
});

// POST /api/tasks - Create new task
router.post('/', [
  body('title').notEmpty().trim(),
  body('description').optional().trim(),
  body('caseId').optional().isInt(),
  body('dueDate').optional().isISO8601(),
  body('priority').optional().isIn(['low', 'medium', 'high']),
  body('status').optional().isIn(['pending', 'in_progress', 'completed'])
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { title, description, caseId, dueDate, priority = 'medium', status = 'pending' } = req.body;

    // Verify case ownership if caseId provided
    if (caseId) {
      const case_ = await Case.findOne({
        where: { id: caseId, userId: req.user.id }
      });
      if (!case_) {
        return res.status(404).json({ error: 'Case not found' });
      }
    }

    const task = await Task.create({
      userId: req.user.id,
      caseId: caseId || null,
      title,
      description,
      dueDate: dueDate ? new Date(dueDate) : null,
      priority,
      status
    });

    res.status(201).json(task);
  } catch (error) {
    next(error);
  }
});

// PUT /api/tasks/:id - Update task
router.put('/:id', [
  body('title').optional().notEmpty().trim(),
  body('description').optional().trim(),
  body('dueDate').optional().isISO8601(),
  body('priority').optional().isIn(['low', 'medium', 'high']),
  body('status').optional().isIn(['pending', 'in_progress', 'completed'])
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const task = await Task.findOne({
      where: { id: req.params.id, userId: req.user.id }
    });

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const updateData = req.body;
    if (updateData.dueDate) {
      updateData.dueDate = new Date(updateData.dueDate);
    }

    await task.update(updateData);
    res.json(task);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/tasks/:id - Delete task
router.delete('/:id', async (req, res, next) => {
  try {
    const task = await Task.findOne({
      where: { id: req.params.id, userId: req.user.id }
    });

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    await task.destroy();
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

module.exports = router;