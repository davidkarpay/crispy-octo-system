const express = require('express');
const crypto = require('crypto');
const consul = require('consul');
const rateLimit = require('express-rate-limit');
const { Op } = require('sequelize');
const router = express.Router();

// Rate limiting for sharing operations
const shareLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // Limit each attorney to 20 sharing operations per window
  message: 'Too many sharing requests, please try again later'
});

class CaseSharing {
  constructor() {
    this.encryptionKey = process.env.SHARING_ENCRYPTION_KEY;
    this.attorneyId = process.env.ATTORNEY_ID;
    
    if (!this.encryptionKey) {
      throw new Error('SHARING_ENCRYPTION_KEY environment variable is required');
    }
  }

  // Encrypt case data before sharing
  encryptData(data) {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(this.encryptionKey, 'hex'), iv);
    
    let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex')
    };
  }

  // Decrypt received case data
  decryptData(encryptedData) {
    const { encrypted, iv, authTag } = encryptedData;
    const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(this.encryptionKey, 'hex'), Buffer.from(iv, 'hex'));
    
    decipher.setAuthTag(Buffer.from(authTag, 'hex'));
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return JSON.parse(decrypted);
  }

  // Generate sharing token for authentication
  generateSharingToken(caseId, targetAttorneyId) {
    const payload = {
      caseId,
      source: this.attorneyId,
      target: targetAttorneyId,
      timestamp: Date.now()
    };
    
    return crypto
      .createHmac('sha256', this.encryptionKey)
      .update(JSON.stringify(payload))
      .digest('hex');
  }

  // Verify sharing token
  verifySharingToken(token, caseId, sourceAttorneyId) {
    const payload = {
      caseId,
      source: sourceAttorneyId,
      target: this.attorneyId,
      timestamp: Date.now()
    };
    
    const expectedToken = crypto
      .createHmac('sha256', this.encryptionKey)
      .update(JSON.stringify(payload))
      .digest('hex');
    
    return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expectedToken));
  }

  // Find attorney's service in discovery
  async findAttorneyService(attorneyId) {
    try {
      const services = await consul.catalog.service.nodes('2dchair-api');
      return services.find(s => s.ServiceTags.includes(attorneyId));
    } catch (error) {
      throw new Error(`Failed to find attorney ${attorneyId} in service discovery`);
    }
  }

  // Send case data to target attorney
  async sendCaseToAttorney(caseData, targetAttorneyId, permissions) {
    const targetService = await this.findAttorneyService(targetAttorneyId);
    
    if (!targetService) {
      throw new Error(`Attorney ${targetAttorneyId} not found in practice network`);
    }

    // Encrypt case data
    const encryptedData = this.encryptData(caseData);
    
    // Generate sharing token
    const sharingToken = this.generateSharingToken(caseData.id, targetAttorneyId);

    const shareRequest = {
      caseId: caseData.id,
      sourceAttorneyId: this.attorneyId,
      permissions,
      encryptedData,
      sharingToken
    };

    // Send to target attorney's API
    const response = await fetch(
      `http://${targetService.ServiceAddress}:${targetService.ServicePort}/api/sharing/receive`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sharing-Token': sharingToken
        },
        body: JSON.stringify(shareRequest)
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to share case with ${targetAttorneyId}: ${response.statusText}`);
    }

    return await response.json();
  }
}

const caseSharing = new CaseSharing();

// Share a case with another attorney
router.post('/share', shareLimit, async (req, res) => {
  try {
    const { caseId, targetAttorneyId, permissions = ['read'] } = req.body;
    const currentAttorneyId = req.user.attorneyId;

    // Validate inputs
    if (!caseId || !targetAttorneyId) {
      return res.status(400).json({ 
        error: 'Case ID and target attorney ID are required' 
      });
    }

    if (targetAttorneyId === currentAttorneyId) {
      return res.status(400).json({ 
        error: 'Cannot share case with yourself' 
      });
    }

    // Check if VPN/sharing is enabled
    if (process.env.VPN_ENABLED !== 'true' || process.env.SHARING_ENABLED !== 'true') {
      return res.status(403).json({ 
        error: 'Case sharing is not enabled on this node' 
      });
    }

    // Get case data (implement based on your Case model)
    const caseData = await getCaseWithDetails(caseId, currentAttorneyId);
    
    if (!caseData) {
      return res.status(404).json({ error: 'Case not found' });
    }

    // Check if attorney has permission to share this case
    if (caseData.attorneyId !== currentAttorneyId) {
      return res.status(403).json({ 
        error: 'You do not have permission to share this case' 
      });
    }

    // Perform conflict check if enabled
    if (process.env.CONFLICT_CHECK_ENABLED === 'true') {
      const hasConflict = await checkForConflicts(caseData, targetAttorneyId);
      if (hasConflict) {
        return res.status(409).json({ 
          error: 'Conflict of interest detected' 
        });
      }
    }

    // Send case to target attorney
    const result = await caseSharing.sendCaseToAttorney(caseData, targetAttorneyId, permissions);

    // Record sharing in local database
    await recordCaseShare(caseId, currentAttorneyId, targetAttorneyId, permissions);

    res.json({
      success: true,
      message: `Case shared with ${targetAttorneyId}`,
      shareId: result.shareId
    });

  } catch (error) {
    console.error('Case sharing error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Receive a shared case
router.post('/receive', async (req, res) => {
  try {
    const { caseId, sourceAttorneyId, permissions, encryptedData, sharingToken } = req.body;
    const sharingTokenHeader = req.headers['x-sharing-token'];

    // Verify sharing token
    if (!caseSharing.verifySharingToken(sharingTokenHeader, caseId, sourceAttorneyId)) {
      return res.status(401).json({ error: 'Invalid sharing token' });
    }

    // Decrypt case data
    const caseData = caseSharing.decryptData(encryptedData);

    // Check for conflicts
    if (process.env.CONFLICT_CHECK_ENABLED === 'true') {
      const hasConflict = await checkForConflicts(caseData, caseSharing.attorneyId);
      if (hasConflict) {
        return res.status(409).json({ 
          error: 'Conflict of interest detected - case cannot be received' 
        });
      }
    }

    // Store shared case in local database
    const shareId = await storeSharedCase(caseData, sourceAttorneyId, permissions);

    res.json({
      success: true,
      message: 'Case received successfully',
      shareId
    });

  } catch (error) {
    console.error('Case receive error:', error);
    res.status(500).json({ error: error.message });
  }
});

// List shared cases
router.get('/shared', async (req, res) => {
  try {
    const attorneyId = req.user.attorneyId;
    
    // Get cases shared with this attorney
    const sharedCases = await getSharedCases(attorneyId);
    
    res.json({
      sharedCases: sharedCases.map(sc => ({
        caseId: sc.caseId,
        sourceAttorney: sc.sourceAttorneyId,
        permissions: sc.permissions,
        sharedAt: sc.createdAt,
        status: sc.status
      }))
    });

  } catch (error) {
    console.error('Error fetching shared cases:', error);
    res.status(500).json({ error: error.message });
  }
});

// Revoke case sharing
router.delete('/revoke/:shareId', async (req, res) => {
  try {
    const { shareId } = req.params;
    const attorneyId = req.user.attorneyId;

    // Find and revoke the share
    const revoked = await revokeCaseShare(shareId, attorneyId);
    
    if (!revoked) {
      return res.status(404).json({ error: 'Share not found or no permission to revoke' });
    }

    // Notify the recipient attorney about revocation
    await notifyShareRevocation(shareId);

    res.json({
      success: true,
      message: 'Case sharing revoked successfully'
    });

  } catch (error) {
    console.error('Error revoking case share:', error);
    res.status(500).json({ error: error.message });
  }
});

// Discovery endpoint - find practice members
router.get('/discover', async (req, res) => {
  try {
    if (process.env.VPN_ENABLED !== 'true') {
      return res.status(403).json({ 
        error: 'Discovery is not available - VPN not enabled' 
      });
    }

    const services = await consul.catalog.service.nodes('2dchair-api');
    const practiceMembers = services
      .filter(s => s.ServiceMeta.attorney_id !== caseSharing.attorneyId)
      .map(s => ({
        attorneyId: s.ServiceMeta.attorney_id,
        practiceName: s.ServiceMeta.practice_name,
        nodeId: s.ServiceMeta.node_id,
        address: s.ServiceAddress,
        status: 'online'
      }));

    res.json({
      practiceMembers,
      currentAttorney: caseSharing.attorneyId
    });

  } catch (error) {
    console.error('Discovery error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Helper functions (implement based on your database models)
async function getCaseWithDetails(caseId, attorneyId) {
  // Implement case retrieval with all related data
  // This should include case details, documents, notes, etc.
  // Make sure to only return cases the attorney has access to
  return null; // Placeholder
}

async function checkForConflicts(caseData, attorneyId) {
  // Implement conflict checking logic
  // Check client names, opposing parties, etc.
  return false; // Placeholder
}

async function recordCaseShare(caseId, sourceAttorneyId, targetAttorneyId, permissions) {
  // Record the sharing operation in database
  // Create audit trail
}

async function storeSharedCase(caseData, sourceAttorneyId, permissions) {
  // Store received case data in local database
  // Mark as shared case with appropriate permissions
  return 'share-id'; // Placeholder
}

async function getSharedCases(attorneyId) {
  // Get all cases shared with this attorney
  return []; // Placeholder
}

async function revokeCaseShare(shareId, attorneyId) {
  // Revoke case sharing - remove access
  return true; // Placeholder
}

async function notifyShareRevocation(shareId) {
  // Notify recipient about revocation
  // Send message through practice network
}

module.exports = router;