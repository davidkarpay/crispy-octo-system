const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');
const FormData = require('form-data');
const { sequelize } = require('../models');

class TranscriptionService {
  constructor() {
    this.aiBackendUrl = process.env.AI_BACKEND_URL || 'http://localhost:5001';
  }

  /**
   * Process uploaded audio file with AI transcription
   */
  async processAudioTranscription(audioFilePath, transcriptId, options = {}) {
    try {
      const {
        caseId,
        hearingId,
        speakerLabels = {},
        enableSpeakerDiarization = true
      } = options;

      // Prepare form data for AI backend
      const formData = new FormData();
      const audioBuffer = await fs.readFile(audioFilePath);
      
      formData.append('audio', audioBuffer, {
        filename: path.basename(audioFilePath),
        contentType: this._getAudioMimeType(audioFilePath)
      });
      
      formData.append('case_id', caseId.toString());
      if (hearingId) {
        formData.append('hearing_id', hearingId.toString());
      }
      
      formData.append('speaker_labels', JSON.stringify(speakerLabels));
      formData.append('enable_speaker_diarization', enableSpeakerDiarization.toString());

      // Send to AI backend for processing
      const response = await axios.post(
        `${this.aiBackendUrl}/api/transcribe`,
        formData,
        {
          headers: {
            ...formData.getHeaders(),
            'Authorization': `Bearer ${process.env.AI_BACKEND_TOKEN || 'dev-token'}`
          },
          timeout: 300000, // 5 minutes
          maxContentLength: Infinity,
          maxBodyLength: Infinity
        }
      );

      if (response.data.success) {
        // Update transcript record with AI results
        await this._updateTranscriptWithAIResults(transcriptId, response.data);
        
        return {
          success: true,
          transcriptId,
          result: response.data
        };
      } else {
        throw new Error(response.data.error || 'AI transcription failed');
      }

    } catch (error) {
      console.error('Transcription service error:', error);
      
      // Update transcript with error status
      await sequelize.query(`
        UPDATE court_transcripts
        SET transcript_status = 'error',
            metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb
        WHERE id = $2
      `, {
        bind: [
          JSON.stringify({ error: error.message, error_time: new Date().toISOString() }),
          transcriptId
        ]
      });

      return {
        success: false,
        error: error.message,
        transcriptId
      };
    }
  }

  /**
   * Update transcript record with AI processing results
   */
  async _updateTranscriptWithAIResults(transcriptId, aiResult) {
    const transaction = await sequelize.transaction();
    
    try {
      // Update main transcript record
      await sequelize.query(`
        UPDATE court_transcripts
        SET 
          raw_transcript = $1,
          formatted_transcript = $2,
          speaker_identifications = $3::jsonb,
          speaking_times = $4::jsonb,
          key_moments = $5::jsonb,
          metadata = COALESCE(metadata, '{}'::jsonb) || $6::jsonb,
          transcript_status = 'completed',
          updated_at = NOW()
        WHERE id = $7
      `, {
        bind: [
          aiResult.transcript || '',
          aiResult.structured_transcript ? this._formatStructuredTranscript(aiResult.structured_transcript) : aiResult.transcript,
          JSON.stringify(aiResult.speakers || {}),
          JSON.stringify(aiResult.speaking_times || {}),
          JSON.stringify(aiResult.legal_moments || []),
          JSON.stringify({
            transcription_engine: aiResult.engine || 'ai-backend',
            confidence: aiResult.confidence || 0.0,
            processing_time: aiResult.processing_time || 0,
            ai_processed_at: new Date().toISOString()
          }),
          transcriptId
        ],
        transaction
      });

      // Create automatic annotations for legal moments
      if (aiResult.legal_moments && aiResult.legal_moments.length > 0) {
        await this._createLegalMomentAnnotations(transcriptId, aiResult.legal_moments, transaction);
      }

      await transaction.commit();
      
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  /**
   * Create annotations for automatically detected legal moments
   */
  async _createLegalMomentAnnotations(transcriptId, legalMoments, transaction) {
    for (const moment of legalMoments) {
      await sequelize.query(`
        INSERT INTO transcript_annotations (
          transcript_id, user_id, timestamp_start, timestamp_end,
          annotation_type, content, tags
        ) VALUES (
          $1, NULL, $2, $3, $4, $5, $6
        )
      `, {
        bind: [
          transcriptId,
          this._convertPositionToTime(moment.position || 0),
          this._convertPositionToTime((moment.position || 0) + (moment.text || '').length),
          moment.type,
          `AI-detected: ${moment.text}${moment.context ? '\n\nContext: ' + moment.context : ''}`,
          moment.type === 'objection' && moment.grounds ? [moment.type, moment.grounds] : [moment.type]
        ],
        transaction
      });
    }
  }

  /**
   * Convert text position to approximate timestamp
   */
  _convertPositionToTime(position) {
    // Rough approximation: average speaking rate of 150 words per minute
    // Position in characters / average chars per word (5) / words per minute * 60
    const estimatedSeconds = (position / 5) / 150 * 60;
    const minutes = Math.floor(estimatedSeconds / 60);
    const seconds = Math.floor(estimatedSeconds % 60);
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}:00`;
  }

  /**
   * Format structured transcript for database storage
   */
  _formatStructuredTranscript(structuredTranscript) {
    if (!Array.isArray(structuredTranscript)) return '';
    
    return structuredTranscript.map(entry => {
      let line = '';
      
      if (entry.start_time !== undefined) {
        const timestamp = this._formatTimestamp(entry.start_time);
        line += `[${timestamp}] `;
      }
      
      if (entry.speaker && entry.speaker !== 'UNKNOWN') {
        line += `${entry.speaker.toUpperCase()}: `;
      }
      
      line += entry.text || '';
      
      return line;
    }).join('\n');
  }

  /**
   * Format timestamp from seconds to HH:MM:SS
   */
  _formatTimestamp(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    } else {
      return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
  }

  /**
   * Get MIME type for audio file
   */
  _getAudioMimeType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      '.wav': 'audio/wav',
      '.mp3': 'audio/mpeg',
      '.m4a': 'audio/mp4',
      '.webm': 'audio/webm',
      '.ogg': 'audio/ogg',
      '.flac': 'audio/flac'
    };
    return mimeTypes[ext] || 'audio/wav';
  }

  /**
   * Real-time transcription WebSocket handler (for future implementation)
   */
  async initializeRealTimeTranscription(transcriptId) {
    // This would initialize a WebSocket connection to the AI backend
    // for real-time streaming transcription
    console.log(`Real-time transcription initialized for transcript ${transcriptId}`);
    
    return {
      success: true,
      message: 'Real-time transcription ready',
      transcriptId
    };
  }

  /**
   * Generate transcript summary using AI
   */
  async generateTranscriptSummary(transcriptId) {
    try {
      const [transcript] = await sequelize.query(`
        SELECT raw_transcript, formatted_transcript, metadata, case_id
        FROM court_transcripts
        WHERE id = $1
      `, {
        bind: [transcriptId],
        type: sequelize.QueryTypes.SELECT
      });

      if (!transcript) {
        throw new Error('Transcript not found');
      }

      const transcriptText = transcript.formatted_transcript || transcript.raw_transcript;
      if (!transcriptText) {
        throw new Error('No transcript content available');
      }

      // Send to AI backend for summarization
      const response = await axios.post(
        `${this.aiBackendUrl}/api/summarize`,
        {
          text: transcriptText,
          case_id: transcript.case_id,
          transcript_id: transcriptId,
          type: 'court_hearing'
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.AI_BACKEND_TOKEN || 'dev-token'}`
          },
          timeout: 60000
        }
      );

      if (response.data.success) {
        // Update transcript with summary
        await sequelize.query(`
          UPDATE court_transcripts
          SET metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb
          WHERE id = $2
        `, {
          bind: [
            JSON.stringify({
              summary: response.data.summary,
              key_points: response.data.key_points || [],
              summary_generated_at: new Date().toISOString()
            }),
            transcriptId
          ]
        });

        return {
          success: true,
          summary: response.data.summary,
          keyPoints: response.data.key_points || []
        };
      } else {
        throw new Error(response.data.error || 'Summary generation failed');
      }

    } catch (error) {
      console.error('Summary generation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Check AI backend availability
   */
  async checkAIBackendHealth() {
    try {
      const response = await axios.get(`${this.aiBackendUrl}/health`, {
        timeout: 5000
      });
      
      return {
        available: response.status === 200,
        status: response.data
      };
    } catch (error) {
      return {
        available: false,
        error: error.message
      };
    }
  }

  /**
   * Get speaking time statistics for a transcript
   */
  async calculateSpeakingStats(transcriptId) {
    try {
      const [transcript] = await sequelize.query(`
        SELECT speaking_times, speaker_identifications
        FROM court_transcripts
        WHERE id = $1
      `, {
        bind: [transcriptId],
        type: sequelize.QueryTypes.SELECT
      });

      if (!transcript || !transcript.speaking_times) {
        return { success: false, error: 'No speaking time data available' };
      }

      const speakingTimes = transcript.speaking_times;
      const speakerIds = transcript.speaker_identifications || {};
      
      const totalTime = Object.values(speakingTimes).reduce((sum, time) => sum + time, 0);
      
      const stats = Object.entries(speakingTimes).map(([speaker, time]) => ({
        speaker: speakerIds[speaker] || speaker,
        role: speaker,
        total_seconds: time,
        percentage: totalTime > 0 ? ((time / totalTime) * 100).toFixed(1) : '0.0'
      }));

      // Sort by speaking time descending
      stats.sort((a, b) => b.total_seconds - a.total_seconds);

      return {
        success: true,
        stats,
        totalTime
      };

    } catch (error) {
      console.error('Speaking stats calculation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = TranscriptionService;