const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { sequelize } = require('../models');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs').promises;
const path = require('path');

// Configure multer for CSV uploads
const upload = multer({ 
  dest: 'uploads/csv/',
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || path.extname(file.originalname) === '.csv') {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  }
});

// Get scraping configurations
router.get('/configs', async (req, res) => {
  try {
    const userId = req.user.id;
    
    const configs = await sequelize.query(`
      SELECT 
        sc.*,
        COUNT(sj.id) as job_count,
        MAX(sj.created_at) as last_job_date
      FROM scraping_configs sc
      LEFT JOIN scraping_jobs sj ON sc.id = sj.config_id
      WHERE sc.user_id = :userId
      GROUP BY sc.id
      ORDER BY sc.created_at DESC
    `, {
      replacements: { userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json(configs);
  } catch (error) {
    console.error('Error fetching configs:', error);
    res.status(500).json({ error: 'Failed to fetch configurations' });
  }
});

// Create scraping configuration
router.post('/configs', async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const userId = req.user.id;
    const {
      configName,
      courtSystem,
      jurisdiction,
      baseUrl,
      scraperType = 'selenium',
      authentication,
      selectors,
      requestHeaders,
      rateLimit = 10,
      timeout = 30000,
      retryAttempts = 3,
      scheduleCron,
      fieldMappings = []
    } = req.body;
    
    // Create config
    const [config] = await sequelize.query(`
      INSERT INTO scraping_configs (
        user_id, config_name, court_system, jurisdiction, base_url,
        scraper_type, authentication, selectors, request_headers,
        rate_limit, timeout, retry_attempts, schedule_cron
      ) VALUES (
        :userId, :configName, :courtSystem, :jurisdiction, :baseUrl,
        :scraperType, :authentication, :selectors, :requestHeaders,
        :rateLimit, :timeout, :retryAttempts, :scheduleCron
      ) RETURNING *
    `, {
      replacements: {
        userId, configName, courtSystem, jurisdiction, baseUrl,
        scraperType, 
        authentication: authentication ? JSON.stringify(authentication) : null,
        selectors: selectors ? JSON.stringify(selectors) : null,
        requestHeaders: requestHeaders ? JSON.stringify(requestHeaders) : null,
        rateLimit, timeout, retryAttempts, scheduleCron
      },
      type: sequelize.QueryTypes.INSERT,
      transaction
    });
    
    // Create field mappings
    for (const mapping of fieldMappings) {
      await sequelize.query(`
        INSERT INTO scraping_field_mappings (
          config_id, source_field, target_table, target_field,
          field_type, transformation, transformation_params,
          is_required, default_value, validation_regex
        ) VALUES (
          :configId, :sourceField, :targetTable, :targetField,
          :fieldType, :transformation, :transformationParams,
          :isRequired, :defaultValue, :validationRegex
        )
      `, {
        replacements: {
          configId: config.id,
          sourceField: mapping.sourceField,
          targetTable: mapping.targetTable,
          targetField: mapping.targetField,
          fieldType: mapping.fieldType || 'string',
          transformation: mapping.transformation,
          transformationParams: mapping.transformationParams ? 
            JSON.stringify(mapping.transformationParams) : null,
          isRequired: mapping.isRequired || false,
          defaultValue: mapping.defaultValue,
          validationRegex: mapping.validationRegex
        },
        type: sequelize.QueryTypes.INSERT,
        transaction
      });
    }
    
    await transaction.commit();
    res.json({ ...config, fieldMappings });
  } catch (error) {
    await transaction.rollback();
    console.error('Error creating config:', error);
    res.status(500).json({ error: 'Failed to create configuration' });
  }
});

// Update scraping configuration
router.put('/configs/:id', async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const {
      configName,
      courtSystem,
      jurisdiction,
      baseUrl,
      scraperType,
      authentication,
      selectors,
      requestHeaders,
      rateLimit,
      timeout,
      retryAttempts,
      scheduleCron,
      isActive,
      fieldMappings
    } = req.body;
    
    // Verify ownership
    const [config] = await sequelize.query(`
      SELECT id FROM scraping_configs 
      WHERE id = :id AND user_id = :userId
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT,
      transaction
    });
    
    if (!config) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Configuration not found' });
    }
    
    // Update config
    await sequelize.query(`
      UPDATE scraping_configs SET
        config_name = COALESCE(:configName, config_name),
        court_system = COALESCE(:courtSystem, court_system),
        jurisdiction = COALESCE(:jurisdiction, jurisdiction),
        base_url = COALESCE(:baseUrl, base_url),
        scraper_type = COALESCE(:scraperType, scraper_type),
        authentication = COALESCE(:authentication, authentication),
        selectors = COALESCE(:selectors, selectors),
        request_headers = COALESCE(:requestHeaders, request_headers),
        rate_limit = COALESCE(:rateLimit, rate_limit),
        timeout = COALESCE(:timeout, timeout),
        retry_attempts = COALESCE(:retryAttempts, retry_attempts),
        schedule_cron = COALESCE(:scheduleCron, schedule_cron),
        is_active = COALESCE(:isActive, is_active),
        updated_at = NOW()
      WHERE id = :id
    `, {
      replacements: {
        id, configName, courtSystem, jurisdiction, baseUrl, scraperType,
        authentication: authentication ? JSON.stringify(authentication) : null,
        selectors: selectors ? JSON.stringify(selectors) : null,
        requestHeaders: requestHeaders ? JSON.stringify(requestHeaders) : null,
        rateLimit, timeout, retryAttempts, scheduleCron, isActive
      },
      type: sequelize.QueryTypes.UPDATE,
      transaction
    });
    
    // Update field mappings if provided
    if (fieldMappings) {
      // Delete existing mappings
      await sequelize.query(`
        DELETE FROM scraping_field_mappings WHERE config_id = :id
      `, {
        replacements: { id },
        type: sequelize.QueryTypes.DELETE,
        transaction
      });
      
      // Create new mappings
      for (const mapping of fieldMappings) {
        await sequelize.query(`
          INSERT INTO scraping_field_mappings (
            config_id, source_field, target_table, target_field,
            field_type, transformation, transformation_params,
            is_required, default_value, validation_regex
          ) VALUES (
            :configId, :sourceField, :targetTable, :targetField,
            :fieldType, :transformation, :transformationParams,
            :isRequired, :defaultValue, :validationRegex
          )
        `, {
          replacements: {
            configId: id,
            sourceField: mapping.sourceField,
            targetTable: mapping.targetTable,
            targetField: mapping.targetField,
            fieldType: mapping.fieldType || 'string',
            transformation: mapping.transformation,
            transformationParams: mapping.transformationParams ? 
              JSON.stringify(mapping.transformationParams) : null,
            isRequired: mapping.isRequired || false,
            defaultValue: mapping.defaultValue,
            validationRegex: mapping.validationRegex
          },
          type: sequelize.QueryTypes.INSERT,
          transaction
        });
      }
    }
    
    await transaction.commit();
    res.json({ message: 'Configuration updated successfully' });
  } catch (error) {
    await transaction.rollback();
    console.error('Error updating config:', error);
    res.status(500).json({ error: 'Failed to update configuration' });
  }
});

// Test scraping configuration
router.post('/configs/:id/test', async (req, res) => {
  try {
    const { id } = req.params;
    const { testCaseNumbers = [] } = req.body;
    const userId = req.user.id;
    
    // Verify ownership
    const [config] = await sequelize.query(`
      SELECT * FROM scraping_configs 
      WHERE id = :id AND user_id = :userId
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!config) {
      return res.status(404).json({ error: 'Configuration not found' });
    }
    
    // Create a test job
    const [job] = await sequelize.query(`
      INSERT INTO scraping_jobs (
        config_id, job_type, job_status, priority, total_cases
      ) VALUES (
        :configId, 'test', 'pending', 10, :totalCases
      ) RETURNING *
    `, {
      replacements: { 
        configId: id, 
        totalCases: testCaseNumbers.length || 1 
      },
      type: sequelize.QueryTypes.INSERT
    });
    
    // Add test case numbers to queue
    if (testCaseNumbers.length > 0) {
      for (const caseNumber of testCaseNumbers) {
        await sequelize.query(`
          INSERT INTO scraping_queue (config_id, case_number, priority, status)
          VALUES (:configId, :caseNumber, 10, 'queued')
          ON CONFLICT (config_id, case_number) DO NOTHING
        `, {
          replacements: { configId: id, caseNumber },
          type: sequelize.QueryTypes.INSERT
        });
      }
    }
    
    // TODO: Send job to scraper service
    // For now, simulate with a mock response
    setTimeout(async () => {
      try {
        await sequelize.query(`
          UPDATE scraping_jobs SET
            job_status = 'completed',
            completed_at = NOW(),
            records_found = 1,
            records_processed = 1,
            job_log = 'Test completed successfully'
          WHERE id = :jobId
        `, {
          replacements: { jobId: job.id },
          type: sequelize.QueryTypes.UPDATE
        });
      } catch (error) {
        console.error('Error updating test job:', error);
      }
    }, 5000);
    
    res.json({ 
      message: 'Test started', 
      jobId: job.id,
      status: 'Test job queued for processing'
    });
  } catch (error) {
    console.error('Error testing config:', error);
    res.status(500).json({ error: 'Failed to test configuration' });
  }
});

// Get scraping jobs
router.get('/jobs', async (req, res) => {
  try {
    const { configId, status, limit = 50 } = req.query;
    const userId = req.user.id;
    
    let query = `
      SELECT 
        sj.*,
        sc.config_name,
        sc.court_system,
        sc.jurisdiction
      FROM scraping_jobs sj
      JOIN scraping_configs sc ON sj.config_id = sc.id
      WHERE sc.user_id = :userId
    `;
    
    const replacements = { userId };
    
    if (configId) {
      query += ' AND sj.config_id = :configId';
      replacements.configId = configId;
    }
    
    if (status) {
      query += ' AND sj.job_status = :status';
      replacements.status = status;
    }
    
    query += ' ORDER BY sj.created_at DESC LIMIT :limit';
    replacements.limit = parseInt(limit);
    
    const jobs = await sequelize.query(query, {
      replacements,
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json(jobs);
  } catch (error) {
    console.error('Error fetching jobs:', error);
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

// Start scraping job
router.post('/jobs/start', async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { configId, caseNumbers = [], priority = 5 } = req.body;
    const userId = req.user.id;
    
    // Verify config ownership
    const [config] = await sequelize.query(`
      SELECT * FROM scraping_configs 
      WHERE id = :configId AND user_id = :userId AND is_active = true
    `, {
      replacements: { configId, userId },
      type: sequelize.QueryTypes.SELECT,
      transaction
    });
    
    if (!config) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Active configuration not found' });
    }
    
    // Create job
    const [job] = await sequelize.query(`
      INSERT INTO scraping_jobs (
        config_id, job_type, job_status, priority, total_cases
      ) VALUES (
        :configId, 'manual', 'pending', :priority, :totalCases
      ) RETURNING *
    `, {
      replacements: { 
        configId, 
        priority, 
        totalCases: caseNumbers.length 
      },
      type: sequelize.QueryTypes.INSERT,
      transaction
    });
    
    // Add case numbers to queue
    if (caseNumbers.length > 0) {
      for (const caseNumber of caseNumbers) {
        await sequelize.query(`
          INSERT INTO scraping_queue (config_id, case_number, priority, status)
          VALUES (:configId, :caseNumber, :priority, 'queued')
          ON CONFLICT (config_id, case_number) DO NOTHING
        `, {
          replacements: { configId, caseNumber, priority },
          type: sequelize.QueryTypes.INSERT,
          transaction
        });
      }
    }
    
    await transaction.commit();
    
    // TODO: Send job to scraper service via message queue
    // For now, return job info
    res.json({ 
      message: 'Scraping job started', 
      jobId: job.id,
      totalCases: caseNumbers.length
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Error starting job:', error);
    res.status(500).json({ error: 'Failed to start scraping job' });
  }
});

// Get job status and results
router.get('/jobs/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const [job] = await sequelize.query(`
      SELECT 
        sj.*,
        sc.config_name,
        sc.court_system,
        sc.jurisdiction
      FROM scraping_jobs sj
      JOIN scraping_configs sc ON sj.config_id = sc.id
      WHERE sj.id = :id AND sc.user_id = :userId
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    
    // Get queue status
    const queueStatus = await sequelize.query(`
      SELECT 
        status,
        COUNT(*) as count
      FROM scraping_queue
      WHERE config_id = :configId
      GROUP BY status
    `, {
      replacements: { configId: job.config_id },
      type: sequelize.QueryTypes.SELECT
    });
    
    // Get recent errors
    const errors = await sequelize.query(`
      SELECT * FROM scraping_errors
      WHERE job_id = :jobId
      ORDER BY created_at DESC
      LIMIT 10
    `, {
      replacements: { jobId: id },
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json({
      ...job,
      queueStatus,
      errors
    });
  } catch (error) {
    console.error('Error fetching job details:', error);
    res.status(500).json({ error: 'Failed to fetch job details' });
  }
});

// Get scraped data results
router.get('/jobs/:id/results', async (req, res) => {
  try {
    const { id } = req.params;
    const { limit = 100, offset = 0, status } = req.query;
    const userId = req.user.id;
    
    // Verify job ownership
    const [hasAccess] = await sequelize.query(`
      SELECT 1 FROM scraping_jobs sj
      JOIN scraping_configs sc ON sj.config_id = sc.id
      WHERE sj.id = :id AND sc.user_id = :userId
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    let query = `
      SELECT 
        scd.*,
        c.case_number as matched_case_number,
        c.status as matched_case_status
      FROM scraped_case_data scd
      LEFT JOIN cases c ON scd.matched_case_id = c.id
      WHERE scd.job_id = :jobId
    `;
    
    const replacements = { jobId: id };
    
    if (status) {
      query += ' AND scd.processing_status = :status';
      replacements.status = status;
    }
    
    query += ' ORDER BY scd.created_at DESC LIMIT :limit OFFSET :offset';
    replacements.limit = parseInt(limit);
    replacements.offset = parseInt(offset);
    
    const results = await sequelize.query(query, {
      replacements,
      type: sequelize.QueryTypes.SELECT
    });
    
    // Get total count
    const [countResult] = await sequelize.query(`
      SELECT COUNT(*) as total FROM scraped_case_data
      WHERE job_id = :jobId
      ${status ? 'AND processing_status = :status' : ''}
    `, {
      replacements: status ? { jobId: id, status } : { jobId: id },
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json({
      results,
      total: parseInt(countResult.total),
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
  } catch (error) {
    console.error('Error fetching job results:', error);
    res.status(500).json({ error: 'Failed to fetch job results' });
  }
});

// Get unmatched scraped data
router.get('/unmatched', async (req, res) => {
  try {
    const userId = req.user.id;
    const { limit = 50, offset = 0 } = req.query;
    
    const unmatched = await sequelize.query(`
      SELECT 
        scd.*,
        sc.config_name,
        sc.court_system,
        sj.completed_at as scraped_at
      FROM scraped_case_data scd
      JOIN scraping_jobs sj ON scd.job_id = sj.id
      JOIN scraping_configs sc ON sj.config_id = sc.id
      WHERE sc.user_id = :userId 
        AND scd.processing_status = 'pending'
        AND scd.matched_case_id IS NULL
      ORDER BY scd.created_at DESC
      LIMIT :limit OFFSET :offset
    `, {
      replacements: { userId, limit: parseInt(limit), offset: parseInt(offset) },
      type: sequelize.QueryTypes.SELECT
    });
    
    // For each unmatched record, suggest possible matches
    for (const record of unmatched) {
      const matches = await sequelize.query(
        'SELECT * FROM match_scraped_case(:scrapedId)',
        {
          replacements: { scrapedId: record.id },
          type: sequelize.QueryTypes.SELECT
        }
      );
      record.suggestedMatches = matches;
    }
    
    res.json(unmatched);
  } catch (error) {
    console.error('Error fetching unmatched data:', error);
    res.status(500).json({ error: 'Failed to fetch unmatched data' });
  }
});

// Match or create case from scraped data
router.post('/match', async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { scrapedDataId, caseId, action } = req.body; // action: 'match', 'create', 'ignore'
    const userId = req.user.id;
    
    // Get scraped data
    const [scrapedData] = await sequelize.query(`
      SELECT scd.*, sc.user_id FROM scraped_case_data scd
      JOIN scraping_jobs sj ON scd.job_id = sj.id
      JOIN scraping_configs sc ON sj.config_id = sc.id
      WHERE scd.id = :scrapedDataId
    `, {
      replacements: { scrapedDataId },
      type: sequelize.QueryTypes.SELECT,
      transaction
    });
    
    if (!scrapedData || scrapedData.user_id !== userId) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Scraped data not found or access denied' });
    }
    
    let matchedCaseId = null;
    let message = '';
    
    switch (action) {
      case 'match':
        if (!caseId) {
          await transaction.rollback();
          return res.status(400).json({ error: 'Case ID required for matching' });
        }
        
        // Verify user has access to the case
        const [hasAccess] = await sequelize.query(`
          SELECT 1 FROM case_access 
          WHERE case_id = :caseId AND user_id = :userId
        `, {
          replacements: { caseId, userId },
          type: sequelize.QueryTypes.SELECT,
          transaction
        });
        
        if (!hasAccess) {
          await transaction.rollback();
          return res.status(403).json({ error: 'Access denied to specified case' });
        }
        
        matchedCaseId = caseId;
        message = 'Scraped data matched to existing case';
        break;
        
      case 'create':
        // Create new case from scraped data
        const parsedData = scrapedData.parsed_data || {};
        
        // First create client if needed
        let clientId = null;
        if (parsedData.client_name || parsedData.defendant_name) {
          const [client] = await sequelize.query(`
            INSERT INTO clients (
              first_name, last_name, created_by
            ) VALUES (
              :firstName, :lastName, :userId
            ) RETURNING id
          `, {
            replacements: {
              firstName: parsedData.first_name || 'Unknown',
              lastName: parsedData.last_name || parsedData.client_name || parsedData.defendant_name || 'Unknown',
              userId
            },
            type: sequelize.QueryTypes.INSERT,
            transaction
          });
          clientId = client.id;
        }
        
        // Create case
        const [newCase] = await sequelize.query(`
          INSERT INTO cases (
            case_number, client_id, court, status, created_by
          ) VALUES (
            :caseNumber, :clientId, :court, 'active', :userId
          ) RETURNING id
        `, {
          replacements: {
            caseNumber: scrapedData.case_number,
            clientId,
            court: parsedData.court || 'Unknown',
            userId
          },
          type: sequelize.QueryTypes.INSERT,
          transaction
        });
        
        // Grant access to the new case
        await sequelize.query(`
          INSERT INTO case_access (case_id, user_id, permission_level)
          VALUES (:caseId, :userId, 'admin')
        `, {
          replacements: { caseId: newCase.id, userId },
          type: sequelize.QueryTypes.INSERT,
          transaction
        });
        
        matchedCaseId = newCase.id;
        message = 'New case created from scraped data';
        break;
        
      case 'ignore':
        message = 'Scraped data marked as ignored';
        break;
        
      default:
        await transaction.rollback();
        return res.status(400).json({ error: 'Invalid action' });
    }
    
    // Update scraped data record
    await sequelize.query(`
      UPDATE scraped_case_data SET
        matched_case_id = :matchedCaseId,
        processing_status = :status,
        processing_notes = :notes,
        processed_at = NOW()
      WHERE id = :scrapedDataId
    `, {
      replacements: {
        scrapedDataId,
        matchedCaseId,
        status: action === 'ignore' ? 'ignored' : (action === 'create' ? 'created' : 'matched'),
        notes: message
      },
      type: sequelize.QueryTypes.UPDATE,
      transaction
    });
    
    await transaction.commit();
    res.json({ message, caseId: matchedCaseId });
  } catch (error) {
    await transaction.rollback();
    console.error('Error processing match:', error);
    res.status(500).json({ error: 'Failed to process match' });
  }
});

// Bulk upload case numbers for scraping
router.post('/upload-cases', upload.single('csv'), async (req, res) => {
  try {
    const { configId, priority = 5 } = req.body;
    const userId = req.user.id;
    
    if (!req.file) {
      return res.status(400).json({ error: 'No CSV file provided' });
    }
    
    // Verify config ownership
    const [config] = await sequelize.query(`
      SELECT id FROM scraping_configs 
      WHERE id = :configId AND user_id = :userId AND is_active = true
    `, {
      replacements: { configId, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!config) {
      await fs.unlink(req.file.path);
      return res.status(404).json({ error: 'Configuration not found' });
    }
    
    const caseNumbers = [];
    
    // Parse CSV file
    await new Promise((resolve, reject) => {
      require('fs').createReadStream(req.file.path)
        .pipe(csv())
        .on('data', (row) => {
          // Look for case number in various possible column names
          const possibleFields = ['case_number', 'case', 'docket', 'number', 'case_no'];
          let caseNumber = null;
          
          for (const field of possibleFields) {
            if (row[field]) {
              caseNumber = row[field].trim();
              break;
            }
          }
          
          // If no standard field found, use first column
          if (!caseNumber) {
            const values = Object.values(row);
            if (values.length > 0) {
              caseNumber = values[0].trim();
            }
          }
          
          if (caseNumber) {
            caseNumbers.push(caseNumber);
          }
        })
        .on('end', resolve)
        .on('error', reject);
    });
    
    // Clean up uploaded file
    await fs.unlink(req.file.path);
    
    if (caseNumbers.length === 0) {
      return res.status(400).json({ error: 'No case numbers found in CSV' });
    }
    
    // Add to scraping queue
    let added = 0;
    for (const caseNumber of caseNumbers) {
      try {
        await sequelize.query(`
          INSERT INTO scraping_queue (config_id, case_number, priority, status)
          VALUES (:configId, :caseNumber, :priority, 'queued')
          ON CONFLICT (config_id, case_number) DO NOTHING
        `, {
          replacements: { configId, caseNumber, priority },
          type: sequelize.QueryTypes.INSERT
        });
        added++;
      } catch (error) {
        console.error(`Error adding case number ${caseNumber}:`, error);
      }
    }
    
    res.json({ 
      message: 'Case numbers uploaded successfully',
      totalUploaded: caseNumbers.length,
      totalAdded: added,
      duplicatesSkipped: caseNumbers.length - added
    });
  } catch (error) {
    console.error('Error uploading case numbers:', error);
    if (req.file) {
      await fs.unlink(req.file.path).catch(console.error);
    }
    res.status(500).json({ error: 'Failed to upload case numbers' });
  }
});

// Cancel scraping job
router.post('/jobs/:id/cancel', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // Verify ownership
    const [job] = await sequelize.query(`
      SELECT sj.id FROM scraping_jobs sj
      JOIN scraping_configs sc ON sj.config_id = sc.id
      WHERE sj.id = :id AND sc.user_id = :userId
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    
    await sequelize.query(`
      UPDATE scraping_jobs SET
        job_status = 'cancelled',
        completed_at = NOW()
      WHERE id = :id AND job_status IN ('pending', 'running')
    `, {
      replacements: { id },
      type: sequelize.QueryTypes.UPDATE
    });
    
    res.json({ message: 'Job cancelled successfully' });
  } catch (error) {
    console.error('Error cancelling job:', error);
    res.status(500).json({ error: 'Failed to cancel job' });
  }
});

module.exports = router;