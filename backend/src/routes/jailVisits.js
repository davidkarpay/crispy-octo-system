const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { sequelize } = require('../models');

// Get all visits with filters
router.get('/', async (req, res) => {
  try {
    const { 
      clientId, 
      facilityId, 
      status, 
      startDate, 
      endDate, 
      limit = 50, 
      offset = 0 
    } = req.query;
    const userId = req.user.id;
    
    let query = `
      SELECT 
        jv.*,
        cl.first_name || ' ' || cl.last_name as client_name,
        jf.facility_name,
        jf.facility_code,
        u.email as visitor_email,
        c.case_number
      FROM jail_visits jv
      JOIN clients cl ON jv.client_id = cl.id
      JOIN jail_facilities jf ON jv.facility_id = jf.id
      JOIN users u ON jv.visitor_user_id = u.id
      LEFT JOIN cases c ON jv.case_id = c.id
      WHERE (jv.visitor_user_id = :userId OR EXISTS (
        SELECT 1 FROM case_access ca 
        WHERE ca.case_id = jv.case_id AND ca.user_id = :userId
      ))
    `;
    
    const replacements = { userId };
    
    if (clientId) {
      query += ' AND jv.client_id = :clientId';
      replacements.clientId = clientId;
    }
    
    if (facilityId) {
      query += ' AND jv.facility_id = :facilityId';
      replacements.facilityId = facilityId;
    }
    
    if (status) {
      query += ' AND jv.visit_status = :status';
      replacements.status = status;
    }
    
    if (startDate) {
      query += ' AND jv.scheduled_date >= :startDate';
      replacements.startDate = startDate;
    }
    
    if (endDate) {
      query += ' AND jv.scheduled_date <= :endDate';
      replacements.endDate = endDate;
    }
    
    query += ' ORDER BY jv.scheduled_date DESC, jv.scheduled_time DESC LIMIT :limit OFFSET :offset';
    replacements.limit = parseInt(limit);
    replacements.offset = parseInt(offset);
    
    const visits = await sequelize.query(query, {
      replacements,
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json(visits);
  } catch (error) {
    console.error('Error fetching visits:', error);
    res.status(500).json({ error: 'Failed to fetch visits' });
  }
});

// Get specific visit with full details
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const [visit] = await sequelize.query(`
      SELECT 
        jv.*,
        cl.first_name || ' ' || cl.last_name as client_name,
        cl.id as client_id,
        jf.facility_name,
        jf.facility_code,
        jf.address as facility_address,
        jf.phone as facility_phone,
        jf.visiting_rules,
        u.email as visitor_email,
        c.case_number,
        c.status as case_status
      FROM jail_visits jv
      JOIN clients cl ON jv.client_id = cl.id
      JOIN jail_facilities jf ON jv.facility_id = jf.id
      JOIN users u ON jv.visitor_user_id = u.id
      LEFT JOIN cases c ON jv.case_id = c.id
      WHERE jv.id = :id 
        AND (jv.visitor_user_id = :userId OR EXISTS (
          SELECT 1 FROM case_access ca 
          WHERE ca.case_id = jv.case_id AND ca.user_id = :userId
        ))
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!visit) {
      return res.status(404).json({ error: 'Visit not found or access denied' });
    }
    
    // Get visit logs
    const logs = await sequelize.query(`
      SELECT * FROM visit_logs
      WHERE visit_id = :visitId
      ORDER BY log_time DESC
    `, {
      replacements: { visitId: id },
      type: sequelize.QueryTypes.SELECT
    });
    
    // Get related reminders
    const reminders = await sequelize.query(`
      SELECT * FROM visit_reminders
      WHERE visit_id = :visitId
      ORDER BY scheduled_for ASC
    `, {
      replacements: { visitId: id },
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json({
      ...visit,
      logs,
      reminders
    });
  } catch (error) {
    console.error('Error fetching visit details:', error);
    res.status(500).json({ error: 'Failed to fetch visit details' });
  }
});

// Schedule new visit
router.post('/', async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const {
      clientId,
      caseId,
      facilityId,
      scheduledDate,
      scheduledTime,
      visitType = 'in_person',
      visitPurpose,
      visitors = [],
      notes,
      specialRequirements
    } = req.body;
    const userId = req.user.id;
    
    // Verify user has access to client/case
    if (caseId) {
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
    }
    
    // Check visitor authorization
    const isAuthorized = await sequelize.query(
      'SELECT check_visitor_authorization(:userId, :facilityId, :visitDate)',
      {
        replacements: { userId, facilityId, visitDate: scheduledDate },
        type: sequelize.QueryTypes.SELECT,
        transaction
      }
    );
    
    if (!isAuthorized[0].check_visitor_authorization) {
      await transaction.rollback();
      return res.status(403).json({ 
        error: 'You are not authorized to visit this facility. Please ensure your visitor authorization is current.' 
      });
    }
    
    // Check facility availability
    const availability = await sequelize.query(
      'SELECT * FROM get_facility_availability(:facilityId, :visitDate)',
      {
        replacements: { facilityId, visitDate: scheduledDate },
        type: sequelize.QueryTypes.SELECT,
        transaction
      }
    );
    
    const timeSlot = availability.find(slot => 
      slot.time_slot === scheduledTime
    );
    
    if (!timeSlot || !timeSlot.is_available) {
      await transaction.rollback();
      return res.status(400).json({ 
        error: 'Selected time slot is not available' 
      });
    }
    
    // Create visit
    const [visit] = await sequelize.query(`
      INSERT INTO jail_visits (
        client_id, case_id, visitor_user_id, facility_id,
        scheduled_date, scheduled_time, visit_type, visit_purpose,
        visitors, notes, visit_status
      ) VALUES (
        :clientId, :caseId, :userId, :facilityId,
        :scheduledDate, :scheduledTime, :visitType, :visitPurpose,
        :visitors, :notes, 'scheduled'
      ) RETURNING *
    `, {
      replacements: {
        clientId, caseId, userId, facilityId,
        scheduledDate, scheduledTime, visitType, visitPurpose,
        visitors: JSON.stringify(visitors),
        notes
      },
      type: sequelize.QueryTypes.INSERT,
      transaction
    });
    
    // Create visit log
    await sequelize.query(`
      INSERT INTO visit_logs (visit_id, log_type, logged_by, details)
      VALUES (:visitId, 'scheduled', :loggedBy, :details)
    `, {
      replacements: {
        visitId: visit.id,
        loggedBy: `User ${userId}`,
        details: `Visit scheduled for ${scheduledDate} at ${scheduledTime}`
      },
      type: sequelize.QueryTypes.INSERT,
      transaction
    });
    
    // Create reminder (24 hours before visit)
    const reminderTime = new Date(`${scheduledDate}T${scheduledTime}`);
    reminderTime.setHours(reminderTime.getHours() - 24);
    
    await sequelize.query(`
      INSERT INTO visit_reminders (
        visit_id, reminder_type, recipient_user_id, scheduled_for
      ) VALUES (
        :visitId, 'email', :userId, :scheduledFor
      )
    `, {
      replacements: {
        visitId: visit.id,
        userId,
        scheduledFor: reminderTime.toISOString()
      },
      type: sequelize.QueryTypes.INSERT,
      transaction
    });
    
    await transaction.commit();
    res.json({ 
      message: 'Visit scheduled successfully', 
      visit 
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Error scheduling visit:', error);
    res.status(500).json({ error: 'Failed to schedule visit' });
  }
});

// Update visit
router.put('/:id', async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const {
      scheduledDate,
      scheduledTime,
      visitType,
      visitPurpose,
      visitors,
      notes,
      privateNotes,
      visitStatus
    } = req.body;
    const userId = req.user.id;
    
    // Verify access
    const [visit] = await sequelize.query(`
      SELECT jv.*, ca.permission_level FROM jail_visits jv
      LEFT JOIN case_access ca ON ca.case_id = jv.case_id
      WHERE jv.id = :id 
        AND (jv.visitor_user_id = :userId OR ca.user_id = :userId)
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT,
      transaction
    });
    
    if (!visit) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Visit not found or access denied' });
    }
    
    // Build update query dynamically
    const updates = [];
    const replacements = { id };
    
    if (scheduledDate !== undefined) {
      updates.push('scheduled_date = :scheduledDate');
      replacements.scheduledDate = scheduledDate;
    }
    
    if (scheduledTime !== undefined) {
      updates.push('scheduled_time = :scheduledTime');
      replacements.scheduledTime = scheduledTime;
    }
    
    if (visitType !== undefined) {
      updates.push('visit_type = :visitType');
      replacements.visitType = visitType;
    }
    
    if (visitPurpose !== undefined) {
      updates.push('visit_purpose = :visitPurpose');
      replacements.visitPurpose = visitPurpose;
    }
    
    if (visitors !== undefined) {
      updates.push('visitors = :visitors');
      replacements.visitors = JSON.stringify(visitors);
    }
    
    if (notes !== undefined) {
      updates.push('notes = :notes');
      replacements.notes = notes;
    }
    
    if (privateNotes !== undefined) {
      updates.push('private_notes = :privateNotes');
      replacements.privateNotes = privateNotes;
    }
    
    if (visitStatus !== undefined) {
      updates.push('visit_status = :visitStatus');
      replacements.visitStatus = visitStatus;
    }
    
    if (updates.length === 0) {
      await transaction.rollback();
      return res.status(400).json({ error: 'No updates provided' });
    }
    
    // Update visit
    await sequelize.query(`
      UPDATE jail_visits
      SET ${updates.join(', ')}, updated_at = NOW()
      WHERE id = :id
    `, {
      replacements,
      type: sequelize.QueryTypes.UPDATE,
      transaction
    });
    
    // Log the update
    await sequelize.query(`
      INSERT INTO visit_logs (visit_id, log_type, logged_by, details)
      VALUES (:visitId, 'updated', :loggedBy, :details)
    `, {
      replacements: {
        visitId: id,
        loggedBy: `User ${userId}`,
        details: `Visit updated: ${Object.keys(req.body).join(', ')}`
      },
      type: sequelize.QueryTypes.INSERT,
      transaction
    });
    
    await transaction.commit();
    res.json({ message: 'Visit updated successfully' });
  } catch (error) {
    await transaction.rollback();
    console.error('Error updating visit:', error);
    res.status(500).json({ error: 'Failed to update visit' });
  }
});

// Check in to visit
router.post('/:id/check-in', async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const { actualStartTime, notes } = req.body;
    const userId = req.user.id;
    
    // Verify visit ownership and status
    const [visit] = await sequelize.query(`
      SELECT * FROM jail_visits
      WHERE id = :id 
        AND visitor_user_id = :userId
        AND visit_status IN ('scheduled', 'confirmed')
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT,
      transaction
    });
    
    if (!visit) {
      await transaction.rollback();
      return res.status(404).json({ 
        error: 'Visit not found, access denied, or not in valid status for check-in' 
      });
    }
    
    const checkInTime = actualStartTime || new Date().toISOString();
    
    // Update visit
    await sequelize.query(`
      UPDATE jail_visits
      SET 
        check_in_time = :checkInTime,
        actual_start_time = :checkInTime,
        visit_status = 'in_progress',
        facility_notes = COALESCE(facility_notes, '') || :notes
      WHERE id = :id
    `, {
      replacements: { 
        id, 
        checkInTime,
        notes: notes ? `\nCheck-in: ${notes}` : ''
      },
      type: sequelize.QueryTypes.UPDATE,
      transaction
    });
    
    // Log check-in
    await sequelize.query(`
      INSERT INTO visit_logs (visit_id, log_type, logged_by, details, log_time)
      VALUES (:visitId, 'check_in', :loggedBy, :details, :logTime)
    `, {
      replacements: {
        visitId: id,
        loggedBy: `User ${userId}`,
        details: `Checked in at ${checkInTime}${notes ? `. Notes: ${notes}` : ''}`,
        logTime: checkInTime
      },
      type: sequelize.QueryTypes.INSERT,
      transaction
    });
    
    await transaction.commit();
    res.json({ 
      message: 'Checked in successfully',
      checkInTime 
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Error checking in:', error);
    res.status(500).json({ error: 'Failed to check in' });
  }
});

// Check out from visit
router.post('/:id/check-out', async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const { actualEndTime, notes, followUpRequired, followUpNotes } = req.body;
    const userId = req.user.id;
    
    // Verify visit ownership and status
    const [visit] = await sequelize.query(`
      SELECT * FROM jail_visits
      WHERE id = :id 
        AND visitor_user_id = :userId
        AND visit_status = 'in_progress'
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT,
      transaction
    });
    
    if (!visit) {
      await transaction.rollback();
      return res.status(404).json({ 
        error: 'Visit not found, access denied, or not in progress' 
      });
    }
    
    const checkOutTime = actualEndTime || new Date().toISOString();
    
    // Update visit
    await sequelize.query(`
      UPDATE jail_visits
      SET 
        check_out_time = :checkOutTime,
        actual_end_time = :checkOutTime,
        visit_status = 'completed',
        facility_notes = COALESCE(facility_notes, '') || :notes,
        follow_up_required = :followUpRequired,
        follow_up_notes = :followUpNotes
      WHERE id = :id
    `, {
      replacements: { 
        id, 
        checkOutTime,
        notes: notes ? `\nCheck-out: ${notes}` : '',
        followUpRequired: followUpRequired || false,
        followUpNotes
      },
      type: sequelize.QueryTypes.UPDATE,
      transaction
    });
    
    // Log check-out
    await sequelize.query(`
      INSERT INTO visit_logs (visit_id, log_type, logged_by, details, log_time)
      VALUES (:visitId, 'check_out', :loggedBy, :details, :logTime)
    `, {
      replacements: {
        visitId: id,
        loggedBy: `User ${userId}`,
        details: `Checked out at ${checkOutTime}${notes ? `. Notes: ${notes}` : ''}`,
        logTime: checkOutTime
      },
      type: sequelize.QueryTypes.INSERT,
      transaction
    });
    
    // Create follow-up task if needed
    if (followUpRequired && followUpNotes) {
      await sequelize.query(`
        INSERT INTO tasks (
          case_id, assigned_to, title, description, priority, due_date
        ) VALUES (
          :caseId, :userId, 'Jail Visit Follow-up', :description, 'medium', 
          :dueDate
        )
      `, {
        replacements: {
          caseId: visit.case_id,
          userId,
          description: `Follow-up from jail visit on ${visit.scheduled_date}: ${followUpNotes}`,
          dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days from now
        },
        type: sequelize.QueryTypes.INSERT,
        transaction
      });
    }
    
    await transaction.commit();
    res.json({ 
      message: 'Checked out successfully',
      checkOutTime 
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Error checking out:', error);
    res.status(500).json({ error: 'Failed to check out' });
  }
});

// Cancel visit
router.post('/:id/cancel', async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const userId = req.user.id;
    
    // Verify visit ownership
    const [visit] = await sequelize.query(`
      SELECT * FROM jail_visits
      WHERE id = :id 
        AND visitor_user_id = :userId
        AND visit_status IN ('scheduled', 'confirmed')
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT,
      transaction
    });
    
    if (!visit) {
      await transaction.rollback();
      return res.status(404).json({ 
        error: 'Visit not found, access denied, or cannot be cancelled' 
      });
    }
    
    // Update visit
    await sequelize.query(`
      UPDATE jail_visits
      SET 
        visit_status = 'cancelled',
        cancellation_reason = :reason,
        updated_at = NOW()
      WHERE id = :id
    `, {
      replacements: { id, reason },
      type: sequelize.QueryTypes.UPDATE,
      transaction
    });
    
    // Log cancellation
    await sequelize.query(`
      INSERT INTO visit_logs (visit_id, log_type, logged_by, details)
      VALUES (:visitId, 'cancelled', :loggedBy, :details)
    `, {
      replacements: {
        visitId: id,
        loggedBy: `User ${userId}`,
        details: `Visit cancelled. Reason: ${reason || 'No reason provided'}`
      },
      type: sequelize.QueryTypes.INSERT,
      transaction
    });
    
    // Cancel pending reminders
    await sequelize.query(`
      UPDATE visit_reminders
      SET status = 'cancelled'
      WHERE visit_id = :visitId AND status = 'pending'
    `, {
      replacements: { visitId: id },
      type: sequelize.QueryTypes.UPDATE,
      transaction
    });
    
    await transaction.commit();
    res.json({ message: 'Visit cancelled successfully' });
  } catch (error) {
    await transaction.rollback();
    console.error('Error cancelling visit:', error);
    res.status(500).json({ error: 'Failed to cancel visit' });
  }
});

// Get visit history for client
router.get('/clients/:clientId/history', async (req, res) => {
  try {
    const { clientId } = req.params;
    const { limit = 20, offset = 0 } = req.query;
    const userId = req.user.id;
    
    // Verify access to client through cases
    const [hasAccess] = await sequelize.query(`
      SELECT 1 FROM cases c
      JOIN case_access ca ON c.id = ca.case_id
      WHERE c.client_id = :clientId AND ca.user_id = :userId
    `, {
      replacements: { clientId, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied to client records' });
    }
    
    const history = await sequelize.query(`
      SELECT 
        jv.*,
        jf.facility_name,
        u.email as visitor_email,
        c.case_number
      FROM jail_visits jv
      JOIN jail_facilities jf ON jv.facility_id = jf.id
      JOIN users u ON jv.visitor_user_id = u.id
      LEFT JOIN cases c ON jv.case_id = c.id
      WHERE jv.client_id = :clientId
      ORDER BY jv.scheduled_date DESC, jv.scheduled_time DESC
      LIMIT :limit OFFSET :offset
    `, {
      replacements: { clientId, limit: parseInt(limit), offset: parseInt(offset) },
      type: sequelize.QueryTypes.SELECT
    });
    
    // Get visit statistics
    const [stats] = await sequelize.query(`
      SELECT 
        COUNT(*) as total_visits,
        COUNT(CASE WHEN visit_status = 'completed' THEN 1 END) as completed_visits,
        COUNT(CASE WHEN visit_status = 'cancelled' THEN 1 END) as cancelled_visits,
        COUNT(CASE WHEN visit_status = 'no_show' THEN 1 END) as no_show_visits,
        MAX(scheduled_date) as last_visit_date
      FROM jail_visits
      WHERE client_id = :clientId
    `, {
      replacements: { clientId },
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json({
      history,
      statistics: stats
    });
  } catch (error) {
    console.error('Error fetching visit history:', error);
    res.status(500).json({ error: 'Failed to fetch visit history' });
  }
});

// Get jail facilities
router.get('/facilities', async (req, res) => {
  try {
    const { active = true } = req.query;
    
    let query = `
      SELECT 
        jf.*,
        COUNT(jv.id) as total_visits,
        COUNT(CASE WHEN jv.scheduled_date >= CURRENT_DATE THEN 1 END) as upcoming_visits
      FROM jail_facilities jf
      LEFT JOIN jail_visits jv ON jf.id = jv.facility_id
    `;
    
    const replacements = {};
    
    if (active === 'true') {
      query += ' WHERE jf.is_active = true';
    }
    
    query += `
      GROUP BY jf.id
      ORDER BY jf.facility_name
    `;
    
    const facilities = await sequelize.query(query, {
      replacements,
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json(facilities);
  } catch (error) {
    console.error('Error fetching facilities:', error);
    res.status(500).json({ error: 'Failed to fetch facilities' });
  }
});

// Create jail facility (admin only)
router.post('/facilities', async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Check admin permissions
    const [isAdmin] = await sequelize.query(`
      SELECT 1 FROM users WHERE id = :userId AND role = 'admin'
    `, {
      replacements: { userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!isAdmin) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    
    const {
      facilityName,
      facilityCode,
      facilityType = 'county',
      address,
      city,
      state,
      zipCode,
      phone,
      email,
      website,
      visitingHours,
      visitingRules,
      visitingRequirements,
      maxVisitorsPerSession = 2,
      visitDurationMinutes = 30,
      advanceBookingDays = 7,
      contactInfo,
      transportationInfo,
      parkingInfo,
      securityLevel
    } = req.body;
    
    const [facility] = await sequelize.query(`
      INSERT INTO jail_facilities (
        facility_name, facility_code, facility_type, address, city, state, zip_code,
        phone, email, website, visiting_hours, visiting_rules, visiting_requirements,
        max_visitors_per_session, visit_duration_minutes, advance_booking_days,
        contact_info, transportation_info, parking_info, security_level
      ) VALUES (
        :facilityName, :facilityCode, :facilityType, :address, :city, :state, :zipCode,
        :phone, :email, :website, :visitingHours, :visitingRules, :visitingRequirements,
        :maxVisitorsPerSession, :visitDurationMinutes, :advanceBookingDays,
        :contactInfo, :transportationInfo, :parkingInfo, :securityLevel
      ) RETURNING *
    `, {
      replacements: {
        facilityName, facilityCode, facilityType, address, city, state, zipCode,
        phone, email, website,
        visitingHours: visitingHours ? JSON.stringify(visitingHours) : null,
        visitingRules, visitingRequirements, maxVisitorsPerSession,
        visitDurationMinutes, advanceBookingDays,
        contactInfo: contactInfo ? JSON.stringify(contactInfo) : null,
        transportationInfo, parkingInfo, securityLevel
      },
      type: sequelize.QueryTypes.INSERT
    });
    
    res.json(facility);
  } catch (error) {
    console.error('Error creating facility:', error);
    res.status(500).json({ error: 'Failed to create facility' });
  }
});

// Get facility availability
router.get('/facilities/:id/availability', async (req, res) => {
  try {
    const { id } = req.params;
    const { date } = req.query;
    
    if (!date) {
      return res.status(400).json({ error: 'Date parameter required' });
    }
    
    const availability = await sequelize.query(
      'SELECT * FROM get_facility_availability(:facilityId, :date)',
      {
        replacements: { facilityId: id, date },
        type: sequelize.QueryTypes.SELECT
      }
    );
    
    res.json(availability);
  } catch (error) {
    console.error('Error fetching facility availability:', error);
    res.status(500).json({ error: 'Failed to fetch facility availability' });
  }
});

// Get visitor authorizations
router.get('/authorizations', async (req, res) => {
  try {
    const userId = req.user.id;
    const { facilityId, includeExpired = false } = req.query;
    
    let query = `
      SELECT 
        va.*,
        jf.facility_name,
        jf.facility_code
      FROM visitor_authorizations va
      JOIN jail_facilities jf ON va.facility_id = jf.id
      WHERE va.user_id = :userId
    `;
    
    const replacements = { userId };
    
    if (facilityId) {
      query += ' AND va.facility_id = :facilityId';
      replacements.facilityId = facilityId;
    }
    
    if (includeExpired !== 'true') {
      query += ' AND va.valid_until >= CURRENT_DATE AND va.is_active = true';
    }
    
    query += ' ORDER BY va.valid_until DESC';
    
    const authorizations = await sequelize.query(query, {
      replacements,
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json(authorizations);
  } catch (error) {
    console.error('Error fetching authorizations:', error);
    res.status(500).json({ error: 'Failed to fetch authorizations' });
  }
});

// Create visitor authorization
router.post('/authorizations', async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      facilityId,
      authorizationType,
      authorizationNumber,
      barNumber,
      issuingAuthority,
      validFrom,
      validUntil,
      documents,
      restrictions
    } = req.body;
    
    const [authorization] = await sequelize.query(`
      INSERT INTO visitor_authorizations (
        user_id, facility_id, authorization_type, authorization_number,
        bar_number, issuing_authority, valid_from, valid_until,
        documents, restrictions
      ) VALUES (
        :userId, :facilityId, :authorizationType, :authorizationNumber,
        :barNumber, :issuingAuthority, :validFrom, :validUntil,
        :documents, :restrictions
      ) RETURNING *
    `, {
      replacements: {
        userId, facilityId, authorizationType, authorizationNumber,
        barNumber, issuingAuthority, validFrom, validUntil,
        documents: documents ? JSON.stringify(documents) : null,
        restrictions
      },
      type: sequelize.QueryTypes.INSERT
    });
    
    res.json(authorization);
  } catch (error) {
    console.error('Error creating authorization:', error);
    res.status(500).json({ error: 'Failed to create authorization' });
  }
});

// Get upcoming visits view
router.get('/upcoming', async (req, res) => {
  try {
    const userId = req.user.id;
    const { days = 7 } = req.query;
    
    const upcoming = await sequelize.query(`
      SELECT * FROM v_upcoming_visits
      WHERE visitor_user_id = :userId
        AND scheduled_date <= CURRENT_DATE + INTERVAL ':days days'
      ORDER BY scheduled_date ASC, scheduled_time ASC
    `, {
      replacements: { userId, days },
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json(upcoming);
  } catch (error) {
    console.error('Error fetching upcoming visits:', error);
    res.status(500).json({ error: 'Failed to fetch upcoming visits' });
  }
});

module.exports = router;