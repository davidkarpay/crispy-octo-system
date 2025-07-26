import os
import re
import json
from typing import List, Dict, Any, Optional, Tuple
from datetime import datetime, timedelta
import numpy as np
from collections import defaultdict
import logging

# Core dependencies
import chromadb
from langchain_community.vectorstores import Chroma
from langchain_community.embeddings import SentenceTransformerEmbeddings
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores.utils import filter_complex_metadata

# Legal-specific processing
try:
    from sentence_transformers import SentenceTransformer
    SENTENCE_TRANSFORMERS_AVAILABLE = True
except ImportError:
    SENTENCE_TRANSFORMERS_AVAILABLE = False

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class LegalDocumentChunker:
    """Specialized chunker for legal documents that respects legal structure."""
    
    def __init__(self, chunk_size: int = 1000, chunk_overlap: int = 200):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        
        # Legal document section patterns
        self.section_patterns = {
            'statute': r'§\s*\d+(?:\.\d+)*',
            'rule': r'Rule\s+\d+(?:\.\d+)*',
            'case_law': r'\d+\s+[A-Za-z.]+\s+\d+\s+\(\d{4}\)',
            'heading': r'^[A-Z\s]{3,}$',
            'paragraph': r'^\d+\.\s+',
            'subparagraph': r'^\([a-zA-Z0-9]+\)\s+',
            'quotation': r'"[^"]+"|\'[^\']+\''
        }
        
        # Initialize base text splitter
        self.base_splitter = RecursiveCharacterTextSplitter(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            separators=["\n\n", "\n", ". ", " ", ""]
        )
    
    def chunk_by_legal_sections(self, text: str, metadata: Dict[str, Any] = None) -> List[Document]:
        """Chunk document while preserving legal structure."""
        chunks = []
        metadata = metadata or {}
        
        # First, try to identify major sections
        sections = self._identify_sections(text)
        
        if sections:
            # Process each section separately
            for i, (section_type, section_text, section_metadata) in enumerate(sections):
                section_chunks = self._chunk_section(section_text, section_type)
                
                for j, chunk in enumerate(section_chunks):
                    chunk_metadata = {
                        **metadata,
                        'section_type': section_type,
                        'section_index': i,
                        'chunk_index': j,
                        'section_metadata': section_metadata
                    }
                    
                    chunks.append(Document(
                        page_content=chunk,
                        metadata=chunk_metadata
                    ))
        else:
            # Fallback to standard chunking
            base_chunks = self.base_splitter.split_text(text)
            for i, chunk in enumerate(base_chunks):
                chunk_metadata = {
                    **metadata,
                    'section_type': 'general',
                    'chunk_index': i
                }
                chunks.append(Document(
                    page_content=chunk,
                    metadata=chunk_metadata
                ))
        
        return chunks
    
    def _identify_sections(self, text: str) -> List[Tuple[str, str, Dict]]:
        """Identify major sections in legal documents."""
        sections = []
        
        # Look for numbered sections
        section_pattern = r'^\s*(\d+\.(?:\d+\.)*)\s+([A-Z][^.\n]+)(.+?)(?=^\s*\d+\.(?:\d+\.)*\s+[A-Z]|$)'
        matches = re.finditer(section_pattern, text, re.MULTILINE | re.DOTALL)
        
        for match in matches:
            section_num = match.group(1)
            section_title = match.group(2)
            section_content = match.group(3)
            
            sections.append((
                'numbered_section',
                f"{section_num} {section_title}\n{section_content}",
                {'section_number': section_num, 'title': section_title}
            ))
        
        # If no numbered sections, look for headings
        if not sections:
            heading_pattern = r'^([A-Z\s]{3,})$\n(.+?)(?=^[A-Z\s]{3,}$|$)'
            matches = re.finditer(heading_pattern, text, re.MULTILINE | re.DOTALL)
            
            for match in matches:
                heading = match.group(1).strip()
                content = match.group(2)
                
                sections.append((
                    'heading_section',
                    f"{heading}\n{content}",
                    {'heading': heading}
                ))
        
        return sections
    
    def _chunk_section(self, section_text: str, section_type: str) -> List[str]:
        """Chunk individual sections appropriately."""
        if len(section_text) <= self.chunk_size:
            return [section_text]
        
        # For legal sections, try to break at sentence boundaries
        sentences = re.split(r'(?<=[.!?])\s+', section_text)
        chunks = []
        current_chunk = ""
        
        for sentence in sentences:
            if len(current_chunk) + len(sentence) <= self.chunk_size:
                current_chunk += sentence + " "
            else:
                if current_chunk:
                    chunks.append(current_chunk.strip())
                current_chunk = sentence + " "
        
        if current_chunk:
            chunks.append(current_chunk.strip())
        
        return chunks


class CitationExtractor:
    """Extracts and processes legal citations."""
    
    def __init__(self):
        # Citation patterns for different legal sources
        self.citation_patterns = {
            'case_law': [
                r'(\d+)\s+([A-Za-z.]+(?:\s+[A-Za-z.]+)*)\s+(\d+)\s*\(([^)]+)\)',  # Standard case citation
                r'([A-Za-z]+\s+v\.\s+[A-Za-z]+),\s*(\d+\s+[A-Za-z.]+\s+\d+)',     # Case name with citation
            ],
            'statutes': [
                r'(\d+)\s+U\.S\.C\.?\s*§?\s*(\d+(?:\([a-zA-Z0-9]+\))*)',  # Federal statutes
                r'F\.S\.?\s*§?\s*(\d+(?:\.\d+)*)',                        # Florida statutes
                r'Fla\.\s*Stat\.?\s*§?\s*(\d+(?:\.\d+)*)',               # Florida statutes alt
            ],
            'rules': [
                r'(?:Fed\.\s*R\.\s*(?:Civ\.|Crim\.|Evid\.)\s*P\.)\s*(\d+(?:\([a-zA-Z0-9]+\))*)',  # Federal rules
                r'(?:Fla\.\s*R\.\s*(?:Civ\.|Crim\.)\s*P\.)\s*(\d+(?:\.[a-zA-Z0-9]+)*)',           # Florida rules
            ],
            'constitutional': [
                r'U\.S\.\s*Const\.?\s*(?:art\.|amend\.)\s*([IVX]+|\d+)',  # US Constitution
                r'Fla\.\s*Const\.?\s*(?:art\.|§)\s*([IVX]+|\d+)',        # Florida Constitution
            ]
        }
    
    def extract_all(self, text: str) -> Dict[str, List[Dict[str, Any]]]:
        """Extract all types of citations from text."""
        citations = {}
        
        for citation_type, patterns in self.citation_patterns.items():
            citations[citation_type] = []
            
            for pattern in patterns:
                matches = re.finditer(pattern, text, re.IGNORECASE)
                
                for match in matches:
                    citation_info = {
                        'raw_text': match.group(0),
                        'groups': match.groups(),
                        'start': match.start(),
                        'end': match.end(),
                        'context': text[max(0, match.start()-50):min(len(text), match.end()+50)]
                    }
                    
                    # Add specific parsing based on citation type
                    if citation_type == 'case_law':
                        citation_info.update(self._parse_case_citation(match.groups()))
                    elif citation_type == 'statutes':
                        citation_info.update(self._parse_statute_citation(match.groups()))
                    
                    citations[citation_type].append(citation_info)
        
        return citations
    
    def _parse_case_citation(self, groups: Tuple) -> Dict[str, str]:
        """Parse case law citation components."""
        return {
            'volume': groups[0] if len(groups) > 0 else '',
            'reporter': groups[1] if len(groups) > 1 else '',
            'page': groups[2] if len(groups) > 2 else '',
            'year': groups[3] if len(groups) > 3 else ''
        }
    
    def _parse_statute_citation(self, groups: Tuple) -> Dict[str, str]:
        """Parse statute citation components."""
        return {
            'section': groups[0] if len(groups) > 0 else '',
            'subsection': groups[1] if len(groups) > 1 else ''
        }


class LegalRAGPipeline:
    """Enhanced RAG pipeline specifically designed for legal document processing."""
    
    def __init__(self, persist_directory: str = None, embedding_model: str = None):
        self.persist_directory = persist_directory or os.getenv('CHROMA_PERSIST_DIRECTORY', './data/embeddings')
        
        # Use legal-specific embedding model if available
        self.embedding_model_name = embedding_model or os.getenv(
            'LEGAL_EMBEDDING_MODEL',
            'sentence-transformers/all-MiniLM-L6-v2'  # Fallback to general model
        )
        
        # Initialize components
        self.document_chunker = LegalDocumentChunker()
        self.citation_extractor = CitationExtractor()
        
        # Initialize embeddings
        self.embeddings = SentenceTransformerEmbeddings(
            model_name=self.embedding_model_name
        )
        
        # Initialize ChromaDB
        self.client = chromadb.PersistentClient(path=self.persist_directory)
        
        # Create specialized collections
        self.collections = {
            'case_documents': self._get_or_create_collection('case_documents'),
            'legal_precedents': self._get_or_create_collection('legal_precedents'),
            'statutes_rules': self._get_or_create_collection('statutes_rules'),
            'motions_briefs': self._get_or_create_collection('motions_briefs')
        }
        
        # Initialize LangChain wrappers
        self.vectorstores = {
            name: Chroma(
                client=self.client,
                collection_name=name,
                embedding_function=self.embeddings
            )
            for name in self.collections.keys()
        }
        
        logger.info(f"Initialized LegalRAGPipeline with {len(self.collections)} collections")
    
    def _get_or_create_collection(self, name: str):
        """Get or create a ChromaDB collection."""
        return self.client.get_or_create_collection(
            name=name,
            metadata={"hnsw:space": "cosine"}
        )
    
    def ingest_legal_document(self, text: str, metadata: Dict[str, Any]) -> Dict[str, Any]:
        """Ingest a legal document with specialized processing."""
        try:
            # Determine document type and collection
            doc_type = metadata.get('doc_type', 'general')
            collection_name = self._determine_collection(doc_type)
            
            # Extract citations and create knowledge graph
            citations = self.citation_extractor.extract_all(text)
            
            # Enhanced metadata with citations
            enhanced_metadata = {
                **metadata,
                'citations': citations,
                'citation_count': sum(len(cites) for cites in citations.values()),
                'processed_at': datetime.now().isoformat()
            }
            
            # Chunk document using legal-aware chunking
            chunks = self.document_chunker.chunk_by_legal_sections(text, enhanced_metadata)
            
            # Filter complex metadata from chunks to prevent ChromaDB issues
            filtered_chunks = []
            for chunk in chunks:
                # Clean metadata to only include simple types
                clean_metadata = {}
                for key, value in chunk.metadata.items():
                    if isinstance(value, (str, int, float, bool)) or value is None:
                        clean_metadata[key] = value
                    elif isinstance(value, (list, dict)):
                        # Convert complex types to strings
                        clean_metadata[key] = str(value)
                    else:
                        clean_metadata[key] = str(value)
                
                filtered_chunk = Document(
                    page_content=chunk.page_content,
                    metadata=clean_metadata
                )
                filtered_chunks.append(filtered_chunk)
            
            # Store chunks in appropriate collection
            vectorstore = self.vectorstores[collection_name]
            chunk_ids = []
            
            for i, chunk in enumerate(filtered_chunks):
                chunk_id = f"{metadata.get('case_id', 'unknown')}_{doc_type}_{i}"
                chunk.metadata['chunk_id'] = chunk_id
                
                vectorstore.add_documents([chunk], ids=[chunk_id])
                chunk_ids.append(chunk_id)
            
            # Create citation links if any
            if citations:
                self._create_citation_links(chunk_ids, citations, metadata)
            
            return {
                'success': True,
                'collection': collection_name,
                'chunks_created': len(chunks),
                'chunk_ids': chunk_ids,
                'citations_found': citations,
                'metadata': enhanced_metadata
            }
            
        except Exception as e:
            logger.error(f"Document ingestion error: {e}")
            return {
                'success': False,
                'error': str(e)
            }
    
    def _determine_collection(self, doc_type: str) -> str:
        """Determine which collection to use based on document type."""
        type_mapping = {
            'case_law': 'legal_precedents',
            'statute': 'statutes_rules',
            'rule': 'statutes_rules',
            'motion': 'motions_briefs',
            'brief': 'motions_briefs',
            'order': 'legal_precedents',
            'transcript': 'case_documents',
            'police_report': 'case_documents',
            'discovery': 'case_documents'
        }
        
        return type_mapping.get(doc_type, 'case_documents')
    
    def _create_citation_links(self, chunk_ids: List[str], citations: Dict, metadata: Dict):
        """Create relationships between documents based on citations."""
        # This would create a knowledge graph of legal relationships
        # For now, we'll store citation metadata for future graph queries
        for citation_type, citation_list in citations.items():
            for citation in citation_list:
                # Store citation relationship (simplified for now)
                citation['source_chunks'] = chunk_ids
                citation['source_case'] = metadata.get('case_id')
    
    def legal_similarity_search(self, query: str, 
                              collection_types: List[str] = None,
                              case_id: str = None,
                              date_range: Tuple[datetime, datetime] = None,
                              k: int = 5) -> List[Document]:
        """Perform legal-aware similarity search across collections."""
        
        # Default to searching all collections
        if not collection_types:
            collection_types = list(self.collections.keys())
        
        all_results = []
        
        for collection_name in collection_types:
            if collection_name not in self.vectorstores:
                continue
                
            vectorstore = self.vectorstores[collection_name]
            
            # Build search filter
            search_filter = {}
            if case_id:
                search_filter['case_id'] = case_id
            
            # Perform search
            try:
                if search_filter:
                    results = vectorstore.similarity_search_with_score(
                        query=query,
                        k=k,
                        filter=search_filter
                    )
                else:
                    results = vectorstore.similarity_search_with_score(
                        query=query,
                        k=k
                    )
                
                # Add collection info to results
                for doc, score in results:
                    doc.metadata['collection'] = collection_name
                    doc.metadata['similarity_score'] = score
                    all_results.append((doc, score))
                    
            except Exception as e:
                logger.warning(f"Search error in collection {collection_name}: {e}")
                continue
        
        # Sort by similarity score and apply filters
        all_results.sort(key=lambda x: x[1])
        
        # Apply date range filter if specified
        if date_range:
            filtered_results = []
            start_date, end_date = date_range
            
            for doc, score in all_results:
                doc_date_str = doc.metadata.get('created_at') or doc.metadata.get('processed_at')
                if doc_date_str:
                    try:
                        doc_date = datetime.fromisoformat(doc_date_str.replace('Z', '+00:00'))
                        if start_date <= doc_date <= end_date:
                            filtered_results.append((doc, score))
                    except:
                        # Include if date parsing fails
                        filtered_results.append((doc, score))
                else:
                    filtered_results.append((doc, score))
            
            all_results = filtered_results
        
        # Return top k results
        return [doc for doc, score in all_results[:k]]
    
    def find_legal_precedents(self, issue: str, jurisdiction: str = 'FL', k: int = 5) -> List[Document]:
        """Find legal precedents relevant to a specific issue."""
        
        # Enhanced query for legal precedents
        precedent_query = f"legal precedent case law {issue} {jurisdiction}"
        
        return self.legal_similarity_search(
            query=precedent_query,
            collection_types=['legal_precedents'],
            k=k
        )
    
    def find_relevant_statutes(self, legal_issue: str, jurisdiction: str = 'FL', k: int = 5) -> List[Document]:
        """Find statutes and rules relevant to a legal issue."""
        
        statute_query = f"statute rule law {legal_issue} {jurisdiction}"
        
        return self.legal_similarity_search(
            query=statute_query,
            collection_types=['statutes_rules'],
            k=k
        )
    
    def find_motion_templates(self, motion_type: str, k: int = 3) -> List[Document]:
        """Find similar motions or briefs for reference."""
        
        motion_query = f"motion brief {motion_type}"
        
        return self.legal_similarity_search(
            query=motion_query,
            collection_types=['motions_briefs'],
            k=k
        )
    
    def analyze_case_strength(self, case_id: str) -> Dict[str, Any]:
        """Analyze case strength based on similar cases and precedents."""
        
        # Get all documents for the case
        case_docs = self.legal_similarity_search(
            query="",  # Empty query to get all
            case_id=case_id,
            k=100  # Get all case documents
        )
        
        if not case_docs:
            return {'error': 'No documents found for case'}
        
        # Extract key issues from case documents
        case_text = " ".join([doc.page_content for doc in case_docs])
        
        # Find similar cases
        similar_cases = self.legal_similarity_search(
            query=case_text[:1000],  # Use first 1000 chars as query
            collection_types=['legal_precedents', 'case_documents'],
            k=10
        )
        
        # Analyze patterns in similar cases
        outcomes = defaultdict(int)
        strategies = defaultdict(int)
        
        for doc in similar_cases:
            # Extract outcome indicators (simplified)
            content = doc.page_content.lower()
            if 'dismissed' in content or 'acquitted' in content:
                outcomes['favorable'] += 1
            elif 'convicted' in content or 'guilty' in content:
                outcomes['unfavorable'] += 1
            
            # Extract strategy indicators
            if 'motion to suppress' in content:
                strategies['suppress_evidence'] += 1
            if 'constitutional violation' in content:
                strategies['constitutional_challenge'] += 1
        
        return {
            'case_id': case_id,
            'documents_analyzed': len(case_docs),
            'similar_cases_found': len(similar_cases),
            'outcome_patterns': dict(outcomes),
            'strategy_patterns': dict(strategies),
            'strength_score': self._calculate_strength_score(outcomes, strategies)
        }
    
    def _calculate_strength_score(self, outcomes: Dict, strategies: Dict) -> float:
        """Calculate a basic strength score (0-1) based on similar case outcomes."""
        total_outcomes = sum(outcomes.values())
        if total_outcomes == 0:
            return 0.5  # Neutral if no data
        
        favorable_ratio = outcomes.get('favorable', 0) / total_outcomes
        return favorable_ratio
    
    def get_collection_stats(self) -> Dict[str, Any]:
        """Get statistics for all collections."""
        stats = {}
        
        for name, collection in self.collections.items():
            try:
                count = collection.count()
                stats[name] = {
                    'document_count': count,
                    'status': 'healthy'
                }
            except Exception as e:
                stats[name] = {
                    'document_count': 0,
                    'status': 'error',
                    'error': str(e)
                }
        
        return stats
    
    def rebuild_collection(self, collection_name: str) -> Dict[str, Any]:
        """Rebuild a specific collection."""
        if collection_name not in self.collections:
            return {'error': f'Collection {collection_name} not found'}
        
        try:
            # Delete and recreate collection
            self.client.delete_collection(collection_name)
            self.collections[collection_name] = self._get_or_create_collection(collection_name)
            self.vectorstores[collection_name] = Chroma(
                client=self.client,
                collection_name=collection_name,
                embedding_function=self.embeddings
            )
            
            return {
                'success': True,
                'collection': collection_name,
                'status': 'rebuilt'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e)
            }
    
    def is_healthy(self) -> bool:
        """Check if the RAG pipeline is healthy."""
        try:
            # Test each collection
            for collection in self.collections.values():
                collection.count()
            return True
        except:
            return False