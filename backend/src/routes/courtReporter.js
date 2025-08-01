const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { sequelize } = require('../models');
const TranscriptionService = require('../services/transcriptionService');

// Initialize transcription service
const transcriptionService = new TranscriptionService();

// Configure multer for audio file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../../uploads/audio');
    await fs.mkdir(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `transcript-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB max
  fileFilter: (req, file, cb) => {
    const allowedTypes = /webm|mp3|wav|m4a|ogg/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only audio files are allowed'));
    }
  }
});

// Get all transcripts for a case
router.get('/cases/:caseId/transcripts', async (req, res) => {
  try {
    const { caseId } = req.params;
    const transcripts = await sequelize.query(`
      SELECT 
        ct.*,
        cr.name as reporter_name,
        h.hearing_date,
        h.hearing_type,
        COUNT(ta.id) as annotation_count
      FROM court_transcripts ct
      LEFT JOIN court_reporters cr ON ct.reporter_id = cr.id
      LEFT JOIN hearings h ON ct.hearing_id = h.id
      LEFT JOIN transcript_annotations ta ON ta.transcript_id = ct.id
      WHERE ct.case_id = :caseId
      GROUP BY ct.id, cr.name, h.hearing_date, h.hearing_type
      ORDER BY ct.created_at DESC
    `, {
      replacements: { caseId },
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json(transcripts);
  } catch (error) {
    console.error('Error fetching transcripts:', error);
    res.status(500).json({ error: 'Failed to fetch transcripts' });
  }
});

// Get specific transcript with full details
router.get('/transcripts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const [transcript] = await sequelize.query(`
      SELECT 
        ct.*,
        cr.name as reporter_name,
        cr.email as reporter_email,
        h.hearing_date,
        h.hearing_type,
        h.location as hearing_location,
        c.case_number,
        cl.first_name || ' ' || cl.last_name as client_name
      FROM court_transcripts ct
      LEFT JOIN court_reporters cr ON ct.reporter_id = cr.id
      LEFT JOIN hearings h ON ct.hearing_id = h.id
      LEFT JOIN cases c ON ct.case_id = c.id
      LEFT JOIN clients cl ON c.client_id = cl.id
      WHERE ct.id = :id
    `, {
      replacements: { id },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!transcript) {
      return res.status(404).json({ error: 'Transcript not found' });
    }
    
    // Get annotations
    const annotations = await sequelize.query(`
      SELECT 
        ta.*,
        u.email as user_email
      FROM transcript_annotations ta
      JOIN users u ON ta.user_id = u.id
      WHERE ta.transcript_id = :transcriptId
      ORDER BY ta.timestamp_start
    `, {
      replacements: { transcriptId: id },
      type: sequelize.QueryTypes.SELECT
    });
    
    // Get segments (for deposition mode)
    const segments = await sequelize.query(`
      SELECT * FROM transcript_segments
      WHERE transcript_id = :transcriptId
      ORDER BY segment_number
    `, {
      replacements: { transcriptId: id },
      type: sequelize.QueryTypes.SELECT
    });
    
    // Calculate speaking time statistics
    const speakingStats = await sequelize.query(
      'SELECT * FROM calculate_speaking_time_stats(:transcriptId)',
      {
        replacements: { transcriptId: id },
        type: sequelize.QueryTypes.SELECT
      }
    );
    
    res.json({
      ...transcript,
      annotations,
      segments,
      speakingStats
    });
  } catch (error) {
    console.error('Error fetching transcript:', error);
    res.status(500).json({ error: 'Failed to fetch transcript' });
  }
});

// Start new transcript recording
router.post('/transcripts/start', async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { hearingId, caseId, reporterId } = req.body;
    const userId = req.user.id;
    
    // Validate that user has access to this case
    const hasAccess = await sequelize.query(`
      SELECT 1 FROM case_access 
      WHERE case_id = :caseId AND user_id = :userId
    `, {
      replacements: { caseId, userId },
      type: sequelize.QueryTypes.SELECT,
      transaction
    });
    
    if (!hasAccess.length) {
      await transaction.rollback();
      return res.status(403).json({ error: 'Access denied to this case' });
    }
    
    // Create transcript record
    const [transcript] = await sequelize.query(`
      INSERT INTO court_transcripts (
        hearing_id, case_id, reporter_id, transcript_status, start_time
      ) VALUES (
        :hearingId, :caseId, :reporterId, 'in_progress', NOW()
      ) RETURNING *
    `, {
      replacements: { hearingId, caseId, reporterId },
      type: sequelize.QueryTypes.INSERT,
      transaction
    });
    
    // Create first segment for deposition mode
    await sequelize.query(`
      INSERT INTO transcript_segments (
        transcript_id, segment_number, start_time, segment_type
      ) VALUES (
        :transcriptId, 1, NOW(), 'continuous'
      )
    `, {
      replacements: { transcriptId: transcript.id },
      type: sequelize.QueryTypes.INSERT,
      transaction
    });
    
    await transaction.commit();
    res.json(transcript);
  } catch (error) {
    await transaction.rollback();
    console.error('Error starting transcript:', error);
    res.status(500).json({ error: 'Failed to start transcript' });
  }
});

// Stop transcript recording
router.post('/transcripts/:id/stop', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // Verify access
    const [transcript] = await sequelize.query(`
      SELECT ct.*, ca.permission_level
      FROM court_transcripts ct
      JOIN case_access ca ON ca.case_id = ct.case_id
      WHERE ct.id = :id AND ca.user_id = :userId
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!transcript) {
      return res.status(404).json({ error: 'Transcript not found or access denied' });
    }
    
    // Update transcript
    await sequelize.query(`
      UPDATE court_transcripts
      SET end_time = NOW(), transcript_status = 'completed'
      WHERE id = :id
    `, {
      replacements: { id },
      type: sequelize.QueryTypes.UPDATE
    });
    
    // Close last segment
    await sequelize.query(`
      UPDATE transcript_segments
      SET end_time = NOW()
      WHERE transcript_id = :id AND end_time IS NULL
    `, {
      replacements: { id },
      type: sequelize.QueryTypes.UPDATE
    });
    
    res.json({ message: 'Transcript stopped successfully' });
  } catch (error) {
    console.error('Error stopping transcript:', error);
    res.status(500).json({ error: 'Failed to stop transcript' });
  }
});

// Upload audio file
router.post('/transcripts/:id/audio', upload.single('audio'), async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }
    
    // Verify access
    const [hasAccess] = await sequelize.query(`
      SELECT 1 FROM court_transcripts ct
      JOIN case_access ca ON ca.case_id = ct.case_id
      WHERE ct.id = :id AND ca.user_id = :userId
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!hasAccess) {
      // Delete uploaded file
      await fs.unlink(req.file.path);
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Update transcript with audio file path
    const relativePath = path.relative(path.join(__dirname, '../..'), req.file.path);
    await sequelize.query(`
      UPDATE court_transcripts
      SET audio_file_path = :audioPath
      WHERE id = :id
    `, {
      replacements: { id, audioPath: relativePath },
      type: sequelize.QueryTypes.UPDATE
    });
    
    // Trigger AI transcription processing in background
    setImmediate(async () => {
      try {
        const result = await transcriptionService.processAudioTranscription(
          req.file.path,
          id,
          {
            caseId: parseInt(id), // Using transcript ID as placeholder
            hearingId: null,
            speakerLabels: {},
            enableSpeakerDiarization: true
          }
        );
        
        if (result.success) {
          console.log(`AI transcription completed for transcript ${id}`);
        } else {
          console.error(`AI transcription failed for transcript ${id}:`, result.error);
        }
      } catch (error) {
        console.error(`Background transcription error for transcript ${id}:`, error);
      }
    });

    res.json({ 
      message: 'Audio uploaded successfully',
      audioPath: relativePath,
      aiProcessing: true
    });
  } catch (error) {
    console.error('Error uploading audio:', error);
    if (req.file) {
      await fs.unlink(req.file.path).catch(console.error);
    }
    res.status(500).json({ error: 'Failed to upload audio' });
  }
});

// Update transcript text and metadata
router.put('/transcripts/:id', async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const { 
      rawTranscript, 
      formattedTranscript, 
      speakerIdentifications,
      speakingTimes,
      keyMoments,
      transcriptStatus 
    } = req.body;
    const userId = req.user.id;
    
    // Verify access
    const [hasAccess] = await sequelize.query(`
      SELECT ca.permission_level FROM court_transcripts ct
      JOIN case_access ca ON ca.case_id = ct.case_id
      WHERE ct.id = :id AND ca.user_id = :userId
      AND ca.permission_level IN ('write', 'admin')
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT,
      transaction
    });
    
    if (!hasAccess) {
      await transaction.rollback();
      return res.status(403).json({ error: 'Write access denied' });
    }
    
    // Build update query dynamically
    const updates = [];
    const replacements = { id };
    
    if (rawTranscript !== undefined) {
      updates.push('raw_transcript = :rawTranscript');
      replacements.rawTranscript = rawTranscript;
    }
    
    if (formattedTranscript !== undefined) {
      updates.push('formatted_transcript = :formattedTranscript');
      replacements.formattedTranscript = formattedTranscript;
    }
    
    if (speakerIdentifications !== undefined) {
      updates.push('speaker_identifications = :speakerIdentifications');
      replacements.speakerIdentifications = JSON.stringify(speakerIdentifications);
    }
    
    if (speakingTimes !== undefined) {
      updates.push('speaking_times = :speakingTimes');
      replacements.speakingTimes = JSON.stringify(speakingTimes);
    }
    
    if (keyMoments !== undefined) {
      updates.push('key_moments = :keyMoments');
      replacements.keyMoments = JSON.stringify(keyMoments);
    }
    
    if (transcriptStatus !== undefined) {
      updates.push('transcript_status = :transcriptStatus');
      replacements.transcriptStatus = transcriptStatus;
    }
    
    if (updates.length === 0) {
      await transaction.rollback();
      return res.status(400).json({ error: 'No updates provided' });
    }
    
    // Update transcript
    await sequelize.query(`
      UPDATE court_transcripts
      SET ${updates.join(', ')}, updated_at = NOW()
      WHERE id = :id
    `, {
      replacements,
      type: sequelize.QueryTypes.UPDATE,
      transaction
    });
    
    // Log the update
    await sequelize.query(`
      INSERT INTO audit_logs (
        user_id, action, entity_type, entity_id, changes, ip_address
      ) VALUES (
        :userId, 'update', 'transcript', :id, :changes, :ip
      )
    `, {
      replacements: {
        userId,
        id,
        changes: JSON.stringify({ updated_fields: Object.keys(req.body) }),
        ip: req.ip
      },
      type: sequelize.QueryTypes.INSERT,
      transaction
    });
    
    await transaction.commit();
    res.json({ message: 'Transcript updated successfully' });
  } catch (error) {
    await transaction.rollback();
    console.error('Error updating transcript:', error);
    res.status(500).json({ error: 'Failed to update transcript' });
  }
});

// Add annotation to transcript
router.post('/transcripts/:id/annotations', async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      timestampStart, 
      timestampEnd, 
      annotationType, 
      content, 
      tags 
    } = req.body;
    const userId = req.user.id;
    
    // Verify access
    const [hasAccess] = await sequelize.query(`
      SELECT 1 FROM court_transcripts ct
      JOIN case_access ca ON ca.case_id = ct.case_id
      WHERE ct.id = :id AND ca.user_id = :userId
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Create annotation
    const [annotation] = await sequelize.query(`
      INSERT INTO transcript_annotations (
        transcript_id, user_id, timestamp_start, timestamp_end,
        annotation_type, content, tags
      ) VALUES (
        :transcriptId, :userId, :timestampStart, :timestampEnd,
        :annotationType, :content, :tags
      ) RETURNING *
    `, {
      replacements: {
        transcriptId: id,
        userId,
        timestampStart,
        timestampEnd,
        annotationType,
        content,
        tags: tags ? `{${tags.join(',')}}` : null
      },
      type: sequelize.QueryTypes.INSERT
    });
    
    res.json(annotation);
  } catch (error) {
    console.error('Error adding annotation:', error);
    res.status(500).json({ error: 'Failed to add annotation' });
  }
});

// Search transcripts
router.get('/search', async (req, res) => {
  try {
    const { q, caseId, startDate, endDate, status } = req.query;
    const userId = req.user.id;
    
    let query = `
      SELECT DISTINCT
        ct.id,
        ct.case_id,
        c.case_number,
        ct.hearing_id,
        ct.transcript_status,
        ct.created_at,
        ts_headline('english', 
          COALESCE(ct.raw_transcript, ct.formatted_transcript, ''), 
          plainto_tsquery('english', :searchQuery),
          'MaxWords=50, MinWords=25'
        ) as excerpt
      FROM court_transcripts ct
      JOIN cases c ON ct.case_id = c.id
      JOIN case_access ca ON ca.case_id = ct.case_id
      WHERE ca.user_id = :userId
    `;
    
    const replacements = { userId, searchQuery: q || '' };
    
    if (q) {
      query += ` AND to_tsvector('english', COALESCE(ct.raw_transcript, '') || ' ' || COALESCE(ct.formatted_transcript, '')) 
                 @@ plainto_tsquery('english', :searchQuery)`;
    }
    
    if (caseId) {
      query += ' AND ct.case_id = :caseId';
      replacements.caseId = caseId;
    }
    
    if (startDate) {
      query += ' AND ct.created_at >= :startDate';
      replacements.startDate = startDate;
    }
    
    if (endDate) {
      query += ' AND ct.created_at <= :endDate';
      replacements.endDate = endDate;
    }
    
    if (status) {
      query += ' AND ct.transcript_status = :status';
      replacements.status = status;
    }
    
    query += ' ORDER BY ct.created_at DESC LIMIT 50';
    
    const results = await sequelize.query(query, {
      replacements,
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json(results);
  } catch (error) {
    console.error('Error searching transcripts:', error);
    res.status(500).json({ error: 'Failed to search transcripts' });
  }
});

// Get court reporters
router.get('/reporters', async (req, res) => {
  try {
    const reporters = await sequelize.query(`
      SELECT 
        cr.*,
        COUNT(ct.id) as transcript_count
      FROM court_reporters cr
      LEFT JOIN court_transcripts ct ON ct.reporter_id = cr.id
      WHERE cr.is_active = true
      GROUP BY cr.id
      ORDER BY cr.name
    `, {
      type: sequelize.QueryTypes.SELECT
    });
    
    res.json(reporters);
  } catch (error) {
    console.error('Error fetching reporters:', error);
    res.status(500).json({ error: 'Failed to fetch reporters' });
  }
});

// Create court reporter
router.post('/reporters', async (req, res) => {
  try {
    const { name, certificationNumber, phone, email } = req.body;
    const userId = req.user.id;
    
    // Check if user is admin
    const [isAdmin] = await sequelize.query(`
      SELECT 1 FROM users WHERE id = :userId AND role = 'admin'
    `, {
      replacements: { userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!isAdmin) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    
    const [reporter] = await sequelize.query(`
      INSERT INTO court_reporters (
        user_id, name, certification_number, phone, email
      ) VALUES (
        :userId, :name, :certificationNumber, :phone, :email
      ) RETURNING *
    `, {
      replacements: { userId, name, certificationNumber, phone, email },
      type: sequelize.QueryTypes.INSERT
    });
    
    res.json(reporter);
  } catch (error) {
    console.error('Error creating reporter:', error);
    res.status(500).json({ error: 'Failed to create reporter' });
  }
});

// Pause/Resume transcript recording (Deposition mode)
router.post('/transcripts/:id/pause', async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;
    const userId = req.user.id;
    
    // Verify access and current segment
    const [currentSegment] = await sequelize.query(`
      SELECT ts.* FROM transcript_segments ts
      JOIN court_transcripts ct ON ts.transcript_id = ct.id
      JOIN case_access ca ON ca.case_id = ct.case_id
      WHERE ts.transcript_id = :id 
        AND ca.user_id = :userId
        AND ts.end_time IS NULL
      ORDER BY ts.segment_number DESC
      LIMIT 1
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!currentSegment) {
      return res.status(404).json({ error: 'No active segment found' });
    }
    
    // End current segment
    await sequelize.query(`
      UPDATE transcript_segments
      SET end_time = NOW(), notes = :notes
      WHERE id = :segmentId
    `, {
      replacements: { segmentId: currentSegment.id, notes },
      type: sequelize.QueryTypes.UPDATE
    });
    
    res.json({ message: 'Recording paused', segmentId: currentSegment.id });
  } catch (error) {
    console.error('Error pausing transcript:', error);
    res.status(500).json({ error: 'Failed to pause transcript' });
  }
});

router.post('/transcripts/:id/resume', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // Verify access
    const [hasAccess] = await sequelize.query(`
      SELECT 1 FROM court_transcripts ct
      JOIN case_access ca ON ca.case_id = ct.case_id
      WHERE ct.id = :id AND ca.user_id = :userId
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Get last segment number
    const [lastSegment] = await sequelize.query(`
      SELECT MAX(segment_number) as max_segment
      FROM transcript_segments
      WHERE transcript_id = :id
    `, {
      replacements: { id },
      type: sequelize.QueryTypes.SELECT
    });
    
    const nextSegmentNumber = (lastSegment.max_segment || 0) + 1;
    
    // Create new segment
    const [newSegment] = await sequelize.query(`
      INSERT INTO transcript_segments (
        transcript_id, segment_number, start_time, segment_type
      ) VALUES (
        :transcriptId, :segmentNumber, NOW(), 'resumed'
      ) RETURNING *
    `, {
      replacements: { 
        transcriptId: id, 
        segmentNumber: nextSegmentNumber 
      },
      type: sequelize.QueryTypes.INSERT
    });
    
    res.json({ 
      message: 'Recording resumed', 
      segment: newSegment 
    });
  } catch (error) {
    console.error('Error resuming transcript:', error);
    res.status(500).json({ error: 'Failed to resume transcript' });
  }
});

// Generate transcript summary using AI
router.post('/transcripts/:id/summary', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // Verify access
    const [hasAccess] = await sequelize.query(`
      SELECT 1 FROM court_transcripts ct
      JOIN case_access ca ON ca.case_id = ct.case_id
      WHERE ct.id = :id AND ca.user_id = :userId
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Generate summary
    const result = await transcriptionService.generateTranscriptSummary(id);
    
    if (result.success) {
      res.json({
        summary: result.summary,
        keyPoints: result.keyPoints
      });
    } else {
      res.status(500).json({ error: result.error });
    }
  } catch (error) {
    console.error('Error generating summary:', error);
    res.status(500).json({ error: 'Failed to generate summary' });
  }
});

// Get speaking time statistics
router.get('/transcripts/:id/speaking-stats', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // Verify access
    const [hasAccess] = await sequelize.query(`
      SELECT 1 FROM court_transcripts ct
      JOIN case_access ca ON ca.case_id = ct.case_id
      WHERE ct.id = :id AND ca.user_id = :userId
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Get speaking statistics
    const result = await transcriptionService.calculateSpeakingStats(id);
    
    if (result.success) {
      res.json({
        stats: result.stats,
        totalTime: result.totalTime
      });
    } else {
      res.status(500).json({ error: result.error });
    }
  } catch (error) {
    console.error('Error getting speaking stats:', error);
    res.status(500).json({ error: 'Failed to get speaking statistics' });
  }
});

// Trigger AI reprocessing of transcript
router.post('/transcripts/:id/reprocess', async (req, res) => {
  try {
    const { id } = req.params;
    const { speakerLabels = {} } = req.body;
    const userId = req.user.id;
    
    // Verify admin access
    const [isAdmin] = await sequelize.query(`
      SELECT ca.permission_level FROM court_transcripts ct
      JOIN case_access ca ON ca.case_id = ct.case_id
      WHERE ct.id = :id AND ca.user_id = :userId
      AND ca.permission_level = 'admin'
    `, {
      replacements: { id, userId },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!isAdmin) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    
    // Get transcript info
    const [transcript] = await sequelize.query(`
      SELECT audio_file_path, case_id, hearing_id
      FROM court_transcripts
      WHERE id = :id
    `, {
      replacements: { id },
      type: sequelize.QueryTypes.SELECT
    });
    
    if (!transcript || !transcript.audio_file_path) {
      return res.status(404).json({ error: 'Transcript or audio file not found' });
    }
    
    const audioFilePath = path.join(__dirname, '../..', transcript.audio_file_path);
    
    // Check if audio file exists
    try {
      await fs.access(audioFilePath);
    } catch {
      return res.status(404).json({ error: 'Audio file not found on disk' });
    }
    
    // Trigger reprocessing
    const result = await transcriptionService.processAudioTranscription(
      audioFilePath,
      id,
      {
        caseId: transcript.case_id,
        hearingId: transcript.hearing_id,
        speakerLabels,
        enableSpeakerDiarization: true
      }
    );
    
    if (result.success) {
      res.json({
        message: 'Transcript reprocessing completed',
        transcriptId: id
      });
    } else {
      res.status(500).json({ error: result.error });
    }
  } catch (error) {
    console.error('Error reprocessing transcript:', error);
    res.status(500).json({ error: 'Failed to reprocess transcript' });
  }
});

// Check AI backend health
router.get('/ai-status', async (req, res) => {
  try {
    const health = await transcriptionService.checkAIBackendHealth();
    res.json(health);
  } catch (error) {
    console.error('Error checking AI backend health:', error);
    res.status(500).json({ 
      available: false, 
      error: 'Failed to check AI backend status' 
    });
  }
});

module.exports = router;