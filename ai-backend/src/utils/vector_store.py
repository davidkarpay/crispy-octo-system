import os
import chromadb
from langchain.vectorstores import Chroma
from langchain.embeddings import SentenceTransformerEmbeddings
from langchain.schema import Document
from typing import List, Dict, Any, Optional
import uuid

class VectorStore:
    """Manages document embeddings and similarity search"""
    
    def __init__(self):
        self.persist_directory = os.getenv('CHROMA_PERSIST_DIRECTORY', './data/embeddings')
        self.embedding_model = os.getenv('EMBEDDING_MODEL', 'sentence-transformers/all-MiniLM-L6-v2')
        
        # Initialize embeddings
        self.embeddings = SentenceTransformerEmbeddings(
            model_name=self.embedding_model
        )
        
        # Initialize Chroma client
        self.client = chromadb.PersistentClient(path=self.persist_directory)
        
        # Get or create collection
        self.collection = self.client.get_or_create_collection(
            name="case_documents",
            metadata={"hnsw:space": "cosine"}
        )
        
        # Initialize LangChain wrapper
        self.vectorstore = Chroma(
            client=self.client,
            collection_name="case_documents",
            embedding_function=self.embeddings
        )
    
    def add_document(self, text: str, metadata: Dict[str, Any], doc_id: str = None) -> str:
        """Add a document to the vector store"""
        try:
            if not doc_id:
                doc_id = str(uuid.uuid4())
            
            # Create document object
            document = Document(
                page_content=text,
                metadata={
                    **metadata,
                    'doc_id': doc_id,
                    'char_count': len(text)
                }
            )
            
            # Add to vector store
            self.vectorstore.add_documents([document], ids=[doc_id])
            
            return doc_id
            
        except Exception as e:
            raise Exception(f"Failed to add document: {str(e)}")
    
    def add_documents_batch(self, documents: List[Dict[str, Any]]) -> List[str]:
        """Add multiple documents in batch"""
        try:
            doc_objects = []
            doc_ids = []
            
            for doc in documents:
                doc_id = doc.get('id', str(uuid.uuid4()))
                doc_ids.append(doc_id)
                
                doc_objects.append(Document(
                    page_content=doc['text'],
                    metadata={
                        **doc.get('metadata', {}),
                        'doc_id': doc_id,
                        'char_count': len(doc['text'])
                    }
                ))
            
            self.vectorstore.add_documents(doc_objects, ids=doc_ids)
            
            return doc_ids
            
        except Exception as e:
            raise Exception(f"Failed to add documents batch: {str(e)}")
    
    def similarity_search(self, query: str, case_id: str = None, k: int = 5, 
                         filter_metadata: Dict = None) -> List[Document]:
        """Search for similar documents"""
        try:
            # Build filter
            search_filter = {}
            if case_id:
                search_filter['case_id'] = case_id
            if filter_metadata:
                search_filter.update(filter_metadata)
            
            # Perform search
            if search_filter:
                results = self.vectorstore.similarity_search(
                    query=query,
                    k=k,
                    filter=search_filter
                )
            else:
                results = self.vectorstore.similarity_search(
                    query=query,
                    k=k
                )
            
            return results
            
        except Exception as e:
            raise Exception(f"Similarity search failed: {str(e)}")
    
    def similarity_search_with_score(self, query: str, case_id: str = None, 
                                   k: int = 5) -> List[tuple]:
        """Search with similarity scores"""
        try:
            search_filter = {'case_id': case_id} if case_id else None
            
            results = self.vectorstore.similarity_search_with_score(
                query=query,
                k=k,
                filter=search_filter
            )
            
            return results
            
        except Exception as e:
            raise Exception(f"Similarity search with score failed: {str(e)}")
    
    def get_case_documents(self, case_id: str) -> List[Document]:
        """Get all documents for a specific case"""
        try:
            # Query all documents for the case
            results = self.collection.get(
                where={"case_id": case_id}
            )
            
            documents = []
            for i, doc_id in enumerate(results['ids']):
                documents.append(Document(
                    page_content=results['documents'][i],
                    metadata=results['metadatas'][i]
                ))
            
            return documents
            
        except Exception as e:
            raise Exception(f"Failed to get case documents: {str(e)}")
    
    def delete_document(self, doc_id: str) -> bool:
        """Delete a document from the vector store"""
        try:
            self.collection.delete(ids=[doc_id])
            return True
            
        except Exception as e:
            raise Exception(f"Failed to delete document: {str(e)}")
    
    def delete_case_documents(self, case_id: str) -> int:
        """Delete all documents for a case"""
        try:
            # Get all document IDs for the case
            results = self.collection.get(
                where={"case_id": case_id}
            )
            
            if results['ids']:
                self.collection.delete(ids=results['ids'])
                return len(results['ids'])
            
            return 0
            
        except Exception as e:
            raise Exception(f"Failed to delete case documents: {str(e)}")
    
    def update_document_metadata(self, doc_id: str, metadata: Dict[str, Any]) -> bool:
        """Update document metadata"""
        try:
            # ChromaDB doesn't support direct metadata updates
            # Need to delete and re-add the document
            
            # Get current document
            result = self.collection.get(
                ids=[doc_id],
                include=['documents', 'metadatas']
            )
            
            if not result['ids']:
                return False
            
            # Update metadata
            current_metadata = result['metadatas'][0]
            current_metadata.update(metadata)
            
            # Re-add document with updated metadata
            self.collection.delete(ids=[doc_id])
            
            self.collection.add(
                ids=[doc_id],
                documents=[result['documents'][0]],
                metadatas=[current_metadata]
            )
            
            return True
            
        except Exception as e:
            raise Exception(f"Failed to update document metadata: {str(e)}")
    
    def get_stats(self) -> Dict[str, Any]:
        """Get vector store statistics"""
        try:
            # Get collection info
            collection_count = self.collection.count()
            
            # Get case counts
            all_docs = self.collection.get(include=['metadatas'])
            case_counts = {}
            doc_types = {}
            
            for metadata in all_docs['metadatas']:
                case_id = metadata.get('case_id', 'unknown')
                doc_type = metadata.get('doc_type', 'unknown')
                
                case_counts[case_id] = case_counts.get(case_id, 0) + 1
                doc_types[doc_type] = doc_types.get(doc_type, 0) + 1
            
            return {
                'total_documents': collection_count,
                'total_cases': len(case_counts),
                'documents_per_case': case_counts,
                'documents_by_type': doc_types,
                'embedding_model': self.embedding_model,
                'persist_directory': self.persist_directory
            }
            
        except Exception as e:
            return {'error': f"Failed to get stats: {str(e)}"}
    
    def rebuild_case_embeddings(self, case_id: str) -> Dict[str, Any]:
        """Rebuild embeddings for a specific case"""
        try:
            # Get current case documents
            case_docs = self.get_case_documents(case_id)
            
            if not case_docs:
                return {'message': f'No documents found for case {case_id}'}
            
            # Delete current embeddings
            deleted_count = self.delete_case_documents(case_id)
            
            # Re-add documents
            doc_data = []
            for doc in case_docs:
                doc_data.append({
                    'text': doc.page_content,
                    'metadata': doc.metadata
                })
            
            new_ids = self.add_documents_batch(doc_data)
            
            return {
                'case_id': case_id,
                'deleted_documents': deleted_count,
                'rebuilt_documents': len(new_ids),
                'new_ids': new_ids
            }
            
        except Exception as e:
            return {'error': f"Failed to rebuild case embeddings: {str(e)}"}
    
    def rebuild_all_embeddings(self) -> Dict[str, Any]:
        """Rebuild all embeddings (use with caution)"""
        try:
            # Get all documents first
            all_results = self.collection.get(include=['documents', 'metadatas'])
            
            if not all_results['ids']:
                return {'message': 'No documents to rebuild'}
            
            # Delete all documents
            self.collection.delete(ids=all_results['ids'])
            
            # Re-add all documents
            doc_data = []
            for i, doc_id in enumerate(all_results['ids']):
                doc_data.append({
                    'id': doc_id,
                    'text': all_results['documents'][i],
                    'metadata': all_results['metadatas'][i]
                })
            
            new_ids = self.add_documents_batch(doc_data)
            
            return {
                'total_documents': len(new_ids),
                'rebuilt_successfully': True
            }
            
        except Exception as e:
            return {'error': f"Failed to rebuild all embeddings: {str(e)}"}
    
    def is_healthy(self) -> bool:
        """Check if vector store is healthy"""
        try:
            # Test basic operations
            self.collection.count()
            return True
        except:
            return False
    
    def search_by_metadata(self, metadata_filter: Dict[str, Any], limit: int = 100) -> List[Document]:
        """Search documents by metadata only"""
        try:
            results = self.collection.get(
                where=metadata_filter,
                limit=limit,
                include=['documents', 'metadatas']
            )
            
            documents = []
            for i, doc_id in enumerate(results['ids']):
                documents.append(Document(
                    page_content=results['documents'][i],
                    metadata=results['metadatas'][i]
                ))
            
            return documents
            
        except Exception as e:
            raise Exception(f"Metadata search failed: {str(e)}")