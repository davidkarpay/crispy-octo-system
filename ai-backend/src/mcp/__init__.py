"""
2d Chair Legal AI - MCP (Model Context Protocol) Integration
Provides secure structured tool calling interface for legal AI operations.
"""

from .legal_tools_server import SecureLegalToolsServer, ToolCategory, ToolRequest, ToolResponse
from .security import (
    SecurityValidator, AuthenticationManager, AuthorizationManager, 
    RateLimiter, PrivilegeProtection, SecureErrorHandler,
    SecurityError, AuthenticationError, AuthorizationError, 
    PrivilegeViolationError, InputValidationError
)
from .secure_wrapper import SecureToolWrapper, create_security_wrapper
from .schemas import (
    LegalJurisdiction, DocumentType, MotionType, AnalysisType,
    LegalToolResponse, LegalResearchResponse, DocumentProcessingResponse,
    TranscriptionResponse, CaseAnalysisResponse, MotionGenerationResponse,
    VectorSearchResponse, ServerInfo, LegalToolError
)

__version__ = "1.0.0"
__author__ = "2d Chair Legal AI Team"

__all__ = [
    # Server components
    "SecureLegalToolsServer",
    "ToolCategory",
    "ToolRequest", 
    "ToolResponse",
    
    # Security components
    "SecurityValidator",
    "AuthenticationManager",
    "AuthorizationManager",
    "RateLimiter",
    "PrivilegeProtection",
    "SecureErrorHandler",
    "SecureToolWrapper",
    "create_security_wrapper",
    
    # Security exceptions
    "SecurityError",
    "AuthenticationError", 
    "AuthorizationError",
    "PrivilegeViolationError",
    "InputValidationError",
    
    # Schema enums
    "LegalJurisdiction",
    "DocumentType", 
    "MotionType",
    "AnalysisType",
    
    # Response schemas
    "LegalToolResponse",
    "LegalResearchResponse",
    "DocumentProcessingResponse", 
    "TranscriptionResponse",
    "CaseAnalysisResponse",
    "MotionGenerationResponse",
    "VectorSearchResponse",
    "ServerInfo",
    "LegalToolError"
]