import os
import hashlib
import mimetypes
from typing import Dict, Any, List, Optional
from datetime import datetime
import PyPDF2
import docx
import pandas as pd
import json
import re
from pathlib import Path

# For OCR capabilities
try:
    import pytesseract
    from PIL import Image
    OCR_AVAILABLE = True
except ImportError:
    OCR_AVAILABLE = False

# For advanced text extraction
try:
    import pdfplumber
    PDFPLUMBER_AVAILABLE = True
except ImportError:
    PDFPLUMBER_AVAILABLE = False


class DocumentProcessor:
    """
    Processes various document types for legal case management.
    Extracts text, metadata, and performs initial analysis.
    """
    
    def __init__(self):
        self.supported_formats = {
            'pdf': self._process_pdf,
            'docx': self._process_docx,
            'doc': self._process_doc,
            'txt': self._process_text,
            'csv': self._process_csv,
            'json': self._process_json,
            'png': self._process_image,
            'jpg': self._process_image,
            'jpeg': self._process_image,
            'tiff': self._process_image
        }
        
        # Legal document type patterns
        self.doc_type_patterns = {
            'motion': r'(?i)(motion\s+(to|for)|memorandum\s+in\s+support)',
            'order': r'(?i)(order|judgment|decree)',
            'complaint': r'(?i)(complaint|petition|indictment|information)',
            'discovery': r'(?i)(discovery|interrogator|request\s+for\s+production|deposition)',
            'plea': r'(?i)(plea\s+(agreement|bargain|offer))',
            'police_report': r'(?i)(police\s+report|incident\s+report|arrest\s+report)',
            'witness_statement': r'(?i)(witness\s+statement|affidavit|sworn\s+statement)',
            'evidence': r'(?i)(exhibit|evidence|photograph)',
            'transcript': r'(?i)(transcript|hearing|trial\s+record)',
            'brief': r'(?i)(brief|memorandum\s+of\s+law)',
            'correspondence': r'(?i)(letter|email|correspondence)'
        }
        
        # Entity extraction patterns
        self.entity_patterns = {
            'case_number': r'(?:Case\s*(?:No\.?|Number)\s*:?\s*)([A-Z0-9\-]+)',
            'statute': r'(?:§\s*|Section\s*)(\d+(?:\.\d+)*)',
            'florida_statute': r'(?:F\.S\.|Fla\.\s*Stat\.)\s*§?\s*(\d+(?:\.\d+)*)',
            'federal_rule': r'(?:Fed\.\s*R\.\s*(?:Civ\.|Crim\.|Evid\.)\s*P\.)\s*(\d+)',
            'date': r'(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})',
            'judge': r'(?:Judge|Hon(?:orable)?\.?)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)',
            'attorney': r'(?:Attorney|Counsel|Esq\.?)\s*:?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)',
            'phone': r'(?:\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})',
            'charge': r'(?:charged?\s+with|count\s+\d+\s*:)\s*([^,\n]+)'
        }
    
    def process_file(self, file, case_id: str, doc_type: str = 'general') -> Dict[str, Any]:
        """
        Main entry point for processing documents.
        
        Args:
            file: File object or path
            case_id: Associated case ID
            doc_type: Type of document (general, motion, discovery, etc.)
            
        Returns:
            Processing result with content, metadata, and analysis
        """
        try:
            # Get file info
            if hasattr(file, 'filename'):
                filename = file.filename
                file_content = file.read()
                file_path = None
            else:
                filename = os.path.basename(str(file))
                file_path = str(file)
                with open(file_path, 'rb') as f:
                    file_content = f.read()
            
            # Determine file type
            file_extension = filename.split('.')[-1].lower()
            mime_type = mimetypes.guess_type(filename)[0]
            
            # Calculate file hash for deduplication
            file_hash = hashlib.sha256(file_content).hexdigest()
            
            # Check if processor exists for this file type
            if file_extension not in self.supported_formats:
                return {
                    'success': False,
                    'error': f'Unsupported file format: {file_extension}',
                    'filename': filename
                }
            
            # Process the file
            processor_func = self.supported_formats[file_extension]
            
            if file_path:
                result = processor_func(file_path)
            else:
                # Save temporarily for processing
                temp_path = f'/tmp/{file_hash}_{filename}'
                with open(temp_path, 'wb') as f:
                    f.write(file_content)
                result = processor_func(temp_path)
                os.remove(temp_path)
            
            # Extract legal entities and metadata
            if result['success']:
                result['entities'] = self._extract_legal_entities(result['content'])
                result['doc_classification'] = self._classify_document(result['content'])
                result['metadata'].update({
                    'case_id': case_id,
                    'doc_type': doc_type,
                    'filename': filename,
                    'file_hash': file_hash,
                    'file_size': len(file_content),
                    'mime_type': mime_type,
                    'processed_at': datetime.now().isoformat()
                })
                
                # Perform initial legal analysis
                result['legal_analysis'] = self._perform_legal_analysis(
                    result['content'],
                    result['doc_classification']
                )
            
            return result
            
        except Exception as e:
            return {
                'success': False,
                'error': f'Processing error: {str(e)}',
                'filename': filename if 'filename' in locals() else 'unknown'
            }
    
    def _process_pdf(self, file_path: str) -> Dict[str, Any]:
        """Process PDF files with multiple extraction methods."""
        content = ""
        metadata = {}
        
        try:
            # Try pdfplumber first (better for complex layouts)
            if PDFPLUMBER_AVAILABLE:
                with pdfplumber.open(file_path) as pdf:
                    metadata['pages'] = len(pdf.pages)
                    metadata['pdf_metadata'] = pdf.metadata
                    
                    for page in pdf.pages:
                        page_text = page.extract_text()
                        if page_text:
                            content += page_text + "\n\n"
                        
                        # Extract tables if present
                        tables = page.extract_tables()
                        if tables:
                            for table in tables:
                                content += "\n[TABLE]\n"
                                content += str(pd.DataFrame(table)) + "\n"
            
            # Fallback to PyPDF2
            elif content == "":
                with open(file_path, 'rb') as file:
                    pdf_reader = PyPDF2.PdfReader(file)
                    metadata['pages'] = len(pdf_reader.pages)
                    
                    for page_num, page in enumerate(pdf_reader.pages):
                        try:
                            page_text = page.extract_text()
                            if page_text:
                                content += f"\n--- Page {page_num + 1} ---\n"
                                content += page_text
                        except:
                            content += f"\n--- Page {page_num + 1}: Text extraction failed ---\n"
            
            # If still no content and OCR is available, try OCR
            if content.strip() == "" and OCR_AVAILABLE:
                content = self._ocr_pdf(file_path)
                metadata['extraction_method'] = 'OCR'
            else:
                metadata['extraction_method'] = 'text_extraction'
            
            return {
                'success': True,
                'content': content,
                'metadata': metadata,
                'format': 'pdf'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': f'PDF processing error: {str(e)}',
                'format': 'pdf'
            }
    
    def _process_docx(self, file_path: str) -> Dict[str, Any]:
        """Process Microsoft Word documents."""
        try:
            doc = docx.Document(file_path)
            content = ""
            metadata = {
                'paragraphs': len(doc.paragraphs),
                'tables': len(doc.tables),
                'sections': len(doc.sections)
            }
            
            # Extract text from paragraphs
            for para in doc.paragraphs:
                if para.text.strip():
                    content += para.text + "\n\n"
            
            # Extract text from tables
            for table in doc.tables:
                content += "\n[TABLE]\n"
                for row in table.rows:
                    row_text = [cell.text.strip() for cell in row.cells]
                    content += " | ".join(row_text) + "\n"
                content += "\n"
            
            # Extract document properties
            core_props = doc.core_properties
            metadata['properties'] = {
                'author': core_props.author,
                'created': core_props.created.isoformat() if core_props.created else None,
                'modified': core_props.modified.isoformat() if core_props.modified else None,
                'title': core_props.title,
                'subject': core_props.subject
            }
            
            return {
                'success': True,
                'content': content,
                'metadata': metadata,
                'format': 'docx'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': f'DOCX processing error: {str(e)}',
                'format': 'docx'
            }
    
    def _process_doc(self, file_path: str) -> Dict[str, Any]:
        """Process older .doc files (requires additional libraries)."""
        # For now, return an error suggesting conversion
        return {
            'success': False,
            'error': 'Legacy .doc format not supported. Please convert to .docx',
            'format': 'doc'
        }
    
    def _process_text(self, file_path: str) -> Dict[str, Any]:
        """Process plain text files."""
        try:
            with open(file_path, 'r', encoding='utf-8', errors='ignore') as file:
                content = file.read()
            
            metadata = {
                'lines': len(content.splitlines()),
                'characters': len(content),
                'words': len(content.split())
            }
            
            return {
                'success': True,
                'content': content,
                'metadata': metadata,
                'format': 'txt'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': f'Text processing error: {str(e)}',
                'format': 'txt'
            }
    
    def _process_csv(self, file_path: str) -> Dict[str, Any]:
        """Process CSV files (useful for evidence logs, witness lists, etc.)."""
        try:
            df = pd.read_csv(file_path)
            
            metadata = {
                'rows': len(df),
                'columns': len(df.columns),
                'column_names': df.columns.tolist()
            }
            
            # Convert to structured text
            content = f"CSV Data ({len(df)} rows, {len(df.columns)} columns)\n\n"
            content += "Columns: " + ", ".join(df.columns) + "\n\n"
            content += df.to_string()
            
            return {
                'success': True,
                'content': content,
                'metadata': metadata,
                'format': 'csv',
                'structured_data': df.to_dict('records')
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': f'CSV processing error: {str(e)}',
                'format': 'csv'
            }
    
    def _process_json(self, file_path: str) -> Dict[str, Any]:
        """Process JSON files."""
        try:
            with open(file_path, 'r') as file:
                data = json.load(file)
            
            # Convert to readable text
            content = json.dumps(data, indent=2)
            
            metadata = {
                'keys': list(data.keys()) if isinstance(data, dict) else None,
                'type': type(data).__name__,
                'size': len(str(data))
            }
            
            return {
                'success': True,
                'content': content,
                'metadata': metadata,
                'format': 'json',
                'structured_data': data
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': f'JSON processing error: {str(e)}',
                'format': 'json'
            }
    
    def _process_image(self, file_path: str) -> Dict[str, Any]:
        """Process image files (evidence photos, etc.)."""
        try:
            metadata = {}
            content = f"Image file: {os.path.basename(file_path)}\n"
            
            # Get image info
            if OCR_AVAILABLE:
                from PIL import Image
                with Image.open(file_path) as img:
                    metadata['dimensions'] = f"{img.width}x{img.height}"
                    metadata['mode'] = img.mode
                    metadata['format'] = img.format
                    
                    # Perform OCR on the image
                    try:
                        ocr_text = pytesseract.image_to_string(img)
                        if ocr_text.strip():
                            content += f"\nOCR Text:\n{ocr_text}"
                            metadata['has_text'] = True
                    except:
                        metadata['has_text'] = False
            
            return {
                'success': True,
                'content': content,
                'metadata': metadata,
                'format': 'image'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': f'Image processing error: {str(e)}',
                'format': 'image'
            }
    
    def _ocr_pdf(self, file_path: str) -> str:
        """Perform OCR on a PDF file."""
        if not OCR_AVAILABLE:
            return "[OCR not available]"
        
        try:
            # Convert PDF pages to images and OCR them
            from pdf2image import convert_from_path
            
            pages = convert_from_path(file_path)
            ocr_text = ""
            
            for i, page in enumerate(pages):
                ocr_text += f"\n--- Page {i + 1} (OCR) ---\n"
                ocr_text += pytesseract.image_to_string(page)
            
            return ocr_text
            
        except Exception as e:
            return f"[OCR failed: {str(e)}]"
    
    def _extract_legal_entities(self, text: str) -> Dict[str, List[str]]:
        """Extract legal entities and references from text."""
        entities = {}
        
        for entity_type, pattern in self.entity_patterns.items():
            matches = re.findall(pattern, text, re.MULTILINE)
            if matches:
                # Remove duplicates while preserving order
                unique_matches = []
                seen = set()
                for match in matches:
                    if match not in seen:
                        seen.add(match)
                        unique_matches.append(match)
                entities[entity_type] = unique_matches
        
        return entities
    
    def _classify_document(self, text: str) -> Dict[str, Any]:
        """Classify document type based on content."""
        classifications = {
            'primary_type': 'unknown',
            'confidence': 0.0,
            'secondary_types': []
        }
        
        # Check each pattern
        scores = {}
        for doc_type, pattern in self.doc_type_patterns.items():
            matches = len(re.findall(pattern, text, re.IGNORECASE))
            if matches > 0:
                scores[doc_type] = matches
        
        # Determine primary type
        if scores:
            primary_type = max(scores, key=scores.get)
            total_matches = sum(scores.values())
            
            classifications['primary_type'] = primary_type
            classifications['confidence'] = scores[primary_type] / total_matches
            
            # Get secondary types
            for doc_type, score in sorted(scores.items(), key=lambda x: x[1], reverse=True):
                if doc_type != primary_type and score > 0:
                    classifications['secondary_types'].append({
                        'type': doc_type,
                        'score': score
                    })
        
        return classifications
    
    def _perform_legal_analysis(self, text: str, classification: Dict) -> Dict[str, Any]:
        """Perform initial legal analysis of document content."""
        analysis = {
            'key_issues': [],
            'deadlines': [],
            'required_actions': [],
            'risk_indicators': []
        }
        
        # Check for deadline indicators
        deadline_patterns = [
            r'(?:must|shall|required to).*?(?:within|by|before|no later than)\s+(\d+\s+days?)',
            r'(?:deadline|due date|respond by)[:\s]+([A-Za-z]+ \d+,? \d{4})',
            r'(?:hearing|trial|conference).*?(?:scheduled|set for)[:\s]+([A-Za-z]+ \d+,? \d{4})'
        ]
        
        for pattern in deadline_patterns:
            matches = re.findall(pattern, text, re.IGNORECASE)
            for match in matches:
                analysis['deadlines'].append(match)
        
        # Check for key legal issues based on document type
        if classification['primary_type'] == 'motion':
            if re.search(r'suppress', text, re.IGNORECASE):
                analysis['key_issues'].append('Motion to Suppress - Fourth Amendment')
            if re.search(r'dismiss', text, re.IGNORECASE):
                analysis['key_issues'].append('Motion to Dismiss - Analyze grounds')
        
        # Check for risk indicators
        risk_patterns = {
            'statute_of_limitations': r'statute of limitations',
            'speedy_trial': r'speedy trial',
            'miranda': r'miranda|right to remain silent',
            'ineffective_assistance': r'ineffective assistance',
            'plea_deadline': r'plea.*?(deadline|offer.*?expires)',
            'evidence_spoliation': r'spoliation|destruction of evidence'
        }
        
        for risk_type, pattern in risk_patterns.items():
            if re.search(pattern, text, re.IGNORECASE):
                analysis['risk_indicators'].append(risk_type)
        
        # Identify required actions
        action_patterns = [
            r'(?:must|shall|required to)\s+([^.]+)',
            r'(?:failure to).*?(?:will|may)\s+result',
            r'(?:defendant|counsel)\s+(?:must|shall)\s+([^.]+)'
        ]
        
        for pattern in action_patterns[:1]:  # Limit to avoid too many matches
            matches = re.findall(pattern, text, re.IGNORECASE)
            for match in matches[:3]:  # Top 3 actions
                analysis['required_actions'].append(match.strip())
        
        return analysis
    
    def is_available(self) -> bool:
        """Check if document processor is available."""
        return True
    
    def get_supported_formats(self) -> List[str]:
        """Get list of supported file formats."""
        return list(self.supported_formats.keys())