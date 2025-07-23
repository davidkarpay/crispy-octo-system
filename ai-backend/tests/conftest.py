import pytest
import os
import tempfile
import shutil
from unittest.mock import Mock, patch, MagicMock
from werkzeug.datastructures import FileStorage
import chromadb
from langchain.schema import Document

# Set test environment
os.environ['FLASK_ENV'] = 'testing'
os.environ['DATABASE_URL'] = 'sqlite:///:memory:'
os.environ['CHROMA_PERSIST_DIRECTORY'] = tempfile.mkdtemp()

@pytest.fixture(scope='session')
def app():
    """Create application for the tests."""
    from src.app import app
    app.config['TESTING'] = True
    return app

@pytest.fixture(scope='function')
def client(app):
    """A test client for the app."""
    return app.test_client()

@pytest.fixture(scope='function')
def temp_dir():
    """Create a temporary directory for tests."""
    temp_dir = tempfile.mkdtemp()
    yield temp_dir
    shutil.rmtree(temp_dir)

@pytest.fixture(scope='function')
def mock_vector_store():
    """Mock vector store for testing."""
    with patch('src.utils.vector_store.VectorStore') as mock:
        mock_instance = Mock()
        mock_instance.is_healthy.return_value = True
        mock_instance.similarity_search.return_value = [
            Document(
                page_content="Sample legal document content",
                metadata={'filename': 'test.pdf', 'doc_type': 'motion'}
            )
        ]
        mock_instance.add_document.return_value = 'test-doc-id'
        mock_instance.get_stats.return_value = {
            'total_documents': 10,
            'total_cases': 2
        }
        mock.return_value = mock_instance
        yield mock_instance

@pytest.fixture(scope='function')
def mock_legal_research():
    """Mock legal research tool."""
    with patch('src.tools.legal_research.LegalResearchTool') as mock:
        mock_instance = Mock()
        mock_instance.is_available.return_value = True
        mock_instance.search.return_value = [
            {
                'title': 'Florida Statute 812.014',
                'statute_number': '812.014',
                'text': 'A person commits theft if...',
                'relevance_score': 0.9,
                'type': 'statute'
            }
        ]
        mock.return_value = mock_instance
        yield mock_instance

@pytest.fixture(scope='function')
def mock_document_processor():
    """Mock document processor."""
    with patch('src.tools.document_processor.DocumentProcessor') as mock:
        mock_instance = Mock()
        mock_instance.is_available.return_value = True
        mock_instance.process_file.return_value = {
            'success': True,
            'content': 'Processed document content',
            'metadata': {
                'pages': 5,
                'word_count': 1000
            }
        }
        mock.return_value = mock_instance
        yield mock_instance

@pytest.fixture(scope='function')
def mock_transcript_processor():
    """Mock transcript processor."""
    with patch('src.tools.transcript_processor.TranscriptProcessor') as mock:
        mock_instance = Mock()
        mock_instance.transcribe_audio.return_value = {
            'success': True,
            'transcript': 'This is a test transcript.',
            'speakers': ['Attorney', 'Client'],
            'duration': 300
        }
        mock.return_value = mock_instance
        yield mock_instance

@pytest.fixture(scope='function')
def mock_case_analyzer():
    """Mock case analyzer."""
    with patch('src.tools.case_analyzer.CaseAnalyzer') as mock:
        mock_instance = Mock()
        mock_instance.analyze.return_value = {
            'analysis_type': 'overview',
            'summary': 'Case analysis summary',
            'recommendations': [
                'Review witness statements',
                'File motion to suppress'
            ],
            'risk_assessment': 'medium'
        }
        mock_instance.generate_motion.return_value = {
            'motion_type': 'motion_to_suppress',
            'content': 'MOTION TO SUPPRESS EVIDENCE...',
            'confidence': 0.85
        }
        mock.return_value = mock_instance
        yield mock_instance

@pytest.fixture(scope='function')
def mock_qa_chain():
    """Mock QA chain."""
    with patch('src.chains.qa_chain.QAChain') as mock:
        mock_instance = Mock()
        mock_instance.run.return_value = {
            'answer': 'Based on the case documents, the elements of theft in Florida are...',
            'sources': [
                {
                    'filename': 'statute_812.pdf',
                    'doc_type': 'statute',
                    'relevance_score': 0.9
                }
            ],
            'confidence': 0.85
        }
        mock.return_value = mock_instance
        yield mock_instance

@pytest.fixture(scope='function')
def sample_file():
    """Create a sample file for testing uploads."""
    content = b"This is a sample PDF document content for testing."
    return FileStorage(
        stream=Mock(read=Mock(return_value=content)),
        filename='test_document.pdf',
        content_type='application/pdf'
    )

@pytest.fixture(scope='function')
def sample_case_documents():
    """Sample case documents for testing."""
    return [
        Document(
            page_content="Motion to suppress evidence filed on 2024-01-15",
            metadata={
                'case_id': '1',
                'doc_type': 'motion',
                'filename': 'motion_to_suppress.pdf',
                'date': '2024-01-15'
            }
        ),
        Document(
            page_content="Police report indicates arrest at 2:30 AM",
            metadata={
                'case_id': '1',
                'doc_type': 'evidence',
                'filename': 'police_report.pdf',
                'date': '2024-01-10'
            }
        ),
        Document(
            page_content="Witness statement corroborates alibi",
            metadata={
                'case_id': '1',
                'doc_type': 'witness_statement',
                'filename': 'witness_1.pdf',
                'date': '2024-01-12'
            }
        )
    ]

@pytest.fixture(scope='function')
def mock_ollama_response():
    """Mock Ollama API response."""
    with patch('requests.post') as mock_post:
        mock_post.return_value.status_code = 200
        mock_post.return_value.json.return_value = {
            'response': 'This is a mock response from the local LLM model.'
        }
        yield mock_post

@pytest.fixture(scope='function')
def mock_openai():
    """Mock OpenAI API calls."""
    with patch('openai.ChatCompletion.create') as mock_create:
        mock_create.return_value = {
            'choices': [{
                'message': {
                    'content': 'This is a mock response from OpenAI GPT-4.'
                }
            }]
        }
        yield mock_create

@pytest.fixture(scope='function')
def mock_chroma_client():
    """Mock ChromaDB client."""
    with patch('chromadb.PersistentClient') as mock_client:
        mock_collection = Mock()
        mock_collection.count.return_value = 10
        mock_collection.get.return_value = {
            'ids': ['doc1', 'doc2'],
            'documents': ['Document 1 content', 'Document 2 content'],
            'metadatas': [
                {'case_id': '1', 'doc_type': 'motion'},
                {'case_id': '1', 'doc_type': 'evidence'}
            ]
        }
        mock_collection.add.return_value = None
        mock_collection.delete.return_value = None
        
        mock_client_instance = Mock()
        mock_client_instance.get_or_create_collection.return_value = mock_collection
        mock_client.return_value = mock_client_instance
        
        yield mock_client_instance

@pytest.fixture(scope='function')
def mock_embeddings():
    """Mock sentence transformer embeddings."""
    with patch('src.utils.vector_store.SentenceTransformerEmbeddings') as mock:
        mock_instance = Mock()
        mock_instance.embed_documents.return_value = [[0.1, 0.2, 0.3]]
        mock_instance.embed_query.return_value = [0.1, 0.2, 0.3]
        mock.return_value = mock_instance
        yield mock_instance

# Test data fixtures
@pytest.fixture
def sample_qa_request():
    """Sample QA request data."""
    return {
        'question': 'What are the elements of theft in Florida?',
        'case_id': '1',
        'context': 'Criminal defense case involving theft charges'
    }

@pytest.fixture
def sample_legal_research_request():
    """Sample legal research request data."""
    return {
        'query': 'Florida theft statutes',
        'jurisdiction': 'FL',
        'type': 'statutes'
    }

@pytest.fixture
def sample_case_analysis_request():
    """Sample case analysis request data."""
    return {
        'case_id': '1',
        'type': 'overview'
    }

@pytest.fixture
def sample_motion_request():
    """Sample motion generation request data."""
    return {
        'type': 'motion_to_suppress',
        'case_id': '1',
        'arguments': [
            'Fourth Amendment violation',
            'Lack of probable cause'
        ]
    }

@pytest.fixture
def sample_transcript_request():
    """Sample transcript processing request data."""
    return {
        'audio_path': '/path/to/audio.wav',
        'case_id': '1',
        'hearing_id': '1'
    }

# Cleanup fixtures
@pytest.fixture(autouse=True)
def cleanup_temp_files():
    """Cleanup temporary files after each test."""
    yield
    # Cleanup any temporary files created during tests
    temp_dir = os.environ.get('CHROMA_PERSIST_DIRECTORY')
    if temp_dir and os.path.exists(temp_dir):
        try:
            shutil.rmtree(temp_dir)
        except:
            pass