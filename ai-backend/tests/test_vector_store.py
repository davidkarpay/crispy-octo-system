import pytest
import tempfile
import shutil
from unittest.mock import Mock, patch, MagicMock
from langchain.schema import Document
from src.utils.vector_store import VectorStore

class TestVectorStore:
    """Test the vector store functionality."""
    
    @pytest.fixture
    def vector_store(self, temp_dir, mock_chroma_client, mock_embeddings):
        """Create a vector store instance for testing."""
        with patch.dict('os.environ', {'CHROMA_PERSIST_DIRECTORY': temp_dir}):
            with patch('src.utils.vector_store.chromadb.PersistentClient'):
                with patch('src.utils.vector_store.Chroma') as mock_chroma:
                    mock_vectorstore = Mock()
                    mock_chroma.return_value = mock_vectorstore
                    
                    vs = VectorStore()
                    vs.vectorstore = mock_vectorstore
                    vs.collection = mock_chroma_client.get_or_create_collection.return_value
                    return vs

    def test_vector_store_initialization(self, temp_dir):
        """Test vector store initialization."""
        with patch.dict('os.environ', {'CHROMA_PERSIST_DIRECTORY': temp_dir}):
            with patch('src.utils.vector_store.chromadb.PersistentClient') as mock_client:
                with patch('src.utils.vector_store.Chroma'):
                    vs = VectorStore()
                    
                    assert vs.persist_directory == temp_dir
                    assert vs.embedding_model == 'sentence-transformers/all-MiniLM-L6-v2'
                    mock_client.assert_called_once_with(path=temp_dir)

    def test_add_document(self, vector_store):
        """Test adding a single document."""
        text = "This is a test legal document about theft statutes."
        metadata = {
            'case_id': '1',
            'doc_type': 'statute',
            'filename': 'test.pdf'
        }
        
        doc_id = vector_store.add_document(text, metadata)
        
        # Verify document was added to vectorstore
        vector_store.vectorstore.add_documents.assert_called_once()
        
        # Check the document object passed
        call_args = vector_store.vectorstore.add_documents.call_args
        document = call_args[0][0][0]  # First document in the list
        assert document.page_content == text
        assert document.metadata['case_id'] == '1'
        assert document.metadata['doc_type'] == 'statute'
        assert 'doc_id' in document.metadata
        assert 'char_count' in document.metadata

    def test_add_document_with_custom_id(self, vector_store):
        """Test adding a document with custom ID."""
        text = "Test document"
        metadata = {'case_id': '1'}
        custom_id = 'custom-doc-id'
        
        doc_id = vector_store.add_document(text, metadata, custom_id)
        
        assert doc_id == custom_id
        
        # Verify custom ID was used
        call_args = vector_store.vectorstore.add_documents.call_args
        ids = call_args[1]['ids']
        assert ids[0] == custom_id

    def test_add_documents_batch(self, vector_store):
        """Test adding multiple documents in batch."""
        documents = [
            {
                'text': 'Document 1 content',
                'metadata': {'case_id': '1', 'doc_type': 'motion'}
            },
            {
                'text': 'Document 2 content',
                'metadata': {'case_id': '1', 'doc_type': 'evidence'},
                'id': 'custom-id'
            }
        ]
        
        doc_ids = vector_store.add_documents_batch(documents)
        
        assert len(doc_ids) == 2
        assert doc_ids[1] == 'custom-id'
        
        # Verify batch add was called
        vector_store.vectorstore.add_documents.assert_called_once()
        call_args = vector_store.vectorstore.add_documents.call_args
        doc_objects = call_args[0][0]
        assert len(doc_objects) == 2

    def test_similarity_search(self, vector_store):
        """Test similarity search functionality."""
        mock_results = [
            Document(
                page_content="Relevant document 1",
                metadata={'case_id': '1', 'doc_type': 'statute'}
            ),
            Document(
                page_content="Relevant document 2",
                metadata={'case_id': '1', 'doc_type': 'case_law'}
            )
        ]
        vector_store.vectorstore.similarity_search.return_value = mock_results
        
        results = vector_store.similarity_search(
            query="theft statutes",
            case_id="1",
            k=5
        )
        
        assert len(results) == 2
        assert results[0].page_content == "Relevant document 1"
        
        # Verify search was called with correct parameters
        vector_store.vectorstore.similarity_search.assert_called_once_with(
            query="theft statutes",
            k=5,
            filter={'case_id': '1'}
        )

    def test_similarity_search_with_score(self, vector_store):
        """Test similarity search with scores."""
        mock_results = [
            (Document(page_content="Doc 1", metadata={}), 0.9),
            (Document(page_content="Doc 2", metadata={}), 0.7)
        ]
        vector_store.vectorstore.similarity_search_with_score.return_value = mock_results
        
        results = vector_store.similarity_search_with_score(
            query="test query",
            case_id="1",
            k=2
        )
        
        assert len(results) == 2
        assert results[0][1] == 0.9  # First result score
        assert results[1][1] == 0.7  # Second result score

    def test_get_case_documents(self, vector_store):
        """Test retrieving all documents for a case."""
        mock_results = {
            'ids': ['doc1', 'doc2'],
            'documents': ['Content 1', 'Content 2'],
            'metadatas': [
                {'case_id': '1', 'doc_type': 'motion'},
                {'case_id': '1', 'doc_type': 'evidence'}
            ]
        }
        vector_store.collection.get.return_value = mock_results
        
        documents = vector_store.get_case_documents('1')
        
        assert len(documents) == 2
        assert documents[0].page_content == 'Content 1'
        assert documents[0].metadata['doc_type'] == 'motion'
        
        # Verify collection was queried correctly
        vector_store.collection.get.assert_called_once_with(
            where={'case_id': '1'}
        )

    def test_delete_document(self, vector_store):
        """Test deleting a single document."""
        doc_id = 'test-doc-id'
        
        result = vector_store.delete_document(doc_id)
        
        assert result == True
        vector_store.collection.delete.assert_called_once_with(ids=[doc_id])

    def test_delete_case_documents(self, vector_store):
        """Test deleting all documents for a case."""
        mock_results = {
            'ids': ['doc1', 'doc2', 'doc3']
        }
        vector_store.collection.get.return_value = mock_results
        
        deleted_count = vector_store.delete_case_documents('1')
        
        assert deleted_count == 3
        
        # Verify get and delete were called
        vector_store.collection.get.assert_called_once_with(where={'case_id': '1'})
        vector_store.collection.delete.assert_called_once_with(ids=['doc1', 'doc2', 'doc3'])

    def test_delete_case_documents_empty(self, vector_store):
        """Test deleting documents for case with no documents."""
        mock_results = {'ids': []}
        vector_store.collection.get.return_value = mock_results
        
        deleted_count = vector_store.delete_case_documents('1')
        
        assert deleted_count == 0
        vector_store.collection.delete.assert_not_called()

    def test_update_document_metadata(self, vector_store):
        """Test updating document metadata."""
        doc_id = 'test-doc-id'
        mock_get_result = {
            'ids': [doc_id],
            'documents': ['Test content'],
            'metadatas': [{'case_id': '1', 'doc_type': 'motion'}]
        }
        vector_store.collection.get.return_value = mock_get_result
        
        new_metadata = {'doc_type': 'evidence', 'reviewed': True}
        
        result = vector_store.update_document_metadata(doc_id, new_metadata)
        
        assert result == True
        
        # Verify delete and add were called
        vector_store.collection.delete.assert_called_once_with(ids=[doc_id])
        vector_store.collection.add.assert_called_once()
        
        # Check updated metadata
        add_call_args = vector_store.collection.add.call_args
        updated_metadata = add_call_args[1]['metadatas'][0]
        assert updated_metadata['doc_type'] == 'evidence'
        assert updated_metadata['reviewed'] == True
        assert updated_metadata['case_id'] == '1'  # Original metadata preserved

    def test_update_document_metadata_not_found(self, vector_store):
        """Test updating metadata for non-existent document."""
        vector_store.collection.get.return_value = {'ids': []}
        
        result = vector_store.update_document_metadata('non-existent', {})
        
        assert result == False

    def test_get_stats(self, vector_store):
        """Test getting vector store statistics."""
        vector_store.collection.count.return_value = 15
        mock_all_docs = {
            'metadatas': [
                {'case_id': '1', 'doc_type': 'motion'},
                {'case_id': '1', 'doc_type': 'evidence'},
                {'case_id': '2', 'doc_type': 'motion'},
                {'case_id': '2', 'doc_type': 'statute'}
            ]
        }
        vector_store.collection.get.return_value = mock_all_docs
        
        stats = vector_store.get_stats()
        
        assert stats['total_documents'] == 15
        assert stats['total_cases'] == 2
        assert stats['documents_per_case']['1'] == 2
        assert stats['documents_per_case']['2'] == 2
        assert stats['documents_by_type']['motion'] == 2
        assert stats['documents_by_type']['evidence'] == 1
        assert stats['documents_by_type']['statute'] == 1

    def test_rebuild_case_embeddings(self, vector_store):
        """Test rebuilding embeddings for a specific case."""
        # Mock current case documents
        case_docs = [
            Document(
                page_content="Doc 1",
                metadata={'case_id': '1', 'doc_type': 'motion'}
            ),
            Document(
                page_content="Doc 2",
                metadata={'case_id': '1', 'doc_type': 'evidence'}
            )
        ]
        
        with patch.object(vector_store, 'get_case_documents', return_value=case_docs):
            with patch.object(vector_store, 'delete_case_documents', return_value=2):
                with patch.object(vector_store, 'add_documents_batch', return_value=['id1', 'id2']):
                    
                    result = vector_store.rebuild_case_embeddings('1')
                    
                    assert result['case_id'] == '1'
                    assert result['deleted_documents'] == 2
                    assert result['rebuilt_documents'] == 2
                    assert len(result['new_ids']) == 2

    def test_rebuild_case_embeddings_no_documents(self, vector_store):
        """Test rebuilding embeddings for case with no documents."""
        with patch.object(vector_store, 'get_case_documents', return_value=[]):
            
            result = vector_store.rebuild_case_embeddings('1')
            
            assert 'No documents found' in result['message']

    def test_rebuild_all_embeddings(self, vector_store):
        """Test rebuilding all embeddings."""
        mock_all_results = {
            'ids': ['doc1', 'doc2'],
            'documents': ['Content 1', 'Content 2'],
            'metadatas': [{'case_id': '1'}, {'case_id': '2'}]
        }
        vector_store.collection.get.return_value = mock_all_results
        
        with patch.object(vector_store, 'add_documents_batch', return_value=['new1', 'new2']):
            
            result = vector_store.rebuild_all_embeddings()
            
            assert result['total_documents'] == 2
            assert result['rebuilt_successfully'] == True
            
            # Verify delete all was called
            vector_store.collection.delete.assert_called_once_with(ids=['doc1', 'doc2'])

    def test_rebuild_all_embeddings_empty(self, vector_store):
        """Test rebuilding when no documents exist."""
        vector_store.collection.get.return_value = {'ids': []}
        
        result = vector_store.rebuild_all_embeddings()
        
        assert 'No documents to rebuild' in result['message']

    def test_is_healthy(self, vector_store):
        """Test health check functionality."""
        vector_store.collection.count.return_value = 10
        
        health = vector_store.is_healthy()
        assert health == True

    def test_is_healthy_error(self, vector_store):
        """Test health check when database is unhealthy."""
        vector_store.collection.count.side_effect = Exception("Database error")
        
        health = vector_store.is_healthy()
        assert health == False

    def test_search_by_metadata(self, vector_store):
        """Test searching documents by metadata only."""
        mock_results = {
            'ids': ['doc1', 'doc2'],
            'documents': ['Content 1', 'Content 2'],
            'metadatas': [
                {'case_id': '1', 'doc_type': 'motion'},
                {'case_id': '1', 'doc_type': 'motion'}
            ]
        }
        vector_store.collection.get.return_value = mock_results
        
        documents = vector_store.search_by_metadata(
            metadata_filter={'doc_type': 'motion'},
            limit=50
        )
        
        assert len(documents) == 2
        assert all(doc.metadata['doc_type'] == 'motion' for doc in documents)
        
        vector_store.collection.get.assert_called_once_with(
            where={'doc_type': 'motion'},
            limit=50,
            include=['documents', 'metadatas']
        )

    def test_error_handling_add_document(self, vector_store):
        """Test error handling when adding document fails."""
        vector_store.vectorstore.add_documents.side_effect = Exception("Add failed")
        
        with pytest.raises(Exception, match="Failed to add document"):
            vector_store.add_document("test", {})

    def test_error_handling_similarity_search(self, vector_store):
        """Test error handling when similarity search fails."""
        vector_store.vectorstore.similarity_search.side_effect = Exception("Search failed")
        
        with pytest.raises(Exception, match="Similarity search failed"):
            vector_store.similarity_search("test query")

    def test_error_handling_delete_document(self, vector_store):
        """Test error handling when document deletion fails."""
        vector_store.collection.delete.side_effect = Exception("Delete failed")
        
        with pytest.raises(Exception, match="Failed to delete document"):
            vector_store.delete_document("test-id")

    def test_error_handling_get_stats(self, vector_store):
        """Test error handling when getting stats fails."""
        vector_store.collection.count.side_effect = Exception("Count failed")
        
        stats = vector_store.get_stats()
        
        assert 'error' in stats
        assert 'Failed to get stats' in stats['error']

class TestVectorStoreIntegration:
    """Integration tests for vector store with real components."""
    
    @pytest.mark.integration
    def test_real_embeddings_integration(self, temp_dir):
        """Test integration with real sentence transformers (slow test)."""
        pytest.skip("Requires sentence-transformers to be installed")
        
        # This would test with actual sentence transformers
        # Skip by default to avoid dependency issues in CI

    @pytest.mark.integration  
    def test_real_chromadb_integration(self, temp_dir):
        """Test integration with real ChromaDB (slow test)."""
        pytest.skip("Integration test - run manually")
        
        # This would test with actual ChromaDB persistence
        # Skip by default for faster CI runs

class TestVectorStoreConfiguration:
    """Test vector store configuration options."""
    
    def test_custom_embedding_model(self, temp_dir):
        """Test using custom embedding model."""
        custom_model = 'sentence-transformers/all-mpnet-base-v2'
        
        with patch.dict('os.environ', {
            'CHROMA_PERSIST_DIRECTORY': temp_dir,
            'EMBEDDING_MODEL': custom_model
        }):
            with patch('src.utils.vector_store.chromadb.PersistentClient'):
                with patch('src.utils.vector_store.Chroma'):
                    vs = VectorStore()
                    assert vs.embedding_model == custom_model

    def test_custom_persist_directory(self):
        """Test using custom persist directory."""
        custom_dir = '/custom/path'
        
        with patch.dict('os.environ', {'CHROMA_PERSIST_DIRECTORY': custom_dir}):
            with patch('src.utils.vector_store.chromadb.PersistentClient'):
                with patch('src.utils.vector_store.Chroma'):
                    vs = VectorStore()
                    assert vs.persist_directory == custom_dir

    def test_default_configuration(self, temp_dir):
        """Test default configuration values."""
        with patch.dict('os.environ', {'CHROMA_PERSIST_DIRECTORY': temp_dir}):
            # Remove any existing embedding model env var
            if 'EMBEDDING_MODEL' in os.environ:
                del os.environ['EMBEDDING_MODEL']
                
            with patch('src.utils.vector_store.chromadb.PersistentClient'):
                with patch('src.utils.vector_store.Chroma'):
                    vs = VectorStore()
                    assert vs.embedding_model == 'sentence-transformers/all-MiniLM-L6-v2'