const crypto = require('crypto');
const axios = require('axios');
const { Op } = require('sequelize');

class CourtListenerWebhookService {
  constructor() {
    this.baseURL = 'https://www.courtlistener.com/api/rest/v3';
    this.webhookSecret = process.env.COURTLISTENER_WEBHOOK_SECRET;
    this.apiToken = process.env.COURTLISTENER_API_TOKEN;
    
    // Webhook event types that CourtListener might support
    this.supportedEvents = [
      'docket.created',
      'docket.updated', 
      'docket.filed',
      'opinion.published',
      'opinion.updated',
      'audio.uploaded',
      'recap.document.uploaded',
      'case.terminated',
      'case.reopened'
    ];

    this.apiClient = axios.create({
      baseURL: this.baseURL,
      headers: {
        'Authorization': `Token ${this.apiToken}`,
        'Content-Type': 'application/json',
        'User-Agent': '2dChair-Legal-Assistant/1.0'
      }
    });
  }

  // Verify webhook signature from CourtListener
  verifyWebhookSignature(payload, signature, timestamp) {
    if (!this.webhookSecret) {
      console.warn('No webhook secret configured - skipping signature verification');
      return true; // Allow in development, but log warning
    }

    try {
      // Standard HMAC-SHA256 signature verification pattern
      const expectedSignature = crypto
        .createHmac('sha256', this.webhookSecret)
        .update(`${timestamp}.${payload}`)
        .digest('hex');

      const expectedHeader = `sha256=${expectedSignature}`;
      
      // Secure comparison to prevent timing attacks
      return crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedHeader)
      );
    } catch (error) {
      console.error('Webhook signature verification failed:', error);
      return false;
    }
  }

  // Process incoming webhook event
  async processWebhookEvent(event) {
    const { type, data, timestamp, id } = event;

    try {
      // Log the webhook event
      await this.logWebhookEvent(event);

      // Process based on event type
      switch (type) {
        case 'docket.created':
        case 'docket.updated':
          return await this.processDocketEvent(data, type);
          
        case 'docket.filed':
          return await this.processDocketFilingEvent(data);
          
        case 'opinion.published':
        case 'opinion.updated':
          return await this.processOpinionEvent(data, type);
          
        case 'audio.uploaded':
          return await this.processAudioEvent(data);
          
        case 'recap.document.uploaded':
          return await this.processDocumentEvent(data);
          
        case 'case.terminated':
        case 'case.reopened':
          return await this.processCaseStatusEvent(data, type);
          
        default:
          console.warn(`Unhandled webhook event type: ${type}`);
          return { status: 'ignored', reason: 'unsupported_event_type' };
      }
    } catch (error) {
      console.error(`Error processing webhook event ${id}:`, error);
      return { 
        status: 'error', 
        error: error.message,
        eventId: id 
      };
    }
  }

  // Process docket-related events
  async processDocketEvent(data, eventType) {
    const { docket } = data;
    
    try {
      // Check if we have this case in our local database
      const { sequelize } = require('../models');
      const Case = sequelize.models.Case;
      
      const existingCase = await Case.findOne({
        where: {
          [Op.or]: [
            { sourceId: docket.id.toString() },
            { caseNumber: docket.docket_number }
          ]
        }
      });

      if (existingCase) {
        // Update existing case with new information
        await existingCase.update({
          status: this.mapDocketStatusToLocal(docket.date_terminated),
          dateTerminated: docket.date_terminated,
          dateLastFiling: docket.date_last_filing,
          metadata: JSON.stringify({
            ...JSON.parse(existingCase.metadata || '{}'),
            courtListener: docket,
            lastWebhookUpdate: new Date(),
            webhookEventType: eventType
          })
        });

        // Notify relevant users about the update
        await this.notifyUsersOfCaseUpdate(existingCase, eventType, docket);
        
        return { 
          status: 'processed', 
          action: 'updated_existing_case',
          caseId: existingCase.id 
        };
      } else {
        // Log for potential import
        console.log(`New docket detected: ${docket.case_name} (${docket.docket_number})`);
        
        return { 
          status: 'processed', 
          action: 'logged_new_case',
          suggestion: 'consider_importing'
        };
      }
    } catch (error) {
      throw new Error(`Failed to process docket event: ${error.message}`);
    }
  }

  // Process new filing events
  async processDocketFilingEvent(data) {
    const { docket, docket_entry } = data;
    
    try {
      // Check if we're tracking this case
      const { sequelize } = require('../models');
      const Case = sequelize.models.Case;
      
      const existingCase = await Case.findOne({
        where: {
          [Op.or]: [
            { sourceId: docket.id.toString() },
            { caseNumber: docket.docket_number }
          ]
        }
      });

      if (existingCase) {
        // Create a task to review the new filing
        await this.createFilingReviewTask(existingCase, docket_entry);
        
        // Send notification about new filing
        await this.notifyUsersOfNewFiling(existingCase, docket_entry);
        
        return {
          status: 'processed',
          action: 'created_filing_review_task',
          caseId: existingCase.id,
          entryId: docket_entry.id
        };
      }

      return { status: 'processed', action: 'case_not_tracked' };
    } catch (error) {
      throw new Error(`Failed to process filing event: ${error.message}`);
    }
  }

  // Process opinion publication events
  async processOpinionEvent(data, eventType) {
    const { opinion, cluster } = data;
    
    try {
      // Check if we have related cases
      const { sequelize } = require('../models');
      const Case = sequelize.models.Case;
      
      const relatedCases = await Case.findAll({
        where: {
          [Op.or]: [
            { caseNumber: cluster.case_name },
            { title: { [Op.iLike]: `%${cluster.case_name}%` } }
          ]
        }
      });

      if (relatedCases.length > 0) {
        // Create alerts for relevant cases
        for (const case_ of relatedCases) {
          await this.createOpinionAlert(case_, opinion, cluster, eventType);
        }
        
        return {
          status: 'processed',
          action: 'created_opinion_alerts',
          affectedCases: relatedCases.length
        };
      }

      // Log potentially relevant opinion
      console.log(`New opinion published: ${cluster.case_name}`);
      
      return { 
        status: 'processed', 
        action: 'logged_opinion',
        opinionId: opinion.id 
      };
    } catch (error) {
      throw new Error(`Failed to process opinion event: ${error.message}`);
    }
  }

  // Process audio upload events
  async processAudioEvent(data) {
    const { audio } = data;
    
    try {
      // Check if we're tracking related cases
      const { sequelize } = require('../models');
      const Case = sequelize.models.Case;
      
      if (audio.docket) {
        const relatedCase = await Case.findOne({
          where: {
            [Op.or]: [
              { sourceId: audio.docket.id.toString() },
              { caseNumber: audio.docket.docket_number }
            ]
          }
        });

        if (relatedCase) {
          await this.notifyUsersOfAudioUpload(relatedCase, audio);
          
          return {
            status: 'processed',
            action: 'notified_audio_upload',
            caseId: relatedCase.id
          };
        }
      }

      return { status: 'processed', action: 'audio_not_relevant' };
    } catch (error) {
      throw new Error(`Failed to process audio event: ${error.message}`);
    }
  }

  // Process document upload events
  async processDocumentEvent(data) {
    const { recap_document, docket_entry } = data;
    
    try {
      // Similar processing to filing events
      return await this.processDocketFilingEvent({
        docket: docket_entry.docket,
        docket_entry: docket_entry
      });
    } catch (error) {
      throw new Error(`Failed to process document event: ${error.message}`);
    }
  }

  // Process case status change events
  async processCaseStatusEvent(data, eventType) {
    const { docket } = data;
    const newStatus = eventType === 'case.terminated' ? 'Closed' : 'Active';
    
    try {
      const { sequelize } = require('../models');
      const Case = sequelize.models.Case;
      
      const existingCase = await Case.findOne({
        where: {
          [Op.or]: [
            { sourceId: docket.id.toString() },
            { caseNumber: docket.docket_number }
          ]
        }
      });

      if (existingCase) {
        await existingCase.update({
          status: newStatus,
          dateTerminated: eventType === 'case.terminated' ? new Date() : null,
          metadata: JSON.stringify({
            ...JSON.parse(existingCase.metadata || '{}'),
            lastStatusChange: {
              from: existingCase.status,
              to: newStatus,
              date: new Date(),
              source: 'courtlistener_webhook'
            }
          })
        });

        await this.notifyUsersOfStatusChange(existingCase, newStatus, eventType);
        
        return {
          status: 'processed',
          action: 'updated_case_status',
          caseId: existingCase.id,
          newStatus: newStatus
        };
      }

      return { status: 'processed', action: 'case_not_tracked' };
    } catch (error) {
      throw new Error(`Failed to process status change event: ${error.message}`);
    }
  }

  // Helper method to create filing review tasks
  async createFilingReviewTask(case_, docketEntry) {
    try {
      const { sequelize } = require('../models');
      const Task = sequelize.models.Task;
      
      await Task.create({
        title: `Review New Filing: ${docketEntry.description}`,
        description: `New filing in case ${case_.title} (${case_.caseNumber})\n\nEntry #${docketEntry.entry_number}: ${docketEntry.description}\n\nReview and determine if action is needed.`,
        caseId: case_.id,
        clientId: case_.clientId,
        priority: 'Medium',
        status: 'To Do',
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
        metadata: JSON.stringify({
          source: 'courtlistener_webhook',
          docketEntryId: docketEntry.id,
          entryNumber: docketEntry.entry_number,
          filingDate: docketEntry.date_filed
        })
      });
    } catch (error) {
      console.error('Failed to create filing review task:', error);
    }
  }

  // Helper method to create opinion alerts
  async createOpinionAlert(case_, opinion, cluster, eventType) {
    try {
      const { sequelize } = require('../models');
      const Alert = sequelize.models.Alert;
      
      await Alert.create({
        title: `${eventType === 'opinion.published' ? 'New' : 'Updated'} Opinion Available`,
        message: `Opinion ${eventType === 'opinion.published' ? 'published' : 'updated'} for ${cluster.case_name}\n\nThis may be relevant to your case: ${case_.title}`,
        type: 'opinion_update',
        caseId: case_.id,
        clientId: case_.clientId,
        metadata: JSON.stringify({
          source: 'courtlistener_webhook',
          opinionId: opinion.id,
          clusterId: cluster.id,
          court: cluster.court,
          dateDecision: cluster.date_filed,
          citation: cluster.citation_string
        })
      });
    } catch (error) {
      console.error('Failed to create opinion alert:', error);
    }
  }

  // Log webhook events for audit trail
  async logWebhookEvent(event) {
    try {
      const { sequelize } = require('../models');
      
      // Create webhook log table if it doesn't exist
      await sequelize.query(`
        CREATE TABLE IF NOT EXISTS webhook_events (
          id SERIAL PRIMARY KEY,
          event_id VARCHAR(255),
          event_type VARCHAR(100),
          source VARCHAR(50) DEFAULT 'courtlistener',
          payload JSONB,
          processed_at TIMESTAMP DEFAULT NOW(),
          status VARCHAR(50),
          error_message TEXT
        )
      `);

      await sequelize.query(`
        INSERT INTO webhook_events (event_id, event_type, source, payload, status)
        VALUES (?, ?, 'courtlistener', ?, 'received')
      `, {
        replacements: [event.id, event.type, JSON.stringify(event)]
      });
    } catch (error) {
      console.error('Failed to log webhook event:', error);
    }
  }

  // Notification helpers
  async notifyUsersOfCaseUpdate(case_, eventType, docketData) {
    // Implementation would depend on your notification system
    console.log(`Case update notification: ${case_.title} - ${eventType}`);
  }

  async notifyUsersOfNewFiling(case_, docketEntry) {
    console.log(`New filing notification: ${case_.title} - Entry #${docketEntry.entry_number}`);
  }

  async notifyUsersOfAudioUpload(case_, audio) {
    console.log(`Audio upload notification: ${case_.title} - ${audio.case_name}`);
  }

  async notifyUsersOfStatusChange(case_, newStatus, eventType) {
    console.log(`Status change notification: ${case_.title} - ${eventType} (${newStatus})`);
  }

  // Helper to map CourtListener status to local status
  mapDocketStatusToLocal(dateTerminated) {
    return dateTerminated ? 'Closed' : 'Active';
  }

  // Webhook management methods
  async registerWebhook(callbackUrl, events = null) {
    if (!this.apiToken) {
      throw new Error('CourtListener API token required for webhook registration');
    }

    try {
      const payload = {
        url: callbackUrl,
        events: events || this.supportedEvents,
        enabled: true
      };

      const response = await this.apiClient.post('/webhooks/', payload);
      return response.data;
    } catch (error) {
      throw new Error(`Failed to register webhook: ${error.response?.data?.detail || error.message}`);
    }
  }

  async listWebhooks() {
    if (!this.apiToken) {
      throw new Error('CourtListener API token required');
    }

    try {
      const response = await this.apiClient.get('/webhooks/');
      return response.data;
    } catch (error) {
      throw new Error(`Failed to list webhooks: ${error.response?.data?.detail || error.message}`);
    }
  }

  async updateWebhook(webhookId, updates) {
    if (!this.apiToken) {
      throw new Error('CourtListener API token required');
    }

    try {
      const response = await this.apiClient.patch(`/webhooks/${webhookId}/`, updates);
      return response.data;
    } catch (error) {
      throw new Error(`Failed to update webhook: ${error.response?.data?.detail || error.message}`);
    }
  }

  async deleteWebhook(webhookId) {
    if (!this.apiToken) {
      throw new Error('CourtListener API token required');
    }

    try {
      await this.apiClient.delete(`/webhooks/${webhookId}/`);
      return { success: true };
    } catch (error) {
      throw new Error(`Failed to delete webhook: ${error.response?.data?.detail || error.message}`);
    }
  }

  // Test webhook endpoint connectivity
  async testWebhookEndpoint(callbackUrl) {
    try {
      const testPayload = {
        id: 'test-' + Date.now(),
        type: 'test.ping',
        data: { message: 'Test webhook from 2d Chair' },
        timestamp: new Date().toISOString()
      };

      const response = await axios.post(callbackUrl, testPayload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 10000
      });

      return {
        success: true,
        status: response.status,
        message: 'Webhook endpoint is reachable'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        message: 'Webhook endpoint test failed'
      };
    }
  }
}

module.exports = new CourtListenerWebhookService();