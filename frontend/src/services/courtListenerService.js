import api from './api';

class CourtListenerService {
  constructor() {
    this.baseEndpoint = '/api/courtlistener';
  }

  // Get API status and authentication info
  async getStatus() {
    try {
      const response = await api.get(`${this.baseEndpoint}/status`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Get available courts
  async getCourts() {
    try {
      const response = await api.get(`${this.baseEndpoint}/courts`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Get judges for a specific court
  async getJudges(courtId = null) {
    try {
      const params = courtId ? { court: courtId } : {};
      const response = await api.get(`${this.baseEndpoint}/judges`, { params });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Search opinions
  async searchOpinions(searchParams) {
    try {
      const response = await api.get(`${this.baseEndpoint}/opinions/search`, {
        params: this.cleanParams(searchParams)
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Get specific opinion
  async getOpinion(opinionId) {
    try {
      const response = await api.get(`${this.baseEndpoint}/opinions/${opinionId}`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Search dockets (cases)
  async searchDockets(searchParams) {
    try {
      const response = await api.get(`${this.baseEndpoint}/dockets/search`, {
        params: this.cleanParams(searchParams)
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Get specific docket
  async getDocket(docketId) {
    try {
      const response = await api.get(`${this.baseEndpoint}/dockets/${docketId}`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Search audio recordings
  async searchAudio(searchParams) {
    try {
      const response = await api.get(`${this.baseEndpoint}/audio/search`, {
        params: this.cleanParams(searchParams)
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Comprehensive search across all data types
  async comprehensiveSearch(searchParams) {
    try {
      const response = await api.get(`${this.baseEndpoint}/search/comprehensive`, {
        params: this.cleanParams(searchParams)
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Import case to local database
  async importCase(type, id, clientId = null) {
    try {
      const response = await api.post(`${this.baseEndpoint}/cases/import`, {
        type,
        id,
        clientId
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Get imported cases
  async getImportedCases() {
    try {
      const response = await api.get(`${this.baseEndpoint}/cases/imported`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Export case for AI analysis
  async exportCaseForAI(id, type) {
    try {
      const response = await api.get(`${this.baseEndpoint}/cases/${id}/export-for-ai`, {
        params: { type }
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Health check
  async healthCheck() {
    try {
      const response = await api.get(`${this.baseEndpoint}/health`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Helper method to clean parameters
  cleanParams(params) {
    const cleaned = {};
    Object.keys(params).forEach(key => {
      if (params[key] !== null && params[key] !== undefined && params[key] !== '') {
        cleaned[key] = params[key];
      }
    });
    return cleaned;
  }

  // Helper method to handle errors
  handleError(error) {
    if (error.response) {
      // Server responded with error status
      const { status, data } = error.response;
      return new Error(data.message || data.error || `HTTP ${status} error`);
    } else if (error.request) {
      // Network error
      return new Error('Network error: Unable to connect to CourtListener service');
    } else {
      // Other error
      return new Error(error.message || 'Unknown error occurred');
    }
  }

  // Helper method to format dates for API
  formatDate(date) {
    if (!date) return null;
    if (typeof date === 'string') return date;
    return date.toISOString().split('T')[0];
  }

  // Helper method to build search query
  buildSearchQuery(terms) {
    if (Array.isArray(terms)) {
      return terms.join(' AND ');
    }
    return terms;
  }

  // Get citation format for a case
  getCitationFormat(caseData) {
    if (caseData.citation) {
      return caseData.citation;
    }
    
    // Build citation from available data
    const parts = [];
    if (caseData.title) parts.push(caseData.title);
    if (caseData.caseNumber) parts.push(caseData.caseNumber);
    if (caseData.court) parts.push(`(${caseData.court})`);
    if (caseData.dateDecision || caseData.dateFiled) {
      const date = new Date(caseData.dateDecision || caseData.dateFiled);
      parts.push(date.getFullYear().toString());
    }
    
    return parts.join(', ');
  }

  // Determine case type from CourtListener data
  getCaseType(caseData) {
    if (caseData.precedentialStatus) {
      switch (caseData.precedentialStatus.toLowerCase()) {
        case 'published':
        case 'precedential':
          return 'Precedential';
        case 'unpublished':
        case 'non-precedential':
          return 'Non-Precedential';
        case 'errata':
          return 'Errata';
        case 'separate':
          return 'Separate Opinion';
        case 'in-chambers':
          return 'In Chambers';
        default:
          return 'Other';
      }
    }
    
    if (caseData.type) {
      return caseData.type;
    }
    
    return 'Unknown';
  }

  // Get court level from court identifier
  getCourtLevel(courtId) {
    if (!courtId) return 'Unknown';
    
    const levelMap = {
      'scotus': 'Supreme Court',
      'ca': 'Court of Appeals',
      'cafc': 'Court of Appeals',
      'cc': 'Court of Claims',
      'uscfc': 'Court of Federal Claims',
      'cavc': 'Court of Appeals for Veterans Claims',
      'tax': 'Tax Court',
      'bap': 'Bankruptcy Appellate Panel',
      'b': 'Bankruptcy Court',
      'd': 'District Court',
      'jpml': 'Judicial Panel on Multidistrict Litigation'
    };
    
    for (const [prefix, level] of Object.entries(levelMap)) {
      if (courtId.startsWith(prefix)) {
        return level;
      }
    }
    
    return 'Unknown';
  }

  // Extract key legal concepts from case text
  extractLegalConcepts(plainText) {
    if (!plainText) return [];
    
    const concepts = [];
    const text = plainText.toLowerCase();
    
    // Common legal concepts to identify
    const legalTerms = {
      'constitutional': ['constitutional', 'constitution', 'amendment'],
      'criminal': ['criminal', 'prosecution', 'defendant', 'guilty', 'sentence'],
      'civil': ['civil', 'plaintiff', 'damages', 'liability', 'tort'],
      'contract': ['contract', 'agreement', 'breach', 'performance'],
      'procedure': ['procedure', 'motion', 'discovery', 'evidence'],
      'jurisdiction': ['jurisdiction', 'venue', 'forum', 'standing'],
      'appeals': ['appeal', 'appellate', 'review', 'reversal', 'affirmance']
    };
    
    Object.entries(legalTerms).forEach(([category, terms]) => {
      if (terms.some(term => text.includes(term))) {
        concepts.push(category);
      }
    });
    
    return concepts;
  }
}

export default new CourtListenerService();