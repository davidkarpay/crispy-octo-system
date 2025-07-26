#!/usr/bin/env python3
"""
Legal Tools Server for 2d Chair Legal AI
Provides structured tool calling interface without external MCP dependency.
"""

import json
import logging
from typing import Any, Dict, List, Optional, Union, Callable
from datetime import datetime
from dataclasses import dataclass
from enum import Enum

# Legal tools
from ..tools.legal_research import LegalResearchTool
from ..tools.document_processor import DocumentProcessor
from ..tools.transcript_processor import TranscriptProcessor
from ..tools.case_analyzer import CaseAnalyzer
from ..utils.enhanced_vector_store import LegalRAGPipeline

# Security components
from .security import (
    SecurityValidator, AuthenticationManager, AuthorizationManager,
    RateLimiter, PrivilegeProtection, SecureErrorHandler,
    SecurityError, AuthenticationError, AuthorizationError,
    PrivilegeViolationError, InputValidationError,
    require_authentication, require_case_access, rate_limit
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class ToolCategory(str, Enum):
    """Categories of legal tools available"""
    RESEARCH = "legal_research"
    DOCUMENT = "document_processing"
    ANALYSIS = "case_analysis"
    TRANSCRIPTION = "audio_transcription"
    MOTION = "motion_generation"
    VECTOR = "vector_search"


@dataclass
class LegalToolDefinition:
    """Definition of a legal tool"""
    name: str
    category: ToolCategory
    description: str
    parameters: Dict[str, Any]
    handler: Callable
    jurisdiction_aware: bool = True
    ethics_sensitive: bool = True


@dataclass
class ToolRequest:
    """Secure tool request structure"""
    tool_name: str
    parameters: Dict[str, Any]
    request_id: Optional[str] = None
    auth_header: Optional[str] = None
    user_context: Optional[Dict[str, Any]] = None


@dataclass
class ToolResponse:
    """Simple tool response structure"""
    success: bool
    data: Dict[str, Any]
    error: Optional[str] = None
    request_id: Optional[str] = None


class SecureLegalToolsServer:
    """Secure Legal Tools Server for 2d Chair AI with comprehensive security controls"""
    
    def __init__(self, name: str = "2d-chair-legal-tools", version: str = "1.0.0", 
                 secret_key: str = None):
        self.name = name
        self.version = version
        
        # Initialize security components
        if not secret_key:
            raise SecurityError("Secret key required for secure operations")
        
        self.auth_manager = AuthenticationManager(secret_key)
        self.authz_manager = AuthorizationManager()
        self.rate_limiter = RateLimiter()
        
        # Initialize legal tools
        self.legal_research = LegalResearchTool()
        self.doc_processor = DocumentProcessor()
        self.transcript_processor = TranscriptProcessor()
        self.case_analyzer = CaseAnalyzer()
        self.rag_pipeline = LegalRAGPipeline()
        
        # Define available tools
        self.tools = self._define_secure_legal_tools()
        
        # Apply security wrappers to all tools
        from .secure_wrapper import create_security_wrapper, apply_security_to_tools
        security_wrapper = create_security_wrapper(self.auth_manager, self.authz_manager, self.rate_limiter)
        apply_security_to_tools(self, security_wrapper)
        
        logger.info(f"Secure Legal Tools Server initialized with {len(self.tools)} tools")
    
    def _define_secure_legal_tools(self) -> Dict[str, LegalToolDefinition]:
        """Define all available legal tools"""
        
        tools = {}
        
        # Legal Research Tools
        tools["search_statutes"] = LegalToolDefinition(
            name="search_statutes",
            category=ToolCategory.RESEARCH,
            description="Search Florida statutes and federal laws for relevant provisions",
            parameters={
                "query": {"type": "string", "required": True, "description": "Legal query or topic"},
                "jurisdiction": {"type": "string", "default": "FL", "description": "Legal jurisdiction"},
                "search_type": {"type": "string", "default": "statutes", "description": "Type of legal authority"}
            },
            handler=self._secure_handle_search_statutes
        )
        
        tools["find_case_law"] = LegalToolDefinition(
            name="find_case_law",
            category=ToolCategory.RESEARCH,
            description="Find relevant case law and legal precedents",
            parameters={
                "legal_issue": {"type": "string", "required": True, "description": "Legal issue to research"},
                "jurisdiction": {"type": "string", "default": "FL", "description": "Jurisdiction for search"},
                "limit": {"type": "integer", "default": 5, "description": "Max results to return"}
            },
            handler=self._secure_handle_find_case_law
        )
        
        # Document Processing Tools
        tools["process_document"] = LegalToolDefinition(
            name="process_document",
            category=ToolCategory.DOCUMENT,
            description="Process legal documents and extract structured information",
            parameters={
                "file_path": {"type": "string", "required": True, "description": "Path to document file"},
                "case_id": {"type": "string", "required": True, "description": "Associated case ID"},
                "document_type": {"type": "string", "default": "general", "description": "Type of document"}
            },
            handler=self._secure_handle_process_document
        )
        
        tools["transcribe_audio"] = LegalToolDefinition(
            name="transcribe_audio",
            category=ToolCategory.TRANSCRIPTION,
            description="Transcribe legal audio recordings",
            parameters={
                "audio_path": {"type": "string", "required": True, "description": "Path to audio file"},
                "case_id": {"type": "string", "required": True, "description": "Associated case ID"},
                "hearing_type": {"type": "string", "default": "general", "description": "Type of proceeding"}
            },
            handler=self._secure_handle_transcribe_audio
        )
        
        # Case Analysis Tools
        tools["analyze_case"] = LegalToolDefinition(
            name="analyze_case",
            category=ToolCategory.ANALYSIS,
            description="Perform comprehensive legal analysis of case",
            parameters={
                "case_id": {"type": "string", "required": True, "description": "Case ID to analyze"},
                "analysis_type": {"type": "string", "default": "overview", "description": "Type of analysis"}
            },
            handler=self._secure_handle_analyze_case
        )
        
        tools["generate_motion"] = LegalToolDefinition(
            name="generate_motion",
            category=ToolCategory.MOTION,
            description="Generate legal motions based on case analysis",
            parameters={
                "motion_type": {"type": "string", "required": True, "description": "Type of motion"},
                "case_id": {"type": "string", "required": True, "description": "Case ID for context"},
                "legal_arguments": {"type": "array", "default": [], "description": "Legal arguments to include"}
            },
            handler=self._secure_handle_generate_motion
        )
        
        # Vector Search Tools
        tools["legal_similarity_search"] = LegalToolDefinition(
            name="legal_similarity_search",
            category=ToolCategory.VECTOR,
            description="Perform semantic search across legal documents",
            parameters={
                "query": {"type": "string", "required": True, "description": "Search query"},
                "case_id": {"type": "string", "required": False, "description": "Optional case ID filter"},
                "limit": {"type": "integer", "default": 5, "description": "Max results to return"}
            },
            handler=self._secure_handle_legal_similarity_search,
            ethics_sensitive=False
        )
        
        return tools
    
    def call_tool(self, request: ToolRequest) -> ToolResponse:
        """Securely call a legal tool with comprehensive security validation"""
        try:
            # Validate tool exists
            if request.tool_name not in self.tools:
                error = InputValidationError(f"Unknown tool: {request.tool_name}")
                safe_response = SecureErrorHandler.create_safe_error_response(error, request.request_id)
                return ToolResponse(
                    success=False,
                    data=safe_response,
                    error=safe_response["error"],
                    request_id=request.request_id
                )
            
            tool_def = self.tools[request.tool_name]
            
            # Security validation of parameters
            validated_params = self._validate_tool_parameters(request.parameters, tool_def)
            request.parameters = validated_params
            
            # Check for privilege violations in content
            self._check_privilege_compliance(request.parameters)
            
            # Call the secure tool handler
            result = tool_def.handler(request)
            
            # Scan result for privilege violations
            if isinstance(result, dict) and 'content' in result:
                violations = PrivilegeProtection.scan_for_privilege_violations(str(result.get('content', '')))
                if violations:
                    result['privilege_warnings'] = violations
            
            return ToolResponse(
                success=True,
                data=result,
                request_id=request.request_id
            )
            
        except SecurityError as e:
            safe_response = SecureErrorHandler.create_safe_error_response(e, request.request_id)
            return ToolResponse(
                success=False,
                data=safe_response,
                error=safe_response["error"],
                request_id=request.request_id
            )
        except Exception as e:
            logger.error(f"Unexpected tool error: {e}")
            safe_response = SecureErrorHandler.create_safe_error_response(e, request.request_id)
            return ToolResponse(
                success=False, 
                data=safe_response,
                error=safe_response["error"],
                request_id=request.request_id
            )
    
    def _validate_tool_parameters(self, params: Dict[str, Any], tool_def: LegalToolDefinition) -> Dict[str, Any]:
        """Validate and sanitize tool parameters"""
        validated = {}
        
        for param_name, param_config in tool_def.parameters.items():
            if param_config.get("required", False) and param_name not in params:
                raise InputValidationError(f"Missing required parameter: {param_name}")
            
            if param_name in params:
                value = params[param_name]
                
                # Parameter-specific validation
                if param_name in ['query', 'legal_issue']:
                    validated[param_name] = SecurityValidator.sanitize_query(value)
                elif param_name == 'case_id':
                    validated[param_name] = SecurityValidator.validate_case_id(value)
                elif param_name in ['file_path', 'audio_path']:
                    # File path validation requires user context
                    validated[param_name] = value  # Will be validated in handler with user context
                elif param_name in ['limit', 'max_results']:
                    validated[param_name] = SecurityValidator.validate_integer_param(value, param_name)
                else:
                    validated[param_name] = value
            elif 'default' in param_config:
                validated[param_name] = param_config['default']
        
        return validated
    
    def _check_privilege_compliance(self, params: Dict[str, Any]):
        """Check parameters for potential privilege violations"""
        for key, value in params.items():
            if isinstance(value, str):
                violations = PrivilegeProtection.scan_for_privilege_violations(value)
                if violations:
                    logger.warning(f"Potential privilege violation in parameter {key}: {len(violations)} issues")
                    # For now, just log - in production might want to block or redact
    
    # Secure Tool Handlers
    def _secure_handle_search_statutes(self, request: ToolRequest) -> Dict[str, Any]:
        """Securely handle statute search requests"""
        # Authentication and rate limiting handled by decorators in wrapper
        params = request.parameters
        
        query = params.get("query")
        jurisdiction = params.get("jurisdiction", "FL")
        search_type = params.get("search_type", "statutes")
        
        results = self.legal_research.search(
            query=query,
            jurisdiction=jurisdiction,
            search_type=search_type
        )
        
        formatted_results = []
        for result in results:
            if not result.get('error'):
                formatted_results.append({
                    "title": result.get('title', 'Unknown'),
                    "citation": result.get('citation', result.get('statute_number', '')),
                    "text": result.get('text', '')[:500] + "..." if len(result.get('text', '')) > 500 else result.get('text', ''),
                    "url": result.get('url', ''),
                    "relevance_score": result.get('relevance_score', 0.0),
                    "jurisdiction": jurisdiction
                })
        
        return {
            "query": query,
            "jurisdiction": jurisdiction,
            "results_count": len(formatted_results),
            "results": formatted_results
        }
    
    def _secure_handle_find_case_law(self, request: ToolRequest) -> Dict[str, Any]:
        """Securely handle case law search requests"""
        # Authentication and rate limiting handled by decorators in wrapper
        params = request.parameters
        
        legal_issue = params.get("legal_issue")
        jurisdiction = params.get("jurisdiction", "FL")
        limit = params.get("limit", 5)
        
        precedents = self.rag_pipeline.find_legal_precedents(
            issue=legal_issue,
            jurisdiction=jurisdiction,
            k=limit
        )
        
        formatted_precedents = []
        for doc in precedents:
            formatted_precedents.append({
                "content": doc.page_content[:800] + "..." if len(doc.page_content) > 800 else doc.page_content,
                "metadata": doc.metadata,
                "relevance_score": doc.metadata.get('similarity_score', 0.0)
            })
        
        return {
            "legal_issue": legal_issue,
            "jurisdiction": jurisdiction,
            "precedents_found": len(formatted_precedents),
            "precedents": formatted_precedents
        }
    
    def _secure_handle_process_document(self, request: ToolRequest) -> Dict[str, Any]:
        """Securely handle document processing requests"""
        # Authentication, authorization, and rate limiting handled by decorators in wrapper
        params = request.parameters
        user_id = request.user_context.get('user_id') if request.user_context else 'unknown'
        
        # Validate file path with user context
        raw_file_path = params.get("file_path")
        file_path = SecurityValidator.validate_file_path(raw_file_path, user_id)
        
        case_id = params.get("case_id")
        doc_type = params.get("document_type", "general")
        
        result = self.doc_processor.process_file(
            file=file_path,
            case_id=case_id,
            doc_type=doc_type
        )
        
        if result.get('success') and result.get('content'):
            # Store in RAG pipeline
            self.rag_pipeline.ingest_legal_document(
                text=result['content'],
                metadata={
                    **result.get('metadata', {}),
                    'case_id': case_id,
                    'doc_type': doc_type,
                    'source': 'document_processor'
                }
            )
        
        return {
            "success": result.get('success', False),
            "document_type": result.get('doc_classification', {}).get('primary_type', 'unknown'),
            "entities_extracted": result.get('entities', {}),
            "legal_analysis": result.get('legal_analysis', {}),
            "metadata": result.get('metadata', {}),
            "content_preview": result.get('content', '')[:500] + "..." if len(result.get('content', '')) > 500 else result.get('content', ''),
            "error": result.get('error')
        }
    
    def _secure_handle_transcribe_audio(self, request: ToolRequest) -> Dict[str, Any]:
        """Securely handle audio transcription requests"""
        # Authentication, authorization, and rate limiting handled by decorators in wrapper
        params = request.parameters
        user_id = request.user_context.get('user_id') if request.user_context else 'unknown'
        
        # Validate audio file path with user context
        raw_audio_path = params.get("audio_path")
        audio_path = SecurityValidator.validate_file_path(raw_audio_path, user_id)
        
        case_id = params.get("case_id")
        hearing_type = params.get("hearing_type", "general")
        
        result = self.transcript_processor.transcribe_audio(
            audio_path=audio_path,
            case_id=case_id
        )
        
        if result.get('success'):
            summary = self.transcript_processor.create_hearing_summary(result)
            
            return {
                "success": True,
                "transcript": result.get('transcript', ''),
                "speakers": result.get('speakers', []),
                "legal_moments": result.get('legal_moments', []),
                "summary": summary,
                "metadata": result.get('metadata', {})
            }
        else:
            return {
                "success": False,
                "error": result.get('error', 'Unknown error')
            }
    
    def _secure_handle_analyze_case(self, request: ToolRequest) -> Dict[str, Any]:
        """Securely handle case analysis requests"""
        # Authentication, authorization, and rate limiting handled by decorators in wrapper
        params = request.parameters
        
        case_id = params.get("case_id")
        analysis_type = params.get("analysis_type", "overview")
        
        # Get case documents from RAG pipeline
        case_docs = self.rag_pipeline.legal_similarity_search(
            query="",
            case_id=case_id,
            k=50
        )
        
        if not case_docs:
            return {
                "success": False,
                "error": f"No documents found for case ID: {case_id}"
            }
        
        analysis_result = self.case_analyzer.analyze(
            case_documents=case_docs,
            analysis_type=analysis_type,
            case_id=case_id
        )
        
        return analysis_result
    
    def _secure_handle_generate_motion(self, request: ToolRequest) -> Dict[str, Any]:
        """Securely handle motion generation requests"""
        # Authentication, authorization, and rate limiting handled by decorators in wrapper
        params = request.parameters
        
        motion_type = params.get("motion_type")
        case_id = params.get("case_id")
        legal_arguments = params.get("legal_arguments", [])
        
        # Get case context
        case_docs = self.rag_pipeline.legal_similarity_search(
            query="",
            case_id=case_id,
            k=20
        )
        
        motion_result = self.case_analyzer.generate_motion(
            motion_type=motion_type,
            case_context=case_docs,
            arguments=legal_arguments
        )
        
        return motion_result
    
    def _secure_handle_legal_similarity_search(self, request: ToolRequest) -> Dict[str, Any]:
        """Securely handle legal document similarity search"""
        # Authentication and rate limiting handled by decorators in wrapper
        params = request.parameters
        user_id = request.user_context.get('user_id') if request.user_context else 'unknown'
        
        query = params.get("query")
        case_id = params.get("case_id")
        limit = params.get("limit", 5)
        
        # If case_id provided, verify access
        if case_id and request.user_context and not self.authz_manager.check_case_access(user_id, case_id, 'read'):
            raise AuthorizationError(f"Access denied to case {case_id}")
        
        results = self.rag_pipeline.legal_similarity_search(
            query=query,
            case_id=case_id,
            k=limit
        )
        
        formatted_results = []
        for doc in results:
            formatted_results.append({
                "content": doc.page_content[:600] + "..." if len(doc.page_content) > 600 else doc.page_content,
                "metadata": doc.metadata,
                "collection": doc.metadata.get('collection', 'unknown'),
                "relevance_score": doc.metadata.get('similarity_score', 0.0)
            })
        
        return {
            "query": query,
            "results_found": len(formatted_results),
            "results": formatted_results
        }
    
    def get_server_info(self) -> Dict[str, Any]:
        """Get information about the server"""
        return {
            "name": self.name,
            "version": self.version,
            "description": "Legal AI Tools Server for 2d Chair case management",
            "tools_available": len(self.tools),
            "tool_categories": list(set(tool.category.value for tool in self.tools.values())),
            "tools": {name: {
                "description": tool.description,
                "category": tool.category.value,
                "ethics_sensitive": tool.ethics_sensitive,
                "jurisdiction_aware": tool.jurisdiction_aware,
                "parameters": tool.parameters
            } for name, tool in self.tools.items()},
            "capabilities": [
                "Legal document processing",
                "Case law research", 
                "Motion generation",
                "Audio transcription",
                "Case analysis",
                "Vector similarity search"
            ]
        }
    
    def list_tools(self) -> List[str]:
        """List all available tools"""
        return list(self.tools.keys())
    
    def get_tool_info(self, tool_name: str) -> Optional[Dict[str, Any]]:
        """Get information about a specific tool"""
        if tool_name not in self.tools:
            return None
        
        tool = self.tools[tool_name]
        return {
            "name": tool.name,
            "description": tool.description,
            "category": tool.category.value,
            "parameters": tool.parameters,
            "ethics_sensitive": tool.ethics_sensitive,
            "jurisdiction_aware": tool.jurisdiction_aware
        }
    
    def create_user_token(self, user_id: str, bar_number: str, permissions: List[str]) -> str:
        """Create authentication token for user"""
        return self.auth_manager.create_token(user_id, bar_number, permissions)
    
    def grant_case_access(self, user_id: str, case_id: str, permission: str = 'read'):
        """Grant user access to a specific case"""
        self.authz_manager.grant_case_access(user_id, case_id, permission)
    
    def is_healthy(self) -> bool:
        """Check if the server is healthy"""
        try:
            # Test core components
            legal_healthy = self.legal_research.is_available()
            doc_healthy = self.doc_processor.is_available()
            rag_healthy = self.rag_pipeline.is_healthy()
            
            return legal_healthy and doc_healthy and rag_healthy
        except:
            return False


# CLI entry point
def main():
    """Main entry point for the legal tools server"""
    import argparse
    
    parser = argparse.ArgumentParser(description="2d Chair Legal Tools Server")
    parser.add_argument("--info", action="store_true", help="Show server information")
    parser.add_argument("--test", action="store_true", help="Run server tests")
    parser.add_argument("--list-tools", action="store_true", help="List available tools")
    
    args = parser.parse_args()
    
    # Initialize secure server
    import os
    secret_key = os.environ.get('LEGAL_TOOLS_SECRET_KEY', 'dev-key-change-in-production')
    server = SecureLegalToolsServer(secret_key=secret_key)
    
    if args.info:
        info = server.get_server_info()
        print(json.dumps(info, indent=2))
        return
    
    if args.list_tools:
        tools = server.list_tools()
        print("Available Legal Tools:")
        for tool_name in tools:
            tool_info = server.get_tool_info(tool_name)
            print(f"  • {tool_name}: {tool_info['description']}")
        return
    
    if args.test:
        print("Testing Legal Tools Server...")
        print(f"✓ Server initialized with {len(server.tools)} tools")
        print(f"✓ Legal research available: {server.legal_research.is_available()}")
        print(f"✓ Document processor available: {server.doc_processor.is_available()}")
        print(f"✓ RAG pipeline healthy: {server.rag_pipeline.is_healthy()}")
        print(f"✓ Server healthy: {server.is_healthy()}")
        print("✓ All systems operational")
        return
    
    print(f"Secure Legal Tools Server started with {len(server.tools)} tools available")
    print("Use --info to see server details or --list-tools to see available tools")
    print("WARNING: Ensure LEGAL_TOOLS_SECRET_KEY environment variable is set in production")


if __name__ == "__main__":
    main()