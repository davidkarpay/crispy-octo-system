const express = require('express');
const { Alert, Case, Client } = require('../models');
const { Op } = require('sequelize');
const router = express.Router();

// Get all alerts for user
router.get('/', async (req, res, next) => {
  try {
    const { status, type } = req.query;
    const where = {};
    
    if (status) where.status = status;
    if (type) where.alertType = type;

    const alerts = await Alert.findAll({
      where: { ...where, userId: req.user.id },
      include: [
        { model: Case, as: 'case' },
        { model: Client, as: 'client' }
      ],
      order: [['createdAt', 'DESC']]
    });
    
    res.json(alerts);
  } catch (error) {
    next(error);
  }
});

// Mark alert as read
router.patch('/:id/read', async (req, res, next) => {
  try {
    const alert = await Alert.findOne({
      where: { id: req.params.id, userId: req.user.id }
    });

    if (!alert) {
      return res.status(404).json({ error: 'Alert not found' });
    }

    await alert.update({ 
      status: 'read',
      readAt: new Date()
    });

    res.json(alert);
  } catch (error) {
    next(error);
  }
});

// Mark all alerts as read
router.patch('/mark-all-read', async (req, res, next) => {
  try {
    await Alert.update(
      { 
        status: 'read',
        readAt: new Date()
      },
      { 
        where: { 
          userId: req.user.id,
          status: 'unread'
        }
      }
    );

    res.json({ message: 'All alerts marked as read' });
  } catch (error) {
    next(error);
  }
});

// Delete alert
router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await Alert.destroy({
      where: { id: req.params.id, userId: req.user.id }
    });

    if (!deleted) {
      return res.status(404).json({ error: 'Alert not found' });
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// Get alert statistics
router.get('/stats', async (req, res, next) => {
  try {
    const [
      totalAlerts,
      unreadAlerts,
      criticalAlerts,
      todayAlerts
    ] = await Promise.all([
      Alert.count({ where: { userId: req.user.id } }),
      Alert.count({ where: { userId: req.user.id, status: 'unread' } }),
      Alert.count({ where: { userId: req.user.id, priority: 'critical' } }),
      Alert.count({ 
        where: { 
          userId: req.user.id,
          createdAt: {
            [Op.gte]: new Date().setHours(0, 0, 0, 0)
          }
        }
      })
    ]);

    res.json({
      total: totalAlerts,
      unread: unreadAlerts,
      critical: criticalAlerts,
      today: todayAlerts
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;