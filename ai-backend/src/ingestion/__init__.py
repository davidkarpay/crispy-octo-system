"""
Document Ingestion Module for 2d Chair Legal AI
Handles batch processing and ingestion of legal research documents.
"""

from .research_processor import ResearchDocumentProcessor, ResearchCategory

__all__ = [
    'ResearchDocumentProcessor',
    'ResearchCategory'
]