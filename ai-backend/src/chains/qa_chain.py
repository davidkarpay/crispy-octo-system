from langchain.chains import RetrievalQA
from langchain.prompts import PromptTemplate
from langchain.schema import Document
from langchain.llms.base import LLM
from typing import Optional, List, Any, Dict
from datetime import datetime
import os
import requests
import logging

# Local imports
try:
    from ..utils.enhanced_vector_store import LegalRAGPipeline
    from ..tools.legal_research import LegalResearchTool
except ImportError:
    # Fallback for direct imports
    import sys
    sys.path.append('..')
    from utils.enhanced_vector_store import LegalRAGPipeline
    from tools.legal_research import LegalResearchTool

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class OllamaLLM(LLM):
    """Custom LangChain LLM wrapper for Ollama"""
    
    base_url: str
    model: str
    temperature: float = 0.1
    
    def __init__(self, base_url: str = "http://localhost:11434", model: str = "mistral", temperature: float = 0.1):
        super().__init__()
        self.base_url = base_url
        self.model = model
        self.temperature = temperature
    
    @property
    def _llm_type(self) -> str:
        return "ollama"
    
    def _call(self, prompt: str, stop: Optional[List[str]] = None) -> str:
        """Call Ollama API with the prompt"""
        try:
            response = requests.post(
                f"{self.base_url}/api/generate",
                json={
                    "model": self.model,
                    "prompt": prompt,
                    "stream": False,
                    "options": {
                        "temperature": self.temperature
                    }
                },
                timeout=60  # 60 second timeout for longer responses
            )
            if response.status_code == 200:
                return response.json()['response']
            else:
                return f"Error: Ollama returned status code {response.status_code}"
        except requests.exceptions.ConnectionError:
            return "Error: Unable to connect to Ollama. Please ensure Ollama is running locally."
        except Exception as e:
            return f"Error: {str(e)}"

class QAChain:
    """Enhanced Legal Question-Answering chain with RAG and research integration."""
    
    def __init__(self):
        self.setup_llm()
        self.setup_prompts()
        
        # Initialize enhanced components
        try:
            self.rag_pipeline = LegalRAGPipeline()
            self.legal_research = LegalResearchTool()
            logger.info("Enhanced RAG pipeline and legal research initialized")
        except Exception as e:
            logger.warning(f"Enhanced components not available: {e}")
            self.rag_pipeline = None
            self.legal_research = None
    
    def setup_llm(self):
        """Initialize Ollama LLM"""
        self.llm = OllamaLLM(
            base_url=os.getenv('OLLAMA_BASE_URL', 'http://localhost:11434'),
            model=os.getenv('OLLAMA_MODEL', 'mistral'),
            temperature=float(os.getenv('OLLAMA_TEMPERATURE', '0.1'))
        )
    
    def setup_prompts(self):
        """Setup enhanced prompt templates"""
        # Main QA prompt
        self.prompt_template = PromptTemplate(
            input_variables=["context", "question", "case_info", "legal_sources"],
            template="""You are an expert legal AI assistant for criminal defense attorneys. 
            You must provide accurate, helpful legal analysis while maintaining attorney-client privilege and ethical standards.

            QUESTION: {question}

            CASE INFORMATION:
            {case_info}

            RELEVANT CASE DOCUMENTS:
            {context}

            LEGAL RESEARCH SOURCES:
            {legal_sources}

            INSTRUCTIONS:
            1. Analyze the question in the context of criminal defense law
            2. Use the provided case documents and legal sources to support your answer
            3. Cite specific statutes, cases, or rules when applicable
            4. Flag any potential ethical concerns or attorney-client privilege issues
            5. Provide practical guidance for defense strategy when appropriate
            6. If you don't have sufficient information, clearly state limitations

            ETHICAL GUIDELINES:
            - Maintain attorney-client confidentiality
            - Provide accurate legal information, not legal advice
            - Flag constitutional issues and procedural concerns
            - Suggest consultation with supervising attorney for complex matters

            ANSWER:"""
        )
        
        # Motion generation prompt
        self.motion_prompt = PromptTemplate(
            input_variables=["motion_type", "case_facts", "legal_basis", "arguments"],
            template="""You are drafting a legal motion for a criminal defense case in Florida.

            MOTION TYPE: {motion_type}

            CASE FACTS:
            {case_facts}

            LEGAL BASIS:
            {legal_basis}

            ARGUMENTS:
            {arguments}

            Generate a professional legal motion following Florida court rules and criminal procedure. Include:
            1. Proper caption and style
            2. Clear statement of relief sought
            3. Factual background
            4. Legal argument with citations
            5. Conclusion and prayer for relief

            MOTION:"""
        )
    
    def run(self, question: str, context: str = "", relevant_documents: List[Document] = None, 
            case_id: str = None) -> Dict[str, Any]:
        """Enhanced QA chain with RAG and legal research integration."""
        try:
            # Get case-specific context if case_id provided and RAG available
            case_context = ""
            if case_id and self.rag_pipeline:
                case_docs = self.rag_pipeline.legal_similarity_search(
                    query=question,
                    case_id=case_id,
                    k=5
                )
                case_context = "\n\n".join([doc.page_content for doc in case_docs[:3]])
            
            # Prepare context from relevant documents
            if relevant_documents:
                context_text = "\n\n".join([
                    f"Document: {doc.metadata.get('filename', 'Unknown')}\n{doc.page_content}"
                    for doc in relevant_documents
                ])
            else:
                context_text = context
            
            # Combine contexts
            all_context = context_text
            if case_context:
                all_context += "\n\n--- Case Context ---\n" + case_context
            
            # Get legal research context
            legal_sources = self._get_legal_research_context(question)
            
            # Get case information
            case_info = self._get_case_info(case_id) if case_id else "No specific case context available."
            
            # Format the enhanced prompt
            formatted_prompt = self.prompt_template.format(
                context=all_context[:4000],  # Limit context length
                question=question,
                case_info=case_info,
                legal_sources=legal_sources
            )
            
            # Generate response using Ollama
            answer = self.llm._call(formatted_prompt)
            
            # Extract and format sources
            sources = self._extract_sources(relevant_documents, legal_sources)
            
            return {
                'answer': answer,
                'sources': sources,
                'confidence': self._calculate_confidence(answer, sources),
                'case_id': case_id,
                'timestamp': datetime.now().isoformat()
            }
            
        except Exception as e:
            logger.error(f"QA Chain error: {e}")
            return {
                'error': f"QA processing failed: {str(e)}",
                'answer': f"I apologize, but I encountered an error processing your question: {str(e)}",
                'sources': [],
                'confidence': 0.0
            }
    
    def _get_case_info(self, case_id):
        """Get basic case information from database"""
        # This would query the database for case details
        # For now, return placeholder
        return f"Case ID: {case_id}\nRetrieving case details..."
    
    def _get_legal_research_context(self, question: str) -> str:
        """Get relevant legal research for the question."""
        if not self.legal_research:
            return "Legal research unavailable."
        
        try:
            # Determine search type based on question content
            search_type = "general"
            if any(term in question.lower() for term in ["statute", "law", "section"]):
                search_type = "statutes"
            elif any(term in question.lower() for term in ["case", "precedent", "ruling"]):
                search_type = "case_law"
            elif any(term in question.lower() for term in ["rule", "procedure"]):
                search_type = "rules"
            
            # Perform legal research
            research_results = self.legal_research.search(
                query=question,
                jurisdiction="FL",
                search_type=search_type
            )
            
            # Format research results
            if research_results and not any(r.get('error') for r in research_results):
                formatted_sources = []
                for result in research_results[:5]:  # Top 5 results
                    source_text = f"- {result.get('title', 'Unknown')}"
                    if result.get('citation'):
                        source_text += f" ({result['citation']})"
                    if result.get('summary'):
                        source_text += f": {result['summary'][:200]}..."
                    formatted_sources.append(source_text)
                
                return "\n".join(formatted_sources)
            else:
                return "No specific legal sources found for this query."
                
        except Exception as e:
            logger.warning(f"Legal research context error: {e}")
            return "Legal research unavailable."
    
    def _extract_sources(self, documents: List[Document] = None, 
                        legal_sources: str = "") -> List[Dict[str, str]]:
        """Extract and format sources for citation."""
        sources = []
        
        # Add document sources
        if documents:
            for doc in documents:
                source = {
                    'type': 'document',
                    'title': doc.metadata.get('filename', 'Case Document'),
                    'content_preview': doc.page_content[:150] + "...",
                    'case_id': doc.metadata.get('case_id'),
                    'doc_type': doc.metadata.get('doc_type', 'general')
                }
                sources.append(source)
        
        # Add legal research sources
        if legal_sources and legal_sources != "No specific legal sources found for this query.":
            sources.append({
                'type': 'legal_research',
                'title': 'Legal Research Results',
                'content_preview': legal_sources[:200] + "...",
                'source': 'legal_databases'
            })
        
        return sources
    
    def _calculate_confidence(self, answer: str, sources: List[Dict]) -> float:
        """Calculate confidence score based on answer quality and sources."""
        confidence = 0.5  # Base confidence
        
        # Increase confidence based on sources
        if sources:
            confidence += min(0.3, len(sources) * 0.1)
        
        # Increase confidence based on answer characteristics
        if any(indicator in answer.lower() for indicator in 
               ["florida statute", "case law", "court held", "rule", "section"]):
            confidence += 0.1
        
        # Decrease confidence for uncertainty indicators
        if any(indicator in answer.lower() for indicator in 
               ["unclear", "uncertain", "may need", "consult", "cannot determine"]):
            confidence -= 0.2
        
        return max(0.1, min(1.0, confidence))
    
    def generate_motion(self, motion_type: str, case_facts: str, 
                       legal_arguments: List[str], case_id: str = None) -> Dict[str, Any]:
        """Generate a legal motion using case context and legal research."""
        
        try:
            # Get case-specific documents
            case_context = ""
            if case_id and self.rag_pipeline:
                case_docs = self.rag_pipeline.legal_similarity_search(
                    query=f"{motion_type} motion",
                    case_id=case_id,
                    k=3
                )
                case_context = "\n".join([doc.page_content for doc in case_docs])
            
            # Research legal basis for the motion
            legal_basis = self._research_motion_basis(motion_type)
            
            # Format arguments
            formatted_arguments = "\n".join([f"- {arg}" for arg in legal_arguments])
            
            # Generate motion
            formatted_prompt = self.motion_prompt.format(
                motion_type=motion_type,
                case_facts=case_facts + "\n\n" + case_context,
                legal_basis=legal_basis,
                arguments=formatted_arguments
            )
            
            motion_text = self.llm._call(formatted_prompt)
            
            return {
                'motion_text': motion_text,
                'motion_type': motion_type,
                'case_id': case_id,
                'legal_basis': legal_basis,
                'generated_at': datetime.now().isoformat()
            }
            
        except Exception as e:
            logger.error(f"Motion generation error: {e}")
            return {
                'error': f"Motion generation failed: {str(e)}",
                'motion_text': "Motion generation failed. Please try again or draft manually.",
                'motion_type': motion_type
            }
    
    def _research_motion_basis(self, motion_type: str) -> str:
        """Research legal basis for specific motion types."""
        
        if not self.legal_research:
            return "Standard criminal procedure rules apply."
        
        motion_queries = {
            'suppress': 'motion to suppress evidence fourth amendment',
            'dismiss': 'motion to dismiss charges insufficient evidence',
            'continuance': 'motion for continuance criminal procedure',
            'discovery': 'motion to compel discovery criminal',
            'bail': 'motion for bail reduction pretrial detention',
            'severance': 'motion to sever charges separate trial'
        }
        
        # Get appropriate query for motion type
        query_key = next((key for key in motion_queries.keys() 
                         if key in motion_type.lower()), 'general motion')
        query = motion_queries.get(query_key, f'{motion_type} motion criminal law')
        
        # Research legal basis
        try:
            research_results = self.legal_research.search(
                query=query,
                jurisdiction="FL",
                search_type="general"
            )
            
            if research_results and not any(r.get('error') for r in research_results):
                legal_basis = []
                for result in research_results[:3]:
                    if result.get('title') and result.get('citation'):
                        legal_basis.append(f"{result['title']} - {result['citation']}")
                    elif result.get('title'):
                        legal_basis.append(result['title'])
                
                return "\n".join(legal_basis) if legal_basis else "Standard criminal procedure rules apply."
        except:
            pass
        
        return "Standard criminal procedure rules apply."
    
    def is_healthy(self) -> bool:
        """Check if QA chain components are healthy."""
        try:
            # Test LLM connection
            test_response = self.llm._call("Test")
            
            # Test RAG pipeline if available
            rag_healthy = self.rag_pipeline.is_healthy() if self.rag_pipeline else True
            
            # Test legal research if available
            research_healthy = self.legal_research.is_available() if self.legal_research else True
            
            return bool(test_response and rag_healthy and research_healthy)
            
        except:
            return False

class LegalAnalysisChain:
    """Specialized chain for legal document analysis"""
    
    def __init__(self):
        self.qa_chain = QAChain()
    
    def analyze_charges(self, charges, case_documents):
        """Analyze criminal charges and suggest defense strategies"""
        question = f"""
        Analyze these criminal charges and provide defense strategy recommendations:
        {charges}
        
        Please provide:
        1. Elements that prosecution must prove for each charge
        2. Potential defense strategies
        3. Relevant statutes and case law
        4. Possible plea considerations
        """
        
        return self.qa_chain.run(
            question=question,
            relevant_documents=case_documents
        )
    
    def analyze_evidence(self, evidence_list, case_documents):
        """Analyze evidence and suggest challenges"""
        question = f"""
        Review this evidence list and identify potential challenges:
        {evidence_list}
        
        Please analyze:
        1. Admissibility issues
        2. Chain of custody concerns
        3. Constitutional challenges (4th, 5th, 6th Amendment)
        4. Motions to suppress possibilities
        """
        
        return self.qa_chain.run(
            question=question,
            relevant_documents=case_documents
        )