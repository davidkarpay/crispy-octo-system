#!/usr/bin/env python3
"""
Research Document Processing Pipeline for 2d Chair Legal AI
Extracts, categorizes, and ingests legal research documents into the RAG system.
"""

import os
import sys
import json
import logging
import zipfile
import pandas as pd
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple
from datetime import datetime
import hashlib
import mimetypes

# Add parent directories to path for imports
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
sys.path.append(os.path.join(os.path.dirname(__file__), '../..'))

try:
    from tools.document_processor import DocumentProcessor
    from utils.enhanced_vector_store import LegalRAGPipeline
    from utils.database import DatabaseManager
except ImportError as e:
    print(f"Import error: {e}")
    print("Please ensure you're running from the ai-backend directory")
    sys.exit(1)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


class ResearchCategory:
    """Represents a legal research category with metadata"""
    
    def __init__(self, name: str, path: Path, priority: int = 5):
        self.name = name
        self.path = path
        self.priority = priority  # 1=highest, 10=lowest
        self.document_count = 0
        self.processed_count = 0
        self.errors = []
        
    def __str__(self):
        return f"Category: {self.name} ({self.document_count} docs, Priority: {self.priority})"


class ResearchDocumentProcessor:
    """Processes legal research documents for ingestion into RAG system"""
    
    # Legal document categories with processing priorities
    CATEGORY_CONFIG = {
        'Probation Violation Rehearing Bond': {
            'priority': 1,  # Highest priority - most documents (266+)
            'keywords': ['probation', 'violation', 'bond', 'vop', 'rehearing'],
            'collection': 'criminal_procedure',
            'doc_types': ['case_law', 'statute', 'motion', 'brief']
        },
        'Pretrial Detention': {
            'priority': 2,
            'keywords': ['pretrial', 'detention', 'bail', 'release', 'salerno'],
            'collection': 'criminal_procedure',
            'doc_types': ['case_law', 'statute', 'motion', 'brief']
        },
        'Odor': {
            'priority': 3,
            'keywords': ['odor', 'search', 'seizure', 'fourth amendment', 'probable cause'],
            'collection': 'constitutional_law',
            'doc_types': ['case_law', 'motion', 'brief']
        },
        'Civil Asset Forfeiture': {
            'priority': 4,
            'keywords': ['asset forfeiture', 'property', 'seizure', 'innocent owner'],
            'collection': 'civil_procedure',
            'doc_types': ['case_law', 'statute', 'motion', 'brief']
        },
        'Entrapment': {
            'priority': 5,
            'keywords': ['entrapment', 'government agent', 'inducement', 'predisposition'],
            'collection': 'defense_strategies',
            'doc_types': ['case_law', 'motion', 'brief']
        },
        'Bond': {
            'priority': 6,
            'keywords': ['bond', 'bail', 'pretrial release', 'conditions'],
            'collection': 'criminal_procedure',
            'doc_types': ['case_law', 'statute', 'motion', 'brief']
        },
        'Assault': {
            'priority': 7,
            'keywords': ['assault', 'battery', 'intent', 'elements'],
            'collection': 'criminal_law',
            'doc_types': ['case_law', 'statute', 'motion', 'brief']
        },
        'Teacher': {
            'priority': 8,  # Contains many research items but mixed topics
            'keywords': ['criminal procedure', 'contempt', 'bond schedule', 'arrest'],
            'collection': 'criminal_procedure',
            'doc_types': ['case_law', 'statute', 'motion', 'brief', 'research']
        }
    }
    
    # File type processors
    SUPPORTED_FORMATS = {
        '.pdf': 'process_pdf',
        '.docx': 'process_docx', 
        '.doc': 'process_doc',
        '.rtf': 'process_rtf',
        '.txt': 'process_txt',
        '.csv': 'process_csv',
        '.zip': 'process_zip'
    }
    
    def __init__(self, research_base_path: str = "/Users/davidkarpay/1054377/Second_Chair/crispy-octo-system/Research"):
        self.research_path = Path(research_base_path)
        self.doc_processor = DocumentProcessor()
        self.rag_pipeline = LegalRAGPipeline()
        self.db_manager = DatabaseManager()
        
        # Processing statistics
        self.stats = {
            'total_documents': 0,
            'processed_documents': 0,
            'failed_documents': 0,
            'categories_processed': 0,
            'extraction_errors': [],
            'ingestion_errors': [],
            'start_time': datetime.now(),
            'processing_time': None
        }
        
        # Create processing log
        self.processing_log = []
        
        logger.info(f"Research processor initialized with base path: {self.research_path}")
    
    def discover_research_categories(self) -> List[ResearchCategory]:
        """Discover and categorize research folders"""
        categories = []
        
        if not self.research_path.exists():
            logger.error(f"Research path does not exist: {self.research_path}")
            return categories
        
        for item in self.research_path.iterdir():
            if item.is_dir() and item.name != '.DS_Store':
                priority = self.CATEGORY_CONFIG.get(item.name, {}).get('priority', 9)
                category = ResearchCategory(item.name, item, priority)
                
                # Count documents in category
                category.document_count = self._count_documents(item)
                categories.append(category)
                
                logger.info(f"Discovered category: {category}")
        
        # Sort by priority (1 = highest priority first)
        categories.sort(key=lambda x: x.priority)
        return categories
    
    def _count_documents(self, category_path: Path) -> int:
        """Count processable documents in a category"""
        count = 0
        for file_path in category_path.rglob('*'):
            if file_path.is_file() and file_path.suffix.lower() in self.SUPPORTED_FORMATS:
                count += 1
        return count
    
    def extract_and_categorize(self, categories: List[ResearchCategory] = None, 
                             limit_per_category: int = None) -> Dict[str, Any]:
        """Extract and categorize research documents"""
        
        if categories is None:
            categories = self.discover_research_categories()
        
        extraction_results = {
            'categories': {},
            'total_extracted': 0,
            'errors': []
        }
        
        for category in categories:
            logger.info(f"Processing category: {category.name} (Priority: {category.priority})")
            
            category_results = {
                'documents': [],
                'extracted_count': 0,
                'error_count': 0,
                'errors': []
            }
            
            # Process documents in category
            processed_count = 0
            for file_path in category.path.rglob('*'):
                if file_path.is_file() and file_path.suffix.lower() in self.SUPPORTED_FORMATS:
                    
                    # Check limit
                    if limit_per_category and processed_count >= limit_per_category:
                        logger.info(f"Reached limit of {limit_per_category} documents for {category.name}")
                        break
                    
                    try:
                        doc_info = self._extract_document_info(file_path, category)
                        if doc_info:
                            category_results['documents'].append(doc_info)
                            category_results['extracted_count'] += 1
                            processed_count += 1
                            
                    except Exception as e:
                        error_msg = f"Failed to extract {file_path}: {str(e)}"
                        logger.error(error_msg)
                        category_results['errors'].append(error_msg)
                        category_results['error_count'] += 1
            
            extraction_results['categories'][category.name] = category_results
            extraction_results['total_extracted'] += category_results['extracted_count']
            
            logger.info(f"Category {category.name}: {category_results['extracted_count']} extracted, "
                       f"{category_results['error_count']} errors")
        
        return extraction_results
    
    def _extract_document_info(self, file_path: Path, category: ResearchCategory) -> Optional[Dict[str, Any]]:
        """Extract information from a single document"""
        
        try:
            # Generate document ID
            doc_id = hashlib.md5(str(file_path).encode()).hexdigest()
            
            # Get file metadata
            stat = file_path.stat()
            file_size = stat.st_size
            mod_time = datetime.fromtimestamp(stat.st_mtime)
            
            # Determine MIME type
            mime_type = mimetypes.guess_type(str(file_path))[0] or 'application/octet-stream'
            
            # Extract content based on file type
            content = self._extract_content(file_path)
            if not content:
                return None
            
            # Classify document type
            doc_type = self._classify_document_type(file_path.name, content, category)
            
            # Extract legal metadata
            legal_metadata = self._extract_legal_metadata(content, category)
            
            doc_info = {
                'id': doc_id,
                'filename': file_path.name,
                'filepath': str(file_path),
                'category': category.name,
                'file_size': file_size,
                'modified_time': mod_time.isoformat(),
                'mime_type': mime_type,
                'content': content,
                'doc_type': doc_type,
                'legal_metadata': legal_metadata,
                'processing_priority': category.priority,
                'extracted_at': datetime.now().isoformat()
            }
            
            return doc_info
            
        except Exception as e:
            logger.error(f"Error extracting document info from {file_path}: {e}")
            return None
    
    def _extract_content(self, file_path: Path) -> Optional[str]:
        """Extract text content from file based on type"""
        
        file_ext = file_path.suffix.lower()
        
        try:
            if file_ext == '.pdf':
                return self._extract_pdf_content(file_path)
            elif file_ext in ['.docx', '.doc']:
                return self._extract_word_content(file_path)
            elif file_ext == '.rtf':
                return self._extract_rtf_content(file_path)
            elif file_ext == '.txt':
                return self._extract_text_content(file_path)
            elif file_ext == '.csv':
                return self._extract_csv_content(file_path)
            elif file_ext == '.zip':
                return self._extract_zip_content(file_path)
            else:
                logger.warning(f"Unsupported file type: {file_ext}")
                return None
                
        except Exception as e:
            logger.error(f"Content extraction failed for {file_path}: {e}")
            return None
    
    def _extract_pdf_content(self, file_path: Path) -> Optional[str]:
        """Extract content from PDF files using document processor"""
        try:
            result = self.doc_processor.process_file(str(file_path), "research", "legal_research")
            return result.get('content') if result.get('success') else None
        except Exception as e:
            logger.error(f"PDF extraction failed for {file_path}: {e}")
            return None
    
    def _extract_word_content(self, file_path: Path) -> Optional[str]:
        """Extract content from Word documents"""
        try:
            result = self.doc_processor.process_file(str(file_path), "research", "legal_research") 
            return result.get('content') if result.get('success') else None
        except Exception as e:
            logger.error(f"Word extraction failed for {file_path}: {e}")
            return None
    
    def _extract_rtf_content(self, file_path: Path) -> Optional[str]:
        """Extract content from RTF files"""
        try:
            with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                content = f.read()
                # Basic RTF tag removal (simple approach)
                import re
                content = re.sub(r'\\[a-z]+\d*\s?', '', content)
                content = re.sub(r'[{}]', '', content)
                return content.strip()
        except Exception as e:
            logger.error(f"RTF extraction failed for {file_path}: {e}")
            return None
    
    def _extract_text_content(self, file_path: Path) -> Optional[str]:
        """Extract content from text files"""
        try:
            with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                return f.read()
        except Exception as e:
            logger.error(f"Text extraction failed for {file_path}: {e}")
            return None
    
    def _extract_csv_content(self, file_path: Path) -> Optional[str]:
        """Extract content from CSV files"""
        try:
            df = pd.read_csv(file_path)
            # Convert to text representation
            return df.to_string(index=False)
        except Exception as e:
            logger.error(f"CSV extraction failed for {file_path}: {e}")
            return None
    
    def _extract_zip_content(self, file_path: Path) -> Optional[str]:
        """Extract and combine content from ZIP archives"""
        try:
            combined_content = []
            with zipfile.ZipFile(file_path, 'r') as zip_file:
                for file_info in zip_file.filelist:
                    if not file_info.is_dir():
                        try:
                            file_content = zip_file.read(file_info.filename)
                            # Try to decode as text
                            text_content = file_content.decode('utf-8', errors='ignore')
                            combined_content.append(f"=== {file_info.filename} ===\n{text_content}\n")
                        except Exception as e:
                            logger.warning(f"Failed to extract {file_info.filename} from {file_path}: {e}")
            
            return '\n'.join(combined_content) if combined_content else None
            
        except Exception as e:
            logger.error(f"ZIP extraction failed for {file_path}: {e}")
            return None
    
    def _classify_document_type(self, filename: str, content: str, category: ResearchCategory) -> str:
        """Classify document type based on filename and content"""
        
        filename_lower = filename.lower()
        content_lower = content.lower() if content else ""
        
        # Check for specific document types
        if any(term in filename_lower for term in ['motion', 'objection']):
            return 'motion'
        elif any(term in filename_lower for term in ['brief', 'memorandum']):
            return 'brief'
        elif any(term in filename_lower for term in ['statute', 'rule', 'section']):
            return 'statute'
        elif any(term in filename_lower for term in ['case', 'v ', 'v.', 'court']):
            return 'case_law'
        elif 'westlaw' in filename_lower:
            return 'research'
        elif any(term in content_lower for term in ['florida statute', 'f.s.', 'section']):
            return 'statute'
        elif any(term in content_lower for term in ['court held', 'court found', 'appellant', 'appellee']):
            return 'case_law'
        else:
            return 'general'
    
    def _extract_legal_metadata(self, content: str, category: ResearchCategory) -> Dict[str, Any]:
        """Extract legal-specific metadata from content"""
        
        if not content:
            return {}
        
        metadata = {
            'jurisdiction': 'FL',  # Default to Florida
            'citations': [],
            'legal_issues': [],
            'court_level': None,
            'year': None
        }
        
        try:
            # Extract citations using regex patterns
            import re
            
            # Florida statute citations (e.g., "F.S. 784.011", "Fla. Stat. § 901.15")
            fl_statute_pattern = r'(?:F\.S\.|Fla\.\s*Stat\.|Florida\s*Statute)\.?\s*§?\s*(\d+(?:\.\d+)*(?:\([^)]+\))?)'
            fl_statutes = re.findall(fl_statute_pattern, content, re.IGNORECASE)
            metadata['citations'].extend([f"Fla. Stat. § {cite}" for cite in fl_statutes])
            
            # Federal citations (e.g., "18 U.S.C. § 1234")
            federal_pattern = r'(\d+)\s*U\.S\.C\.?\s*§?\s*(\d+(?:\([^)]+\))?)'
            federal_cites = re.findall(federal_pattern, content, re.IGNORECASE)
            metadata['citations'].extend([f"{title} U.S.C. § {section}" for title, section in federal_cites])
            
            # Case citations (e.g., "Smith v. State, 123 So.2d 45 (Fla. 1999)")
            case_pattern = r'([A-Z][^v]+)\s+v\.?\s+([^,]+),\s*(\d+\s+[^(]+\([^)]+\s+\d{4}\))'
            case_cites = re.findall(case_pattern, content)
            metadata['citations'].extend([f"{plaintiff} v. {defendant}, {citation}" 
                                        for plaintiff, defendant, citation in case_cites])
            
            # Extract year from content
            year_pattern = r'\b(19|20)\d{2}\b'
            years = re.findall(year_pattern, content)
            if years:
                metadata['year'] = max(years)  # Most recent year
            
            # Identify legal issues based on category keywords
            category_config = self.CATEGORY_CONFIG.get(category.name, {})
            keywords = category_config.get('keywords', [])
            
            for keyword in keywords:
                if keyword.lower() in content.lower():
                    metadata['legal_issues'].append(keyword)
            
            # Extract court level
            if any(term in content.lower() for term in ['florida supreme court', 'fla. supreme']):
                metadata['court_level'] = 'supreme'
            elif any(term in content.lower() for term in ['district court', 'dca', 'd.c.a.']):
                metadata['court_level'] = 'appellate'
            elif any(term in content.lower() for term in ['circuit court', 'county court']):
                metadata['court_level'] = 'trial'
            elif any(term in content.lower() for term in ['federal', 'u.s.', 'united states']):
                metadata['jurisdiction'] = 'Federal'
                metadata['court_level'] = 'federal'
        
        except Exception as e:
            logger.error(f"Legal metadata extraction failed: {e}")
        
        return metadata
    
    def setup_batch_processing_pipeline(self) -> Dict[str, Any]:
        """Set up the batch processing pipeline configuration"""
        
        pipeline_config = {
            'processing_order': [
                'Probation Violation Rehearing Bond',  # Priority 1 - Most documents
                'Pretrial Detention',                  # Priority 2 - High impact
                'Odor',                               # Priority 3 - Search & seizure
                'Civil Asset Forfeiture',             # Priority 4 - Specialized area
                'Entrapment',                         # Priority 5 - Defense strategy
                'Bond',                               # Priority 6 - Common issue
                'Assault',                            # Priority 7 - Common charges
                'Teacher'                             # Priority 8 - Mixed research
            ],
            'batch_size': 10,  # Process 10 documents at a time
            'collection_mapping': {
                category: config.get('collection', 'general')
                for category, config in self.CATEGORY_CONFIG.items()
            },
            'processing_limits': {
                'max_documents_per_category': 50,  # Limit for initial processing
                'max_file_size': 10 * 1024 * 1024,  # 10MB max per file
                'timeout_per_document': 30,  # 30 seconds max per document
            },
            'error_handling': {
                'max_retries': 3,
                'continue_on_error': True,
                'log_errors': True
            }
        }
        
        # Create processing directories
        processing_dir = Path('data/processing')
        processing_dir.mkdir(parents=True, exist_ok=True)
        
        (processing_dir / 'logs').mkdir(exist_ok=True)
        (processing_dir / 'extracted').mkdir(exist_ok=True)
        (processing_dir / 'failed').mkdir(exist_ok=True)
        
        # Save pipeline configuration
        config_file = processing_dir / 'pipeline_config.json'
        with open(config_file, 'w') as f:
            json.dump(pipeline_config, f, indent=2, default=str)
        
        logger.info(f"Batch processing pipeline configured: {config_file}")
        return pipeline_config
    
    def begin_systematic_ingestion(self, pipeline_config: Dict[str, Any] = None, 
                                 dry_run: bool = False) -> Dict[str, Any]:
        """Begin systematic ingestion of research documents"""
        
        if pipeline_config is None:
            pipeline_config = self.setup_batch_processing_pipeline()
        
        ingestion_results = {
            'batches_processed': 0,
            'documents_ingested': 0,
            'categories_completed': 0,
            'errors': [],
            'processing_log': [],
            'start_time': datetime.now().isoformat(),
            'dry_run': dry_run
        }
        
        logger.info(f"Starting systematic ingestion (dry_run={dry_run})")
        
        # Discover categories
        categories = self.discover_research_categories()
        
        # Process in priority order
        for category_name in pipeline_config['processing_order']:
            category = next((c for c in categories if c.name == category_name), None)
            if not category:
                logger.warning(f"Category not found: {category_name}")
                continue
            
            logger.info(f"Processing category: {category_name}")
            
            # Extract documents from category
            category_extraction = self.extract_and_categorize(
                [category], 
                limit_per_category=pipeline_config['processing_limits']['max_documents_per_category']
            )
            
            if not dry_run and category_extraction['total_extracted'] > 0:
                # Ingest into RAG system
                collection = pipeline_config['collection_mapping'].get(category_name, 'general')
                
                for doc_info in category_extraction['categories'][category_name]['documents']:
                    try:
                        # Create metadata for RAG ingestion (flatten complex structures)
                        citations = doc_info['legal_metadata'].get('citations', [])
                        legal_issues = doc_info['legal_metadata'].get('legal_issues', [])
                        
                        rag_metadata = {
                            'source': 'research_collection',
                            'category': doc_info['category'],
                            'doc_type': doc_info['doc_type'],
                            'filename': doc_info['filename'],
                            'jurisdiction': doc_info['legal_metadata'].get('jurisdiction', 'FL'),
                            'citations_text': '; '.join(citations) if citations else '',
                            'citation_count': len(citations),
                            'legal_issues_text': '; '.join(legal_issues) if legal_issues else '',
                            'court_level': doc_info['legal_metadata'].get('court_level') or 'unknown',
                            'year': str(doc_info['legal_metadata'].get('year') or 'unknown'),
                            'processing_priority': doc_info['processing_priority'],
                            'collection': collection,
                            'file_size': doc_info['file_size'],
                            'document_id': doc_info['id']
                        }
                        
                        # Ingest document
                        success = self.rag_pipeline.ingest_legal_document(
                            text=doc_info['content'],
                            metadata=rag_metadata
                        )
                        
                        if success:
                            ingestion_results['documents_ingested'] += 1
                        else:
                            error_msg = f"RAG ingestion failed for {doc_info['filename']}"
                            ingestion_results['errors'].append(error_msg)
                            
                    except Exception as e:
                        error_msg = f"Ingestion error for {doc_info['filename']}: {str(e)}"
                        logger.error(error_msg)
                        ingestion_results['errors'].append(error_msg)
            
            ingestion_results['categories_completed'] += 1
            ingestion_results['processing_log'].append({
                'category': category_name,
                'documents_found': category_extraction['total_extracted'],
                'timestamp': datetime.now().isoformat()
            })
        
        ingestion_results['end_time'] = datetime.now().isoformat()
        
        # Save ingestion results
        results_file = Path('data/processing/ingestion_results.json')
        with open(results_file, 'w') as f:
            json.dump(ingestion_results, f, indent=2, default=str)
        
        logger.info(f"Systematic ingestion completed: {results_file}")
        return ingestion_results


def main():
    """Main entry point for research processing"""
    import argparse
    
    parser = argparse.ArgumentParser(description="2d Chair Research Document Processor")
    parser.add_argument("--discover", action="store_true", help="Discover research categories")
    parser.add_argument("--extract", action="store_true", help="Extract and categorize documents")
    parser.add_argument("--ingest", action="store_true", help="Begin systematic ingestion")
    parser.add_argument("--dry-run", action="store_true", help="Perform dry run without ingestion")
    parser.add_argument("--category", type=str, help="Process specific category only")
    parser.add_argument("--limit", type=int, default=10, help="Limit documents per category")
    
    args = parser.parse_args()
    
    processor = ResearchDocumentProcessor()
    
    if args.discover:
        categories = processor.discover_research_categories()
        print(f"\nDiscovered {len(categories)} research categories:")
        for cat in categories:
            print(f"  {cat}")
    
    if args.extract or args.ingest:
        if args.category:
            # Process specific category
            categories = processor.discover_research_categories()
            target_category = next((c for c in categories if c.name == args.category), None)
            if target_category:
                results = processor.extract_and_categorize([target_category], args.limit)
                print(f"Extracted {results['total_extracted']} documents from {args.category}")
            else:
                print(f"Category not found: {args.category}")
        else:
            # Process all categories
            if args.ingest:
                results = processor.begin_systematic_ingestion(dry_run=args.dry_run)
                print(f"Ingestion completed: {results['documents_ingested']} documents processed")
            else:
                results = processor.extract_and_categorize(limit_per_category=args.limit)
                print(f"Extraction completed: {results['total_extracted']} documents extracted")


if __name__ == "__main__":
    main()