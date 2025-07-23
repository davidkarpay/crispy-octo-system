import pytest
import requests
from unittest.mock import Mock, patch, MagicMock
from langchain.schema import Document
from src.chains.qa_chain import QAChain, LegalAnalysisChain, OllamaLLM

class TestQAChain:
    """Test the QA chain functionality."""
    
    @pytest.fixture
    def qa_chain(self, mock_ollama_response):
        """Create a QA chain instance for testing."""
        return QAChain()
    
    def test_qa_chain_initialization_ollama(self, mock_ollama_response):
        """Test QA chain initialization with Ollama."""
        qa_chain = QAChain()
        assert qa_chain.llm is not None
        assert isinstance(qa_chain.llm, OllamaLLM)
        assert qa_chain.prompt_template is not None

    def test_ollama_llm_creation(self, mock_ollama_response):
        """Test Ollama LLM wrapper creation."""
        qa_chain = QAChain()
        
        # Test the Ollama LLM call
        response = qa_chain.llm._call("Test prompt")
        assert response == 'This is a mock response from the local LLM model.'

    def test_ollama_llm_error_handling(self):
        """Test Ollama LLM error handling."""
        with patch('requests.post') as mock_post:
            mock_post.return_value.status_code = 500
            
            qa_chain = QAChain()
            response = qa_chain.llm._call("Test prompt")
            assert "Error: Ollama returned status code 500" in response

    def test_ollama_llm_connection_error(self):
        """Test Ollama LLM connection error handling."""
        with patch('requests.post') as mock_post:
            mock_post.side_effect = requests.exceptions.ConnectionError("Connection failed")
            
            qa_chain = QAChain()
            response = qa_chain.llm._call("Test prompt")
            assert "Error: Unable to connect to Ollama" in response

    def test_ollama_llm_generic_error(self):
        """Test Ollama LLM generic error handling."""
        with patch('requests.post') as mock_post:
            mock_post.side_effect = Exception("Generic error")
            
            qa_chain = QAChain()
            response = qa_chain.llm._call("Test prompt")
            assert "Error: Generic error" in response

    def test_ollama_environment_config(self):
        """Test Ollama configuration from environment variables."""
        with patch.dict('os.environ', {
            'OLLAMA_BASE_URL': 'http://custom:11434',
            'OLLAMA_MODEL': 'llama2',
            'OLLAMA_TEMPERATURE': '0.5'
        }):
            qa_chain = QAChain()
            assert qa_chain.llm.base_url == 'http://custom:11434'
            assert qa_chain.llm.model == 'llama2'
            assert qa_chain.llm.temperature == 0.5

    def test_prompt_template_setup(self, qa_chain):
        """Test that prompt template is properly configured."""
        template = qa_chain.prompt_template
        assert 'context' in template.input_variables
        assert 'question' in template.input_variables
        assert 'case_info' in template.input_variables
        assert 'legal' in template.template.lower()
        assert 'defense' in template.template.lower()

    def test_run_with_documents(self, qa_chain):
        """Test QA chain run with relevant documents."""
        documents = [
            Document(
                page_content="Florida Statute 812.014 defines theft...",
                metadata={'filename': 'statute_812.pdf', 'doc_type': 'statute'}
            ),
            Document(
                page_content="Case precedent shows that...",
                metadata={'filename': 'case_law.pdf', 'doc_type': 'case_law'}
            )
        ]
        
        result = qa_chain.run(
            question="What are the elements of theft?",
            context="Criminal defense case",
            relevant_documents=documents,
            case_id="1"
        )
        
        assert 'answer' in result
        assert 'sources' in result
        assert 'confidence' in result
        assert len(result['sources']) == 2
        assert result['sources'][0]['filename'] == 'statute_812.pdf'

    def test_run_without_documents(self, qa_chain):
        """Test QA chain run without relevant documents."""
        result = qa_chain.run(
            question="What are the elements of theft?",
            context="Criminal defense case"
        )
        
        assert 'answer' in result
        assert 'sources' in result
        assert 'confidence' in result
        assert len(result['sources']) == 0
        assert result['confidence'] == 0.3  # Low confidence without sources

    def test_run_with_case_id(self, qa_chain):
        """Test QA chain run with case ID."""
        with patch.object(qa_chain, '_get_case_info') as mock_case_info:
            mock_case_info.return_value = "Case ID: 1\nCharges: Theft"
            
            result = qa_chain.run(
                question="What are the charges?",
                case_id="1"
            )
            
            assert 'answer' in result
            mock_case_info.assert_called_once_with("1")

    def test_run_error_handling(self, qa_chain):
        """Test QA chain error handling."""
        with patch.object(qa_chain.llm, '_call') as mock_call:
            mock_call.side_effect = Exception("LLM error")
            
            result = qa_chain.run(
                question="Test question",
                context="Test context"
            )
            
            assert 'error' in result['answer']
            assert result['confidence'] == 0.0

    def test_confidence_calculation_no_documents(self, qa_chain):
        """Test confidence calculation without documents."""
        confidence = qa_chain._calculate_confidence("Test answer", [])
        assert confidence == 0.3

    def test_confidence_calculation_with_documents(self, qa_chain):
        """Test confidence calculation with documents."""
        documents = [
            Document(page_content="Test 1", metadata={}),
            Document(page_content="Test 2", metadata={})
        ]
        confidence = qa_chain._calculate_confidence("Test answer", documents)
        assert confidence > 0.3
        assert confidence <= 1.0

    def test_confidence_calculation_with_legal_keywords(self, qa_chain):
        """Test confidence boost with legal keywords."""
        documents = [Document(page_content="Test", metadata={})]
        answer = "This case involves statute 812.014 and relevant precedent..."
        
        confidence = qa_chain._calculate_confidence(answer, documents)
        assert confidence > 0.5

    def test_context_length_limiting(self, qa_chain):
        """Test that context is limited to prevent token overflow."""
        long_context = "x" * 5000  # Very long context
        documents = [
            Document(page_content=long_context, metadata={'filename': 'test.pdf'})
        ]
        
        result = qa_chain.run(
            question="Test question",
            relevant_documents=documents
        )
        
        # Should complete successfully despite long context
        assert 'answer' in result

class TestLegalAnalysisChain:
    """Test the legal analysis chain functionality."""
    
    @pytest.fixture
    def legal_chain(self, mock_ollama_response):
        """Create a legal analysis chain for testing."""
        return LegalAnalysisChain()
    
    def test_analyze_charges(self, legal_chain):
        """Test charge analysis functionality."""
        charges = ["Theft - Third Degree", "Battery"]
        case_documents = [
            Document(
                page_content="Police report shows evidence of...",
                metadata={'doc_type': 'evidence'}
            )
        ]
        
        result = legal_chain.analyze_charges(charges, case_documents)
        
        assert 'answer' in result
        assert 'sources' in result
        assert 'confidence' in result

    def test_analyze_evidence(self, legal_chain):
        """Test evidence analysis functionality."""
        evidence_list = [
            "Police officer testimony",
            "Video surveillance footage",
            "Witness statements"
        ]
        case_documents = [
            Document(
                page_content="Chain of custody documentation...",
                metadata={'doc_type': 'evidence'}
            )
        ]
        
        result = legal_chain.analyze_evidence(evidence_list, case_documents)
        
        assert 'answer' in result
        # Should ask about admissibility and constitutional issues
        # (This is implicit in the prompt structure)

    def test_analyze_charges_with_elements(self, legal_chain):
        """Test that charge analysis includes elements discussion."""
        charges = ["Burglary of a Dwelling"]
        
        with patch.object(legal_chain.qa_chain, 'run') as mock_run:
            mock_run.return_value = {
                'answer': 'Elements include unlawful entry with intent...',
                'sources': [],
                'confidence': 0.8
            }
            
            result = legal_chain.analyze_charges(charges, [])
            
            # Verify the question includes elements
            call_args = mock_run.call_args[1]
            question = call_args['question']
            assert 'elements' in question.lower()
            assert 'prosecution must prove' in question.lower()

    def test_analyze_evidence_constitutional_focus(self, legal_chain):
        """Test that evidence analysis focuses on constitutional issues."""
        evidence_list = ["Search of vehicle without warrant"]
        
        with patch.object(legal_chain.qa_chain, 'run') as mock_run:
            mock_run.return_value = {
                'answer': 'Fourth Amendment concerns arise...',
                'sources': [],
                'confidence': 0.7
            }
            
            result = legal_chain.analyze_evidence(evidence_list, [])
            
            # Verify constitutional focus
            call_args = mock_run.call_args[1]
            question = call_args['question']
            assert '4th' in question or 'Fourth' in question
            assert 'Amendment' in question
            assert 'suppress' in question.lower()

    def test_integration_with_qa_chain(self, legal_chain):
        """Test that legal analysis chain properly uses QA chain."""
        with patch.object(legal_chain, 'qa_chain') as mock_qa:
            mock_qa.run.return_value = {
                'answer': 'Test analysis result',
                'sources': [],
                'confidence': 0.8
            }
            
            result = legal_chain.analyze_charges(["Test charge"], [])
            
            assert result['answer'] == 'Test analysis result'
            mock_qa.run.assert_called_once()

    def test_error_propagation(self, legal_chain):
        """Test that errors from QA chain are properly propagated."""
        with patch.object(legal_chain, 'qa_chain') as mock_qa:
            mock_qa.run.side_effect = Exception("Analysis failed")
            
            with pytest.raises(Exception, match="Analysis failed"):
                legal_chain.analyze_charges(["Test charge"], [])

class TestOllamaLLM:
    """Test the OllamaLLM class specifically."""
    
    def test_ollama_llm_properties(self):
        """Test OllamaLLM properties and initialization."""
        llm = OllamaLLM(
            base_url="http://test:11434",
            model="test-model",
            temperature=0.7
        )
        
        assert llm.base_url == "http://test:11434"
        assert llm.model == "test-model"
        assert llm.temperature == 0.7
        assert llm._llm_type == "ollama"
    
    def test_ollama_llm_timeout(self):
        """Test that Ollama requests have appropriate timeout."""
        with patch('requests.post') as mock_post:
            mock_response = Mock()
            mock_response.status_code = 200
            mock_response.json.return_value = {'response': 'Test'}
            mock_post.return_value = mock_response
            
            llm = OllamaLLM()
            llm._call("Test prompt")
            
            # Verify timeout is set
            call_args = mock_post.call_args
            assert call_args[1]['timeout'] == 60

class TestPromptEngineering:
    """Test prompt engineering aspects."""
    
    def test_prompt_includes_legal_context(self, mock_ollama_response):
        """Test that prompts include appropriate legal context."""
        qa_chain = QAChain()
        
        template = qa_chain.prompt_template.template
        assert 'legal' in template.lower()
        assert 'attorney' in template.lower() or 'defense' in template.lower()
        assert 'criminal' in template.lower()

    def test_prompt_includes_safety_instructions(self, mock_ollama_response):
        """Test that prompts include safety and accuracy instructions."""
        qa_chain = QAChain()
        
        template = qa_chain.prompt_template.template
        assert 'accurate' in template.lower() or 'accurately' in template.lower()
        assert 'unsure' in template.lower()
        assert 'limitation' in template.lower()

    def test_prompt_structure_consistency(self, mock_ollama_response):
        """Test that prompt structure is consistent."""
        qa_chain = QAChain()
        
        # Test prompt formatting
        formatted = qa_chain.prompt_template.format(
            context="Test context",
            question="Test question",
            case_info="Test case info"
        )
        
        assert "Test context" in formatted
        assert "Test question" in formatted
        assert "Test case info" in formatted