const axios = require('axios');
const { Op } = require('sequelize');

class CourtListenerService {
  constructor() {
    this.baseURL = 'https://www.courtlistener.com/api/rest/v3';
    this.apiClient = axios.create({
      baseURL: this.baseURL,
      timeout: 30000,
      headers: {
        'User-Agent': '2dChair-Legal-Assistant/1.0',
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      }
    });

    // API token from environment (user needs to provide their own)
    this.apiToken = process.env.COURTLISTENER_API_TOKEN;
    if (this.apiToken) {
      this.apiClient.defaults.headers.common['Authorization'] = `Token ${this.apiToken}`;
    }

    // Rate limiting
    this.requestQueue = [];
    this.isProcessingQueue = false;
    this.rateLimitDelay = 1000; // 1 second between requests for free tier
  }

  // Rate-limited request wrapper
  async makeRequest(endpoint, params = {}) {
    return new Promise((resolve, reject) => {
      this.requestQueue.push({ endpoint, params, resolve, reject });
      this.processQueue();
    });
  }

  async processQueue() {
    if (this.isProcessingQueue || this.requestQueue.length === 0) return;
    
    this.isProcessingQueue = true;
    
    while (this.requestQueue.length > 0) {
      const { endpoint, params, resolve, reject } = this.requestQueue.shift();
      
      try {
        const response = await this.apiClient.get(endpoint, { params });
        resolve(response.data);
      } catch (error) {
        reject(this.handleAPIError(error));
      }
      
      // Rate limiting delay
      if (this.requestQueue.length > 0) {
        await new Promise(resolve => setTimeout(resolve, this.rateLimitDelay));
      }
    }
    
    this.isProcessingQueue = false;
  }

  handleAPIError(error) {
    if (error.response) {
      const { status, data } = error.response;
      
      switch (status) {
        case 401:
          return new Error('CourtListener API authentication failed. Check your API token.');
        case 403:
          return new Error('CourtListener API access forbidden. Check your permissions.');
        case 429:
          return new Error('CourtListener API rate limit exceeded. Please wait before making more requests.');
        case 404:
          return new Error('Requested resource not found on CourtListener.');
        default:
          return new Error(`CourtListener API error (${status}): ${data?.detail || error.message}`);
      }
    }
    
    return new Error(`CourtListener API request failed: ${error.message}`);
  }

  // Search for opinions
  async searchOpinions(searchParams) {
    const {
      query,
      court,
      judge,
      dateAfter,
      dateBefore,
      caseType,
      precedentialStatus,
      page = 1,
      pageSize = 20
    } = searchParams;

    const params = {
      q: query,
      court: court,
      judge: judge,
      filed_after: dateAfter,
      filed_before: dateBefore,
      type: caseType,
      precedential_status: precedentialStatus,
      page: page,
      page_size: Math.min(pageSize, 100) // API limit
    };

    // Remove undefined params
    Object.keys(params).forEach(key => {
      if (params[key] === undefined) delete params[key];
    });

    try {
      const data = await this.makeRequest('/opinions/', params);
      
      return {
        count: data.count,
        next: data.next,
        previous: data.previous,
        results: data.results.map(opinion => this.formatOpinion(opinion))
      };
    } catch (error) {
      throw error;
    }
  }

  // Get specific opinion by ID
  async getOpinion(opinionId) {
    try {
      const data = await this.makeRequest(`/opinions/${opinionId}/`);
      return this.formatOpinion(data);
    } catch (error) {
      throw error;
    }
  }

  // Search for dockets (cases)
  async searchDockets(searchParams) {
    const {
      query,
      court,
      dateAfter,
      dateBefore,
      caseNumber,
      nature,
      page = 1,
      pageSize = 20
    } = searchParams;

    const params = {
      q: query,
      court: court,
      date_filed_after: dateAfter,
      date_filed_before: dateBefore,
      docket_number: caseNumber,
      nature_of_suit: nature,
      page: page,
      page_size: Math.min(pageSize, 100)
    };

    Object.keys(params).forEach(key => {
      if (params[key] === undefined) delete params[key];
    });

    try {
      const data = await this.makeRequest('/dockets/', params);
      
      return {
        count: data.count,
        next: data.next,
        previous: data.previous,
        results: data.results.map(docket => this.formatDocket(docket))
      };
    } catch (error) {
      throw error;
    }
  }

  // Get specific docket by ID
  async getDocket(docketId) {
    try {
      const data = await this.makeRequest(`/dockets/${docketId}/`);
      return this.formatDocket(data);
    } catch (error) {
      throw error;
    }
  }

  // Search for audio recordings
  async searchAudio(searchParams) {
    const {
      query,
      court,
      dateAfter,
      dateBefore,
      page = 1,
      pageSize = 20
    } = searchParams;

    const params = {
      q: query,
      court: court,
      date_argued_after: dateAfter,
      date_argued_before: dateBefore,
      page: page,
      page_size: Math.min(pageSize, 100)
    };

    Object.keys(params).forEach(key => {
      if (params[key] === undefined) delete params[key];
    });

    try {
      const data = await this.makeRequest('/audio/', params);
      
      return {
        count: data.count,
        next: data.next,
        previous: data.previous,
        results: data.results.map(audio => this.formatAudio(audio))
      };
    } catch (error) {
      throw error;
    }
  }

  // Get courts list
  async getCourts() {
    try {
      const data = await this.makeRequest('/courts/');
      return data.results.map(court => ({
        id: court.id,
        name: court.full_name,
        shortName: court.short_name,
        jurisdiction: court.jurisdiction,
        level: court.level,
        position: court.position
      }));
    } catch (error) {
      throw error;
    }
  }

  // Get judges list for a court
  async getJudges(courtId) {
    try {
      const params = courtId ? { court: courtId } : {};
      const data = await this.makeRequest('/people/', params);
      
      return data.results
        .filter(person => person.positions && person.positions.length > 0)
        .map(judge => ({
          id: judge.id,
          name: judge.name_full,
          nameFirst: judge.name_first,
          nameLast: judge.name_last,
          positions: judge.positions.map(pos => ({
            court: pos.court,
            title: pos.position_type,
            dateStart: pos.date_start,
            dateEnd: pos.date_termination
          }))
        }));
    } catch (error) {
      throw error;
    }
  }

  // Format opinion data
  formatOpinion(opinion) {
    return {
      id: opinion.id,
      title: opinion.case_name,
      caseNumber: opinion.docket?.docket_number,
      court: opinion.cluster?.court,
      dateDecision: opinion.cluster?.date_filed,
      dateArgued: opinion.cluster?.date_argued,
      judge: opinion.author?.name_full,
      precedentialStatus: opinion.cluster?.precedential_status,
      citation: opinion.cluster?.citation_string,
      summary: opinion.cluster?.syllabus,
      plainText: opinion.plain_text,
      htmlContent: opinion.html_with_citations,
      downloadUrl: opinion.download_url,
      type: opinion.type,
      pageCount: opinion.page_count,
      cluster: opinion.cluster,
      docket: opinion.docket
    };
  }

  // Format docket data
  formatDocket(docket) {
    return {
      id: docket.id,
      caseNumber: docket.docket_number,
      caseName: docket.case_name,
      court: docket.court,
      dateFiled: docket.date_filed,
      dateTerminated: docket.date_terminated,
      dateLastFiling: docket.date_last_filing,
      cause: docket.cause,
      nature: docket.nature_of_suit,
      jury: docket.jury_demand,
      assignedJudge: docket.assigned_to?.name_full,
      referredJudge: docket.referred_to?.name_full,
      parties: docket.parties?.map(party => ({
        name: party.name,
        type: party.party_type,
        attorneys: party.attorneys?.map(attorney => ({
          name: attorney.name,
          contact: attorney.contact_raw
        }))
      })),
      docketEntries: docket.docket_entries?.map(entry => ({
        id: entry.id,
        entryNumber: entry.entry_number,
        date: entry.date_filed,
        description: entry.description,
        documents: entry.recap_documents?.map(doc => ({
          id: doc.id,
          description: doc.description,
          documentType: doc.document_type,
          filesize: doc.file_size,
          pageCount: doc.page_count,
          downloadUrl: doc.filepath_local
        }))
      }))
    };
  }

  // Format audio data
  formatAudio(audio) {
    return {
      id: audio.id,
      title: audio.case_name,
      court: audio.docket?.court,
      dateArgued: audio.date_argued,
      judge: audio.judges?.map(j => j.name_full).join(', '),
      duration: audio.duration,
      downloadUrl: audio.download_url,
      localPath: audio.local_path_mp3,
      docket: audio.docket,
      panel: audio.panel?.map(p => p.name_full)
    };
  }

  // Advanced search combining multiple data types
  async comprehensiveSearch(searchParams) {
    const {
      query,
      court,
      dateAfter,
      dateBefore,
      includeOpinions = true,
      includeDockets = true,
      includeAudio = false,
      limit = 10
    } = searchParams;

    const baseParams = {
      query,
      court,
      dateAfter,
      dateBefore,
      pageSize: limit
    };

    const results = {
      opinions: [],
      dockets: [],
      audio: [],
      summary: {
        totalResults: 0,
        opinionCount: 0,
        docketCount: 0,
        audioCount: 0
      }
    };

    try {
      const promises = [];

      if (includeOpinions) {
        promises.push(
          this.searchOpinions(baseParams)
            .then(data => {
              results.opinions = data.results;
              results.summary.opinionCount = data.count;
            })
            .catch(err => console.error('Opinion search failed:', err))
        );
      }

      if (includeDockets) {
        promises.push(
          this.searchDockets(baseParams)
            .then(data => {
              results.dockets = data.results;
              results.summary.docketCount = data.count;
            })
            .catch(err => console.error('Docket search failed:', err))
        );
      }

      if (includeAudio) {
        promises.push(
          this.searchAudio(baseParams)
            .then(data => {
              results.audio = data.results;
              results.summary.audioCount = data.count;
            })
            .catch(err => console.error('Audio search failed:', err))
        );
      }

      await Promise.all(promises);

      results.summary.totalResults = 
        results.summary.opinionCount + 
        results.summary.docketCount + 
        results.summary.audioCount;

      return results;
    } catch (error) {
      throw error;
    }
  }

  // Get API status and user info
  async getAPIStatus() {
    try {
      if (!this.apiToken) {
        return {
          authenticated: false,
          message: 'No API token provided. Some features may be limited.',
          rateLimits: {
            anonymous: '100 requests/hour',
            authenticated: '5000 requests/hour'
          }
        };
      }

      // Try to fetch user profile to verify authentication
      const data = await this.makeRequest('/users/');
      
      return {
        authenticated: true,
        user: data.results[0],
        rateLimits: {
          current: data.results[0]?.rate_limit || 'Unknown',
          remaining: data.results[0]?.rate_limit_remaining || 'Unknown'
        }
      };
    } catch (error) {
      return {
        authenticated: false,
        error: error.message,
        rateLimits: {
          anonymous: '100 requests/hour',
          authenticated: '5000 requests/hour'
        }
      };
    }
  }
}

module.exports = new CourtListenerService();