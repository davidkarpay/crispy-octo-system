import axios from 'axios';

class OpenWebUIService {
  constructor() {
    this.baseURL = process.env.NODE_ENV === 'production' 
      ? process.env.VITE_API_BRIDGE_URL || 'https://your-api-bridge.com'
      : 'http://localhost:3001';
    
    this.token = localStorage.getItem('openwebui_token');
    
    // Create axios instance with default config
    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: 60000, // 60 seconds
      headers: {
        'Content-Type': 'application/json'
      }
    });

    // Add request interceptor to include auth token
    this.client.interceptors.request.use(
      (config) => {
        if (this.token) {
          config.headers.Authorization = `Bearer ${this.token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Add response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          this.clearToken();
          // Could redirect to login or show auth modal
        }
        return Promise.reject(error);
      }
    );
  }

  /**
   * Send a message to the AI assistant
   * @param {string} message - The user's message
   * @param {string} context - Additional context for the AI
   * @param {string} caseId - Optional case ID for context
   * @param {Object} options - Additional options (model, temperature, etc.)
   * @returns {Promise<Object>} AI response
   */
  async sendMessage(message, context = '', caseId = null, options = {}) {
    try {
      const {
        model = 'mistral',
        temperature = 0.1,
        maxTokens = 2000,
        stream = false
      } = options;

      // Build messages array
      const messages = [];

      // Add system prompt with legal context
      const systemPrompt = this.buildSystemPrompt(context, caseId);
      if (systemPrompt) {
        messages.push({
          role: 'system',
          content: systemPrompt
        });
      }

      // Add user message
      messages.push({
        role: 'user',
        content: message
      });

      const response = await this.client.post('/api/chat/completions', {
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream
      });

      if (response.data.choices && response.data.choices.length > 0) {
        return {
          answer: response.data.choices[0].message.content,
          confidence: this.calculateConfidence(response.data),
          sources: this.extractSources(response.data),
          usage: response.data.usage || {}
        };
      } else {
        throw new Error('No response generated');
      }
    } catch (error) {
      console.error('Open WebUI Error:', error);
      
      if (error.code === 'ECONNREFUSED') {
        return {
          answer: 'I apologize, but the AI service is currently unavailable. Please ensure the API bridge is running.',
          confidence: 0.0,
          sources: [],
          error: 'SERVICE_UNAVAILABLE'
        };
      }

      return {
        answer: error.response?.data?.message || 'I encountered an error while processing your request. Please try again.',
        confidence: 0.0,
        sources: [],
        error: error.response?.data?.error || 'UNKNOWN_ERROR'
      };
    }
  }

  /**
   * Upload documents for analysis
   * @param {File[]} files - Files to upload
   * @param {string} caseId - Case ID to associate files with
   * @returns {Promise<Object>} Upload results
   */
  async uploadDocuments(files, caseId) {
    try {
      if (!files || files.length === 0) {
        throw new Error('No files selected for upload');
      }

      const formData = new FormData();
      
      // Add files to form data
      files.forEach((file, index) => {
        formData.append('files', file);
      });

      // Add case ID if provided
      if (caseId) {
        formData.append('caseId', caseId);
      }

      const response = await this.client.post('/api/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        },
        timeout: 120000 // 2 minutes for large files
      });

      return response.data;
    } catch (error) {
      console.error('Upload Error:', error);
      throw new Error(error.response?.data?.message || 'Upload failed');
    }
  }

  /**
   * Get available AI models
   * @returns {Promise<Array>} List of available models
   */
  async getAvailableModels() {
    try {
      const response = await this.client.get('/api/models');
      return response.data.data || response.data || [];
    } catch (error) {
      console.error('Models fetch error:', error);
      return [{ id: 'mistral', name: 'Mistral' }]; // Fallback
    }
  }

  /**
   * Get user information
   * @returns {Promise<Object>} User info
   */
  async getUserInfo() {
    try {
      const response = await this.client.get('/api/user');
      return response.data;
    } catch (error) {
      console.error('User info error:', error);
      return null;
    }
  }

  /**
   * Analyze legal charges
   * @param {Array} charges - List of charges
   * @param {Array} caseDocuments - Associated case documents
   * @param {string} caseId - Case ID
   * @returns {Promise<Object>} Analysis result
   */
  async analyzeCharges(charges, caseDocuments = [], caseId = null) {
    const chargesText = Array.isArray(charges) ? charges.join(', ') : charges;
    
    const message = `
    Please analyze these criminal charges and provide defense strategy recommendations:
    
    Charges: ${chargesText}
    
    Please provide:
    1. Elements that prosecution must prove for each charge
    2. Potential defense strategies
    3. Relevant statutes and case law to research
    4. Possible plea considerations
    5. Constitutional challenges to consider
    `;

    const context = `Criminal defense case analysis. Case documents available: ${caseDocuments.length}`;
    
    return this.sendMessage(message, context, caseId);
  }

  /**
   * Analyze evidence for potential challenges
   * @param {Array} evidenceList - List of evidence items
   * @param {Array} caseDocuments - Associated case documents
   * @param {string} caseId - Case ID
   * @returns {Promise<Object>} Analysis result
   */
  async analyzeEvidence(evidenceList, caseDocuments = [], caseId = null) {
    const evidenceText = Array.isArray(evidenceList) 
      ? evidenceList.map((item, index) => `${index + 1}. ${item}`).join('\n')
      : evidenceList;
    
    const message = `
    Please review this evidence list and identify potential challenges:
    
    Evidence:
    ${evidenceText}
    
    Please analyze:
    1. Admissibility issues under Federal Rules of Evidence
    2. Chain of custody concerns
    3. Constitutional challenges (4th, 5th, 6th Amendment)
    4. Motions to suppress possibilities
    5. Authentication requirements
    6. Hearsay concerns
    `;

    const context = `Evidence analysis for criminal defense. Case documents available: ${caseDocuments.length}`;
    
    return this.sendMessage(message, context, caseId);
  }

  /**
   * Build system prompt with legal context
   * @private
   */
  buildSystemPrompt(context, caseId) {
    let prompt = `You are an expert legal AI assistant specializing in criminal defense for public defenders. 

    Your role is to provide accurate, professional legal guidance while being mindful of:
    - Client confidentiality and attorney-client privilege
    - Ethical considerations in criminal defense practice
    - Constitutional rights and due process protections
    - Evidence rules and procedural requirements
    - Case law and statutory interpretation
    
    Always:
    - Cite relevant statutes, rules, and case law when possible
    - Remind users to verify advice with current law and local court rules
    - Consider both state and federal jurisdiction issues
    - Focus on protecting client rights and building strong defenses
    - Suggest specific motions, objections, or strategies when appropriate
    
    IMPORTANT: Your advice should always be verified by the attorney with current law, local court rules, and ethical guidelines.`;

    if (context) {
      prompt += `\n\nCase Context: ${context}`;
    }

    if (caseId) {
      prompt += `\n\nCase ID: ${caseId}`;
    }

    return prompt;
  }

  /**
   * Calculate confidence score based on response
   * @private
   */
  calculateConfidence(responseData) {
    // Simple heuristic - could be enhanced based on API response
    if (responseData.usage?.total_tokens > 500) {
      return 0.8;
    } else if (responseData.usage?.total_tokens > 200) {
      return 0.6;
    } else {
      return 0.4;
    }
  }

  /**
   * Extract sources from response (if available)
   * @private
   */
  extractSources(responseData) {
    // Open WebUI might provide source information in the future
    // For now, return empty array
    return [];
  }

  /**
   * Set authentication token
   * @param {string} token - JWT token
   */
  setToken(token) {
    this.token = token;
    localStorage.setItem('openwebui_token', token);
  }

  /**
   * Clear authentication token
   */
  clearToken() {
    this.token = null;
    localStorage.removeItem('openwebui_token');
  }

  /**
   * Check if service is available
   * @returns {Promise<boolean>} Service availability
   */
  async isAvailable() {
    try {
      const response = await this.client.get('/health');
      return response.status === 200;
    } catch (error) {
      return false;
    }
  }
}

// Create and export singleton instance
const openWebUIService = new OpenWebUIService();
export default openWebUIService;