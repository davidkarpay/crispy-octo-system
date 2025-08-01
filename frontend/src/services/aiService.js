class AIService {
  constructor() {
    this.baseURL = process.env.NODE_ENV === 'production' 
      ? 'https://your-ai-backend.com'  // Update with actual production URL
      : 'http://localhost:5000';
  }

  async sendMessage(question, context = '', caseId = null) {
    try {
      const response = await fetch(`${this.baseURL}/qa`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question,
          context,
          case_id: caseId
        })
      });

      if (!response.ok) {
        throw new Error(`AI service error: ${response.status}`);
      }

      const data = await response.json();
      return {
        answer: data.answer,
        sources: data.sources || [],
        confidence: data.confidence || 0.8,
        contextUsed: data.context_used || 0
      };
    } catch (error) {
      console.error('AI Service Error:', error);
      return {
        answer: 'I apologize, but I encountered an error connecting to the AI service. Please ensure the AI backend is running.',
        sources: [],
        confidence: 0.0,
        contextUsed: 0
      };
    }
  }

  async performLegalResearch(query, jurisdiction = 'FL', searchType = 'statutes') {
    try {
      const response = await fetch(`${this.baseURL}/legal-research`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query,
          jurisdiction,
          type: searchType
        })
      });

      if (!response.ok) {
        throw new Error(`Legal research error: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Legal Research Error:', error);
      throw error;
    }
  }

  async analyzeCase(caseId, analysisType = 'overview') {
    try {
      const response = await fetch(`${this.baseURL}/case/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          case_id: caseId,
          type: analysisType
        })
      });

      if (!response.ok) {
        throw new Error(`Case analysis error: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Case Analysis Error:', error);
      throw error;
    }
  }

  async processDocument(file, caseId, docType = 'general') {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('case_id', caseId);
      formData.append('type', docType);

      const response = await fetch(`${this.baseURL}/document/process`, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error(`Document processing error: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Document Processing Error:', error);
      throw error;
    }
  }

  async generateMotion(motionType, caseId, args = [], templateId = null) {
    try {
      const response = await fetch(`${this.baseURL}/motion/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: motionType,
          case_id: caseId,
          arguments: args,
          template_id: templateId
        })
      });

      if (!response.ok) {
        throw new Error(`Motion generation error: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Motion Generation Error:', error);
      throw error;
    }
  }

  async checkHealth() {
    try {
      const response = await fetch(`${this.baseURL}/health`);
      return response.ok;
    } catch (error) {
      return false;
    }
  }
}

export default new AIService();