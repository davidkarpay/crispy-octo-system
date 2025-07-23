import pytest
import json
from unittest.mock import Mock, patch
from werkzeug.datastructures import FileStorage
from io import BytesIO

class TestHealthEndpoint:
    """Test the health check endpoint."""
    
    def test_health_check_success(self, client, mock_vector_store, mock_legal_research, mock_document_processor):
        """Test health check returns healthy status."""
        response = client.get('/health')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['status'] == 'healthy'
        assert 'services' in data
        assert data['services']['vector_store'] == True
        assert data['services']['legal_research'] == True
        assert data['services']['document_processor'] == True

    def test_health_check_with_service_failures(self, client, mock_vector_store, mock_legal_research, mock_document_processor):
        """Test health check with some services failing."""
        mock_vector_store.is_healthy.return_value = False
        mock_legal_research.is_available.return_value = False
        
        response = client.get('/health')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['status'] == 'healthy'
        assert data['services']['vector_store'] == False
        assert data['services']['legal_research'] == False

class TestQAEndpoint:
    """Test the QA endpoint functionality."""
    
    def test_qa_success(self, client, mock_qa_chain, mock_vector_store, sample_qa_request):
        """Test successful QA request."""
        response = client.post('/qa', 
                             data=json.dumps(sample_qa_request),
                             content_type='application/json')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert 'answer' in data
        assert 'sources' in data
        assert 'confidence' in data
        assert 'context_used' in data
        
        # Verify mock calls
        mock_vector_store.similarity_search.assert_called_once()
        mock_qa_chain.run.assert_called_once()

    def test_qa_missing_question(self, client, sample_qa_request):
        """Test QA request without question."""
        del sample_qa_request['question']
        
        response = client.post('/qa',
                             data=json.dumps(sample_qa_request),
                             content_type='application/json')
        
        assert response.status_code == 400
        data = json.loads(response.data)
        assert data['error'] == 'Question is required'

    def test_qa_with_case_context(self, client, mock_qa_chain, mock_vector_store):
        """Test QA request with case-specific context."""
        request_data = {
            'question': 'What evidence do we have?',
            'case_id': '1',
            'context': 'This is about the theft case'
        }
        
        response = client.post('/qa',
                             data=json.dumps(request_data),
                             content_type='application/json')
        
        assert response.status_code == 200
        
        # Verify vector store called with case_id
        mock_vector_store.similarity_search.assert_called_with(
            query='What evidence do we have?',
            case_id='1',
            k=5
        )

    def test_qa_error_handling(self, client, mock_qa_chain):
        """Test QA endpoint error handling."""
        mock_qa_chain.run.side_effect = Exception("Processing error")
        
        request_data = {
            'question': 'Test question',
            'case_id': '1'
        }
        
        response = client.post('/qa',
                             data=json.dumps(request_data),
                             content_type='application/json')
        
        assert response.status_code == 500
        data = json.loads(response.data)
        assert 'error' in data

class TestLegalResearchEndpoint:
    """Test the legal research endpoint."""
    
    def test_legal_research_success(self, client, mock_legal_research, sample_legal_research_request):
        """Test successful legal research request."""
        response = client.post('/legal-research',
                             data=json.dumps(sample_legal_research_request),
                             content_type='application/json')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert 'results' in data
        assert 'query' in data
        assert 'jurisdiction' in data
        assert 'type' in data
        
        # Verify search was called with correct parameters
        mock_legal_research.search.assert_called_once_with(
            query='Florida theft statutes',
            jurisdiction='FL',
            search_type='statutes'
        )

    def test_legal_research_missing_query(self, client):
        """Test legal research without query."""
        request_data = {
            'jurisdiction': 'FL',
            'type': 'statutes'
        }
        
        response = client.post('/legal-research',
                             data=json.dumps(request_data),
                             content_type='application/json')
        
        assert response.status_code == 400
        data = json.loads(response.data)
        assert data['error'] == 'Query is required'

    def test_legal_research_default_values(self, client, mock_legal_research):
        """Test legal research with default values."""
        request_data = {
            'query': 'assault statutes'
        }
        
        response = client.post('/legal-research',
                             data=json.dumps(request_data),
                             content_type='application/json')
        
        assert response.status_code == 200
        
        # Verify defaults were used
        mock_legal_research.search.assert_called_once_with(
            query='assault statutes',
            jurisdiction='FL',
            search_type='statutes'
        )

class TestDocumentProcessingEndpoint:
    """Test document processing endpoint."""
    
    def test_document_processing_success(self, client, mock_document_processor, mock_vector_store):
        """Test successful document processing."""
        # Create a test file
        file_data = BytesIO(b"Test PDF content")
        file_data.name = 'test.pdf'
        
        response = client.post('/document/process',
                             data={
                                 'file': (file_data, 'test.pdf'),
                                 'case_id': '1',
                                 'type': 'motion'
                             },
                             content_type='multipart/form-data')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] == True
        assert 'content' in data
        
        # Verify document was processed and added to vector store
        mock_document_processor.process_file.assert_called_once()
        mock_vector_store.add_document.assert_called_once()

    def test_document_processing_no_file(self, client):
        """Test document processing without file."""
        response = client.post('/document/process',
                             data={
                                 'case_id': '1',
                                 'type': 'motion'
                             })
        
        assert response.status_code == 400
        data = json.loads(response.data)
        assert data['error'] == 'No file provided'

    def test_document_processing_missing_case_id(self, client):
        """Test document processing without case_id."""
        file_data = BytesIO(b"Test content")
        file_data.name = 'test.pdf'
        
        response = client.post('/document/process',
                             data={
                                 'file': (file_data, 'test.pdf'),
                                 'type': 'motion'
                             },
                             content_type='multipart/form-data')
        
        assert response.status_code == 400
        data = json.loads(response.data)
        assert data['error'] == 'Case ID is required'

    def test_document_processing_failure(self, client, mock_document_processor):
        """Test document processing failure."""
        mock_document_processor.process_file.return_value = {
            'success': False,
            'error': 'Failed to process document'
        }
        
        file_data = BytesIO(b"Test content")
        file_data.name = 'test.pdf'
        
        response = client.post('/document/process',
                             data={
                                 'file': (file_data, 'test.pdf'),
                                 'case_id': '1'
                             },
                             content_type='multipart/form-data')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] == False

class TestTranscriptProcessingEndpoint:
    """Test transcript processing endpoint."""
    
    def test_transcript_processing_success(self, client, mock_transcript_processor, mock_vector_store, sample_transcript_request):
        """Test successful transcript processing."""
        response = client.post('/transcript/process',
                             data=json.dumps(sample_transcript_request),
                             content_type='application/json')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] == True
        assert 'transcript' in data
        
        # Verify transcript was processed and stored
        mock_transcript_processor.transcribe_audio.assert_called_once()
        mock_vector_store.add_document.assert_called_once()

    def test_transcript_processing_missing_params(self, client):
        """Test transcript processing with missing parameters."""
        request_data = {
            'audio_path': '/path/to/audio.wav'
            # Missing case_id
        }
        
        response = client.post('/transcript/process',
                             data=json.dumps(request_data),
                             content_type='application/json')
        
        assert response.status_code == 400
        data = json.loads(response.data)
        assert data['error'] == 'Audio path and case ID are required'

class TestCaseAnalysisEndpoint:
    """Test case analysis endpoint."""
    
    def test_case_analysis_success(self, client, mock_case_analyzer, mock_vector_store, sample_case_analysis_request):
        """Test successful case analysis."""
        response = client.post('/case/analyze',
                             data=json.dumps(sample_case_analysis_request),
                             content_type='application/json')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert 'analysis_type' in data
        assert 'summary' in data
        assert 'recommendations' in data
        
        # Verify case documents were retrieved and analyzed
        mock_vector_store.get_case_documents.assert_called_once_with('1')
        mock_case_analyzer.analyze.assert_called_once()

    def test_case_analysis_missing_case_id(self, client):
        """Test case analysis without case_id."""
        request_data = {
            'type': 'overview'
        }
        
        response = client.post('/case/analyze',
                             data=json.dumps(request_data),
                             content_type='application/json')
        
        assert response.status_code == 400
        data = json.loads(response.data)
        assert data['error'] == 'Case ID is required'

class TestMotionGenerationEndpoint:
    """Test motion generation endpoint."""
    
    def test_motion_generation_success(self, client, mock_case_analyzer, mock_vector_store, sample_motion_request):
        """Test successful motion generation."""
        response = client.post('/motion/generate',
                             data=json.dumps(sample_motion_request),
                             content_type='application/json')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert 'motion' in data
        assert 'type' in data
        assert 'case_id' in data
        
        # Verify case context was retrieved and motion generated
        mock_vector_store.get_case_documents.assert_called_once_with('1')
        mock_case_analyzer.generate_motion.assert_called_once()

    def test_motion_generation_missing_params(self, client):
        """Test motion generation with missing parameters."""
        request_data = {
            'type': 'motion_to_suppress'
            # Missing case_id
        }
        
        response = client.post('/motion/generate',
                             data=json.dumps(request_data),
                             content_type='application/json')
        
        assert response.status_code == 400
        data = json.loads(response.data)
        assert data['error'] == 'Motion type and case ID are required'

class TestEmbeddingsEndpoints:
    """Test embeddings management endpoints."""
    
    def test_embeddings_status(self, client, mock_vector_store):
        """Test embeddings status endpoint."""
        response = client.get('/embeddings/status')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert 'total_documents' in data
        assert 'total_cases' in data
        
        mock_vector_store.get_stats.assert_called_once()

    def test_embeddings_rebuild_all(self, client, mock_vector_store):
        """Test rebuilding all embeddings."""
        mock_vector_store.rebuild_all_embeddings.return_value = {
            'total_documents': 50,
            'rebuilt_successfully': True
        }
        
        response = client.post('/embeddings/rebuild',
                             data=json.dumps({}),
                             content_type='application/json')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['total_documents'] == 50
        assert data['rebuilt_successfully'] == True
        
        mock_vector_store.rebuild_all_embeddings.assert_called_once()

    def test_embeddings_rebuild_case(self, client, mock_vector_store):
        """Test rebuilding embeddings for specific case."""
        mock_vector_store.rebuild_case_embeddings.return_value = {
            'case_id': '1',
            'deleted_documents': 5,
            'rebuilt_documents': 5
        }
        
        response = client.post('/embeddings/rebuild',
                             data=json.dumps({'case_id': '1'}),
                             content_type='application/json')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['case_id'] == '1'
        assert data['rebuilt_documents'] == 5
        
        mock_vector_store.rebuild_case_embeddings.assert_called_once_with('1')

class TestErrorHandling:
    """Test general error handling across endpoints."""
    
    def test_invalid_json(self, client):
        """Test handling of invalid JSON."""
        response = client.post('/qa',
                             data='invalid json',
                             content_type='application/json')
        
        assert response.status_code == 400

    def test_missing_content_type(self, client):
        """Test handling of missing content type."""
        response = client.post('/qa',
                             data=json.dumps({'question': 'test'}))
        
        # Should still work with default content type handling
        assert response.status_code in [200, 400, 500]

    def test_large_payload(self, client):
        """Test handling of large payloads."""
        large_data = {
            'question': 'x' * 10000,  # Very long question
            'case_id': '1'
        }
        
        response = client.post('/qa',
                             data=json.dumps(large_data),
                             content_type='application/json')
        
        # Should handle gracefully
        assert response.status_code in [200, 400, 413, 500]