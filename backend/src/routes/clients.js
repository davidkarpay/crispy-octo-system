const express = require('express');
const { body, validationResult } = require('express-validator');
const { Client, Case, Hearing } = require('../models');
const multer = require('multer');
const { parse } = require('csv-parse');
const fs = require('fs').promises;
const router = express.Router();

// AI mapping function for flexible CSV import
const aiMapCSVFields = (headers, sampleRow) => {
  const fieldMappings = {
    // Client fields
    firstName: ['first_name', 'firstname', 'first', 'fname', 'given_name', 'givenname'],
    lastName: ['last_name', 'lastname', 'last', 'lname', 'surname', 'family_name', 'familyname'],
    middleName: ['middle_name', 'middlename', 'middle', 'mname', 'middle_initial'],
    dateOfBirth: ['date_of_birth', 'dob', 'birth_date', 'birthdate', 'born'],
    ssn: ['ssn', 'social_security_number', 'social_security', 'ss_number'],
    phoneNumber: ['phone_number', 'phone', 'tel', 'telephone', 'mobile', 'cell'],
    email: ['email', 'email_address', 'e_mail', 'mail'],
    address: ['address', 'street_address', 'full_address', 'addr'],
    emergencyContact: ['emergency_contact', 'emergency_name', 'next_of_kin', 'contact_name'],
    emergencyPhone: ['emergency_phone', 'emergency_number', 'contact_phone', 'next_of_kin_phone'],
    notes: ['notes', 'comments', 'remarks', 'description'],
    
    // Case fields
    caseNumber: ['case_number', 'case_no', 'case_id', 'docket', 'docket_number'],
    caseType: ['case_type', 'type', 'matter_type', 'case_category'],
    charges: ['charges', 'charge', 'offense', 'violations', 'counts', 'highest_charge'],
    courtDivision: ['court_division', 'court', 'division', 'jurisdiction'],
    judge: ['judge', 'magistrate', 'justice'],
    prosecutor: ['prosecutor', 'da', 'district_attorney', 'state_attorney'],
    arrestDate: ['arrest_date', 'arrested', 'date_arrested', 'booking_date'],
    filingDate: ['filing_date', 'filed', 'date_filed', 'case_filed'],
    nextHearingDate: ['next_hearing_date', 'hearing_date', 'court_date', 'next_court_date'],
    nextHearingTime: ['next_hearing_time', 'hearing_time', 'court_time'],
    nextHearingType: ['next_hearing_type', 'hearing_type', 'appearance_type'],
    openSince: ['open_since', 'opened', 'date_opened', 'case_opened']
  };

  const mapping = {};
  
  // Normalize headers for matching
  const normalizedHeaders = headers.map(h => h.toLowerCase().replace(/[^a-z0-9]/g, '_'));
  
  // Find best matches for each field
  Object.entries(fieldMappings).forEach(([field, patterns]) => {
    for (let i = 0; i < headers.length; i++) {
      const header = headers[i];
      const normalized = header.toLowerCase().replace(/[^a-z0-9]/g, '_');
      
      // Exact match
      if (patterns.includes(normalized)) {
        mapping[field] = header;
        break;
      }
      
      // Partial match
      let matched = false;
      for (const pattern of patterns) {
        if (normalized.includes(pattern) || pattern.includes(normalized)) {
          mapping[field] = header;
          matched = true;
          break;
        }
      }
      
      // Special case matching if not already matched
      if (!matched) {
        if (normalized.includes('first') && normalized.includes('name') && !mapping.firstName) {
          mapping.firstName = header;
        } else if (normalized.includes('last') && normalized.includes('name') && !mapping.lastName) {
          mapping.lastName = header;
        } else if (normalized.includes('case') && normalized.includes('number') && !mapping.caseNumber) {
          mapping.caseNumber = header;
        } else if (normalized.includes('hearing') && normalized.includes('type') && !mapping.nextHearingType) {
          mapping.nextHearingType = header;
        }
      }
    }
  });

  return mapping;
};

// Configure multer for file uploads
const upload = multer({ 
  dest: 'uploads/',
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  }
});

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

// Get CSV template (must be before /:id route)
router.get('/csv-template', (req, res) => {
  const template = 'first_name,last_name,middle_name,date_of_birth,ssn,phone_number,email,address,emergency_contact,emergency_phone,notes,case_number,case_type,charges,court_division,judge,prosecutor,arrest_date,filing_date\n' +
    'John,Doe,Michael,1990-01-01,123-45-6789,555-123-4567,john.doe@example.com,"123 Main St, City, State",Jane Doe,555-987-6543,Sample client notes,2024-CR-001,criminal,"DUI; Reckless Driving",Criminal Division 1,Judge Smith,DA Johnson,2024-01-15,2024-01-20';
  
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=client_import_template.csv');
  res.send(template);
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

// AI-powered intelligent bulk upload clients and cases via CSV
router.post('/bulk-upload', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const fileContent = await fs.readFile(req.file.path, 'utf-8');
    const results = [];
    const errors = [];

    // Parse CSV to get headers and data
    const parser = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true
    });

    const records = [];
    for await (const record of parser) {
      records.push(record);
    }

    if (records.length === 0) {
      await fs.unlink(req.file.path);
      return res.status(400).json({ error: 'No data found in CSV file' });
    }

    // Get headers and use AI mapping
    const headers = Object.keys(records[0]);
    const fieldMapping = aiMapCSVFields(headers, records[0]);

    // Process each record
    for (let i = 0; i < records.length; i++) {
      const record = records[i];
      const rowNum = i + 2; // +2 for header row and 0-based index

      try {
        // Extract client data using AI mapping
        const clientData = {
          firstName: record[fieldMapping.firstName],
          lastName: record[fieldMapping.lastName],
          middleName: record[fieldMapping.middleName],
          dateOfBirth: record[fieldMapping.dateOfBirth],
          ssn: record[fieldMapping.ssn],
          phoneNumber: record[fieldMapping.phoneNumber],
          email: record[fieldMapping.email],
          address: record[fieldMapping.address],
          emergencyContact: record[fieldMapping.emergencyContact],
          emergencyPhone: record[fieldMapping.emergencyPhone],
          notes: record[fieldMapping.notes],
          userId: req.user.id
        };

        // Remove undefined values
        Object.keys(clientData).forEach(key => {
          if (clientData[key] === undefined) {
            delete clientData[key];
          }
        });

        // Validate required fields
        if (!clientData.firstName || !clientData.lastName) {
          errors.push({
            row: rowNum,
            error: 'First name and last name are required',
            data: record,
            mapping: fieldMapping,
            debug: {
              firstName: clientData.firstName,
              lastName: clientData.lastName,
              firstNameFromRecord: record[fieldMapping.firstName],
              lastNameFromRecord: record[fieldMapping.lastName]
            }
          });
          continue;
        }

        // Check if client already exists (by name and DOB)
        let existingClient = null;
        if (clientData.dateOfBirth) {
          existingClient = await Client.findOne({
            where: {
              userId: req.user.id,
              firstName: clientData.firstName,
              lastName: clientData.lastName,
              dateOfBirth: clientData.dateOfBirth
            }
          });
        }

        // Create or get client
        const client = existingClient || await Client.create(clientData);
        
        // Extract case data using AI mapping
        const caseData = {
          userId: req.user.id,
          clientId: client.id,
          caseNumber: record[fieldMapping.caseNumber],
          caseType: record[fieldMapping.caseType],
          charges: record[fieldMapping.charges] ? record[fieldMapping.charges].split(';').map(c => c.trim()) : null,
          courtDivision: record[fieldMapping.courtDivision],
          judge: record[fieldMapping.judge],
          prosecutor: record[fieldMapping.prosecutor],
          arrestDate: record[fieldMapping.arrestDate],
          filingDate: record[fieldMapping.filingDate] || record[fieldMapping.openSince],
          nextHearingDate: record[fieldMapping.nextHearingDate],
          nextHearingTime: record[fieldMapping.nextHearingTime],
          nextHearingType: record[fieldMapping.nextHearingType]
        };

        // Remove undefined values
        Object.keys(caseData).forEach(key => {
          if (caseData[key] === undefined) {
            delete caseData[key];
          }
        });

        let caseCreated = null;
        let hearingCreated = null;
        let existingCase = null;
        // Create case if case number is provided
        if (caseData.caseNumber) {
          try {
            // Check if case already exists
            existingCase = await Case.findOne({
              where: { caseNumber: caseData.caseNumber }
            });

            if (!existingCase) {
              caseCreated = await Case.create(caseData);
              
              // For new cases, also create hearing if hearing information is provided
              if (record[fieldMapping.nextHearingDate] && record[fieldMapping.nextHearingType]) {
                try {
                  // Parse hearing date and time
                  const hearingDateStr = record[fieldMapping.nextHearingDate];
                  const hearingTimeStr = record[fieldMapping.nextHearingTime];
                  
                  if (hearingDateStr && hearingDateStr.trim()) {
                    // Combine date and time for full datetime
                    let scheduledDate;
                    if (hearingTimeStr && hearingTimeStr.trim()) {
                      scheduledDate = new Date(`${hearingDateStr} ${hearingTimeStr}`);
                    } else {
                      scheduledDate = new Date(hearingDateStr);
                    }
                    
                    // Create hearing record for new case
                    hearingCreated = await Hearing.create({
                      caseId: caseCreated.id,
                      hearingType: record[fieldMapping.nextHearingType],
                      scheduledDate: scheduledDate,
                      judge: record[fieldMapping.judge] || null,
                      notes: `Imported from CSV on ${new Date().toISOString()}`
                    });
                  }
                } catch (hearingError) {
                  // Don't fail the whole import for hearing issues, just log
                  console.warn(`Warning: Could not create hearing for new case ${caseData.caseNumber}:`, hearingError.message);
                }
              }
            } else {
              caseCreated = existingCase;
              
              // For duplicate cases, check if we have new hearing information
              if (record[fieldMapping.nextHearingDate] && record[fieldMapping.nextHearingType]) {
                try {
                  // Parse hearing date and time
                  const hearingDateStr = record[fieldMapping.nextHearingDate];
                  const hearingTimeStr = record[fieldMapping.nextHearingTime];
                  
                  if (hearingDateStr && hearingDateStr.trim()) {
                    // Combine date and time for full datetime
                    let scheduledDate;
                    if (hearingTimeStr && hearingTimeStr.trim()) {
                      scheduledDate = new Date(`${hearingDateStr} ${hearingTimeStr}`);
                    } else {
                      scheduledDate = new Date(hearingDateStr);
                    }
                    
                    // Check if this exact hearing already exists
                    const existingHearing = await Hearing.findOne({
                      where: {
                        caseId: caseCreated.id,
                        hearingType: record[fieldMapping.nextHearingType],
                        scheduledDate: scheduledDate
                      }
                    });
                    
                    if (!existingHearing) {
                      // Create new hearing record
                      hearingCreated = await Hearing.create({
                        caseId: caseCreated.id,
                        hearingType: record[fieldMapping.nextHearingType],
                        scheduledDate: scheduledDate,
                        judge: record[fieldMapping.judge] || null,
                        notes: `Imported from CSV on ${new Date().toISOString()}`
                      });
                    }
                  }
                } catch (hearingError) {
                  // Don't fail the whole import for hearing issues, just log
                  console.warn(`Warning: Could not create hearing for case ${caseData.caseNumber}:`, hearingError.message);
                }
              }
            }
          } catch (caseError) {
            // If case creation fails, still count client as success but note the case error
            errors.push({
              row: rowNum,
              error: `Case creation failed: ${caseError.message}`,
              data: record,
              clientCreated: true
            });
          }
        }

        results.push({
          row: rowNum,
          client: client.toJSON(),
          case: caseCreated ? caseCreated.toJSON() : null,
          hearing: hearingCreated ? hearingCreated.toJSON() : null,
          status: 'success',
          isNewClient: !existingClient,
          isNewCase: !existingCase,
          isNewHearing: !!hearingCreated,
          mapping: fieldMapping
        });

      } catch (error) {
        errors.push({
          row: rowNum,
          error: error.message,
          data: record,
          mapping: fieldMapping
        });
      }
    }

    // Clean up uploaded file
    await fs.unlink(req.file.path);

    res.json({
      total: records.length,
      successful: results.length,
      failed: errors.length,
      results,
      errors,
      fieldMapping,
      summary: {
        newClients: results.filter(r => r.isNewClient).length,
        existingClients: results.filter(r => !r.isNewClient).length,
        casesCreated: results.filter(r => r.case).length
      }
    });
  } catch (error) {
    // Clean up uploaded file if it exists
    if (req.file) {
      await fs.unlink(req.file.path).catch(() => {});
    }
    next(error);
  }
});

// Preview CSV file and show AI mapping
router.post('/csv-preview', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const fileContent = await fs.readFile(req.file.path, 'utf-8');
    
    // Parse CSV to get headers and sample data
    const parser = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true
    });

    const records = [];
    for await (const record of parser) {
      records.push(record);
      if (records.length >= 5) break; // Only get first 5 rows for preview
    }

    if (records.length === 0) {
      await fs.unlink(req.file.path);
      return res.status(400).json({ error: 'No data found in CSV file' });
    }

    // Get headers and create AI mapping
    const headers = Object.keys(records[0]);
    const fieldMapping = aiMapCSVFields(headers, records[0]);

    // Clean up uploaded file
    await fs.unlink(req.file.path);

    res.json({
      headers,
      fieldMapping,
      sampleData: records,
      totalColumns: headers.length,
      previewRows: records.length,
      mappedFields: Object.keys(fieldMapping).length,
      recommendations: {
        canImportClients: !!(fieldMapping.firstName && fieldMapping.lastName),
        canImportCases: !!fieldMapping.caseNumber,
        missingRequired: {
          firstName: !fieldMapping.firstName,
          lastName: !fieldMapping.lastName
        }
      }
    });
  } catch (error) {
    // Clean up uploaded file if it exists
    if (req.file) {
      await fs.unlink(req.file.path).catch(() => {});
    }
    next(error);
  }
});

module.exports = router;