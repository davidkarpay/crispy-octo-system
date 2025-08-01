const express = require('express');
const router = express.Router();
const courtListenerService = require('../services/courtListenerService');
const { body, query, validationResult } = require('express-validator');

// Validation middleware
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation failed',
      details: errors.array()
    });
  }
  next();
};

// Get API status and authentication info
router.get('/status', async (req, res) => {
  try {
    const status = await courtListenerService.getAPIStatus();
    res.json(status);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get API status',
      message: error.message
    });
  }
});

// Get available courts
router.get('/courts', async (req, res) => {
  try {
    const courts = await courtListenerService.getCourts();
    res.json({
      count: courts.length,
      results: courts
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to fetch courts',
      message: error.message
    });
  }
});

// Get judges for a specific court
router.get('/judges', [
  query('court').optional().isString().trim(),
], handleValidationErrors, async (req, res) => {
  try {
    const { court } = req.query;
    const judges = await courtListenerService.getJudges(court);
    res.json({
      count: judges.length,
      results: judges
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to fetch judges',
      message: error.message
    });
  }
});

// Search opinions
router.get('/opinions/search', [
  query('q').optional().isString().trim(),
  query('court').optional().isString().trim(),
  query('judge').optional().isString().trim(),
  query('dateAfter').optional().isISO8601().toDate(),
  query('dateBefore').optional().isISO8601().toDate(),
  query('caseType').optional().isString().trim(),
  query('precedentialStatus').optional().isString().trim(),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('pageSize').optional().isInt({ min: 1, max: 100 }).toInt()
], handleValidationErrors, async (req, res) => {
  try {
    const searchParams = {
      query: req.query.q,
      court: req.query.court,
      judge: req.query.judge,
      dateAfter: req.query.dateAfter,
      dateBefore: req.query.dateBefore,
      caseType: req.query.caseType,
      precedentialStatus: req.query.precedentialStatus,
      page: req.query.page || 1,
      pageSize: req.query.pageSize || 20
    };

    const results = await courtListenerService.searchOpinions(searchParams);
    res.json(results);
  } catch (error) {
    res.status(500).json({
      error: 'Opinion search failed',
      message: error.message
    });
  }
});

// Get specific opinion
router.get('/opinions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const opinion = await courtListenerService.getOpinion(id);
    res.json(opinion);
  } catch (error) {
    res.status(404).json({
      error: 'Opinion not found',
      message: error.message
    });
  }
});

// Search dockets (cases)
router.get('/dockets/search', [
  query('q').optional().isString().trim(),
  query('court').optional().isString().trim(),
  query('dateAfter').optional().isISO8601().toDate(),
  query('dateBefore').optional().isISO8601().toDate(),
  query('caseNumber').optional().isString().trim(),
  query('nature').optional().isString().trim(),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('pageSize').optional().isInt({ min: 1, max: 100 }).toInt()
], handleValidationErrors, async (req, res) => {
  try {
    const searchParams = {
      query: req.query.q,
      court: req.query.court,
      dateAfter: req.query.dateAfter,
      dateBefore: req.query.dateBefore,
      caseNumber: req.query.caseNumber,
      nature: req.query.nature,
      page: req.query.page || 1,
      pageSize: req.query.pageSize || 20
    };

    const results = await courtListenerService.searchDockets(searchParams);
    res.json(results);
  } catch (error) {
    res.status(500).json({
      error: 'Docket search failed',
      message: error.message
    });
  }
});

// Get specific docket
router.get('/dockets/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const docket = await courtListenerService.getDocket(id);
    res.json(docket);
  } catch (error) {
    res.status(404).json({
      error: 'Docket not found',
      message: error.message
    });
  }
});

// Search audio recordings
router.get('/audio/search', [
  query('q').optional().isString().trim(),
  query('court').optional().isString().trim(),
  query('dateAfter').optional().isISO8601().toDate(),
  query('dateBefore').optional().isISO8601().toDate(),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('pageSize').optional().isInt({ min: 1, max: 100 }).toInt()
], handleValidationErrors, async (req, res) => {
  try {
    const searchParams = {
      query: req.query.q,
      court: req.query.court,
      dateAfter: req.query.dateAfter,
      dateBefore: req.query.dateBefore,
      page: req.query.page || 1,
      pageSize: req.query.pageSize || 20
    };

    const results = await courtListenerService.searchAudio(searchParams);
    res.json(results);
  } catch (error) {
    res.status(500).json({
      error: 'Audio search failed',
      message: error.message
    });
  }
});

// Comprehensive search across all data types
router.get('/search/comprehensive', [
  query('q').isString().trim().isLength({ min: 2 }),
  query('court').optional().isString().trim(),
  query('dateAfter').optional().isISO8601().toDate(),
  query('dateBefore').optional().isISO8601().toDate(),
  query('includeOpinions').optional().isBoolean().toBoolean(),
  query('includeDockets').optional().isBoolean().toBoolean(),
  query('includeAudio').optional().isBoolean().toBoolean(),
  query('limit').optional().isInt({ min: 1, max: 50 }).toInt()
], handleValidationErrors, async (req, res) => {
  try {
    const searchParams = {
      query: req.query.q,
      court: req.query.court,
      dateAfter: req.query.dateAfter,
      dateBefore: req.query.dateBefore,
      includeOpinions: req.query.includeOpinions !== false,
      includeDockets: req.query.includeDockets !== false,
      includeAudio: req.query.includeAudio === true,
      limit: req.query.limit || 10
    };

    const results = await courtListenerService.comprehensiveSearch(searchParams);
    res.json(results);
  } catch (error) {
    res.status(500).json({
      error: 'Comprehensive search failed',
      message: error.message
    });
  }
});

// Save CourtListener case to local database
router.post('/cases/import', [
  body('type').isIn(['opinion', 'docket']),
  body('id').isString().trim(),
  body('clientId').optional().isUUID()
], handleValidationErrors, async (req, res) => {
  try {
    const { type, id, clientId } = req.body;
    
    // Fetch the data from CourtListener
    let courtListenerData;
    if (type === 'opinion') {
      courtListenerData = await courtListenerService.getOpinion(id);
    } else {
      courtListenerData = await courtListenerService.getDocket(id);
    }

    // Import to local database
    const { sequelize } = require('../models');
    const Case = sequelize.models.Case;
    
    const caseData = {
      title: courtListenerData.title || courtListenerData.caseName,
      caseNumber: courtListenerData.caseNumber,
      court: courtListenerData.court,
      status: 'Active',
      dateOpened: courtListenerData.dateDecision || courtListenerData.dateFiled,
      clientId: clientId,
      source: 'CourtListener',
      sourceId: id,
      sourceType: type,
      metadata: JSON.stringify({
        courtListener: courtListenerData,
        importDate: new Date(),
        importedBy: req.user?.id
      })
    };

    const savedCase = await Case.create(caseData);

    res.status(201).json({
      message: 'Case imported successfully',
      case: savedCase,
      courtListenerData: courtListenerData
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({
        error: 'Case already exists in database',
        message: 'This case has already been imported'
      });
    }
    
    res.status(500).json({
      error: 'Failed to import case',
      message: error.message
    });
  }
});

// Get saved cases from CourtListener
router.get('/cases/imported', async (req, res) => {
  try {
    const { sequelize } = require('../models');
    const Case = sequelize.models.Case;
    
    const cases = await Case.findAll({
      where: {
        source: 'CourtListener'
      },
      order: [['createdAt', 'DESC']],
      limit: 50
    });

    res.json({
      count: cases.length,
      results: cases.map(case_ => ({
        ...case_.toJSON(),
        courtListenerData: case_.metadata ? JSON.parse(case_.metadata).courtListener : null
      }))
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to fetch imported cases',
      message: error.message
    });
  }
});

// Export case data for AI analysis
router.get('/cases/:id/export-for-ai', async (req, res) => {
  try {
    const { id } = req.params;
    const { type } = req.query;

    let caseData;
    if (type === 'opinion') {
      caseData = await courtListenerService.getOpinion(id);
    } else {
      caseData = await courtListenerService.getDocket(id);
    }

    // Format for AI analysis
    const aiExport = {
      source: 'CourtListener',
      type: type,
      id: id,
      title: caseData.title || caseData.caseName,
      court: caseData.court,
      date: caseData.dateDecision || caseData.dateFiled,
      content: {
        plainText: caseData.plainText,
        summary: caseData.summary,
        parties: caseData.parties,
        judge: caseData.judge || caseData.assignedJudge,
        precedentialStatus: caseData.precedentialStatus
      },
      metadata: {
        citation: caseData.citation,
        caseNumber: caseData.caseNumber,
        exportDate: new Date(),
        pageCount: caseData.pageCount
      }
    };

    res.json(aiExport);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to export case for AI analysis',
      message: error.message
    });
  }
});

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'CourtListener Integration',
    timestamp: new Date().toISOString(),
    endpoints: {
      status: '/api/courtlistener/status',
      courts: '/api/courtlistener/courts',
      searchOpinions: '/api/courtlistener/opinions/search',
      searchDockets: '/api/courtlistener/dockets/search',
      searchAudio: '/api/courtlistener/audio/search',
      comprehensiveSearch: '/api/courtlistener/search/comprehensive'
    }
  });
});

module.exports = router;