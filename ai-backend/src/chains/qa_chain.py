from langchain.chains import RetrievalQA
from langchain.prompts import PromptTemplate
from langchain.schema import Document
from langchain.llms.base import LLM
from typing import Optional, List, Any
import os
import requests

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
    def __init__(self):
        self.setup_llm()
        self.setup_prompt()
    
    def setup_llm(self):
        """Initialize Ollama LLM"""
        self.llm = OllamaLLM(
            base_url=os.getenv('OLLAMA_BASE_URL', 'http://localhost:11434'),
            model=os.getenv('OLLAMA_MODEL', 'mistral'),
            temperature=float(os.getenv('OLLAMA_TEMPERATURE', '0.1'))
        )
    
    def setup_prompt(self):
        """Setup the QA prompt template"""
        self.prompt_template = PromptTemplate(
            input_variables=["context", "question", "case_info"],
            template="""You are an expert legal AI assistant helping a public defender. 
            Use the following context and case information to answer the question accurately and professionally.

            Case Information:
            {case_info}

            Context from case documents:
            {context}

            Question: {question}

            Instructions:
            1. Provide accurate, legally sound advice based on the context
            2. If you're unsure, clearly state your limitations
            3. Reference specific documents or statutes when applicable
            4. Structure your response clearly with key points
            5. Consider criminal defense strategy and client advocacy

            Answer:"""
        )
    
    def run(self, question, context="", relevant_documents=None, case_id=None):
        """Run the QA chain with given inputs"""
        try:
            # Prepare context from relevant documents
            if relevant_documents:
                context_text = "\n\n".join([
                    f"Document: {doc.metadata.get('filename', 'Unknown')}\n{doc.page_content}"
                    for doc in relevant_documents
                ])
            else:
                context_text = context
            
            # Get case information (this would query the database)
            case_info = self._get_case_info(case_id) if case_id else ""
            
            # Format the prompt
            formatted_prompt = self.prompt_template.format(
                context=context_text[:4000],  # Limit context length
                question=question,
                case_info=case_info
            )
            
            # Generate response using Ollama
            answer = self.llm._call(formatted_prompt)
            
            # Extract sources from relevant documents
            sources = []
            if relevant_documents:
                sources = [
                    {
                        'filename': doc.metadata.get('filename', 'Unknown'),
                        'doc_type': doc.metadata.get('doc_type', 'document'),
                        'relevance_score': doc.metadata.get('score', 0.0)
                    }
                    for doc in relevant_documents
                ]
            
            return {
                'answer': answer,
                'sources': sources,
                'confidence': self._calculate_confidence(answer, relevant_documents)
            }
            
        except Exception as e:
            return {
                'answer': f"I apologize, but I encountered an error processing your question: {str(e)}",
                'sources': [],
                'confidence': 0.0
            }
    
    def _get_case_info(self, case_id):
        """Get basic case information from database"""
        # This would query the database for case details
        # For now, return placeholder
        return f"Case ID: {case_id}\nRetrieving case details..."
    
    def _calculate_confidence(self, answer, relevant_documents):
        """Calculate confidence score based on available context"""
        if not relevant_documents:
            return 0.3
        
        # Simple heuristic based on number and quality of sources
        base_confidence = min(0.8, 0.3 + (len(relevant_documents) * 0.1))
        
        # Adjust based on answer length and structure
        if len(answer) > 100 and any(keyword in answer.lower() 
                                   for keyword in ['statute', 'rule', 'case law', 'precedent']):
            base_confidence += 0.1
        
        return min(1.0, base_confidence)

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