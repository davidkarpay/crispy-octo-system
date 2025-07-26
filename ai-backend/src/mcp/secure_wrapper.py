#!/usr/bin/env python3
"""
Secure wrapper for 2d Chair Legal Tools Server
Applies security decorators and middleware to tool handlers.
"""

import logging
from typing import Any, Dict, Callable
from functools import wraps

from .security import (
    AuthenticationManager, AuthorizationManager, RateLimiter,
    require_authentication, require_case_access, rate_limit,
    SecurityError, SecureErrorHandler
)
from .legal_tools_server import ToolRequest, ToolResponse

logger = logging.getLogger(__name__)


class SecureToolWrapper:
    """Wrapper that applies security decorators to tool handlers"""
    
    def __init__(self, auth_manager: AuthenticationManager, 
                 authz_manager: AuthorizationManager, 
                 rate_limiter: RateLimiter):
        self.auth_manager = auth_manager
        self.authz_manager = authz_manager  
        self.rate_limiter = rate_limiter
    
    def wrap_tool_handler(self, handler: Callable, tool_name: str, 
                         requires_auth: bool = True,
                         requires_case_access: str = None,
                         requires_rate_limit: bool = True) -> Callable:
        """
        Wrap a tool handler with appropriate security decorators.
        
        Args:
            handler: Original tool handler function
            tool_name: Name of the tool
            requires_auth: Whether authentication is required
            requires_case_access: Case access level required ('read', 'write', 'admin')
            requires_rate_limit: Whether rate limiting is applied
            
        Returns:
            Wrapped handler function
        """
        
        @wraps(handler)
        def secure_wrapper(request: ToolRequest) -> ToolResponse:
            try:
                # Apply authentication if required
                if requires_auth:
                    self._authenticate_request(request)
                
                # Apply rate limiting if required
                if requires_rate_limit:
                    self._check_rate_limit(request, tool_name)
                
                # Apply case access control if required
                if requires_case_access:
                    self._check_case_access(request, requires_case_access)
                
                # Call the original handler
                result = handler(request)
                
                # Return successful response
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
                logger.error(f"Unexpected error in {tool_name}: {e}")
                safe_response = SecureErrorHandler.create_safe_error_response(e, request.request_id)
                return ToolResponse(
                    success=False,
                    data=safe_response, 
                    error=safe_response["error"],
                    request_id=request.request_id
                )
        
        return secure_wrapper
    
    def _authenticate_request(self, request: ToolRequest):
        """Authenticate the request using JWT token"""
        if not request.auth_header or not request.auth_header.startswith('Bearer '):
            from .security import AuthenticationError
            raise AuthenticationError("Authentication token required")
        
        token = request.auth_header[7:]  # Remove 'Bearer ' prefix
        payload = self.auth_manager.validate_token(token)
        
        # Add user context to request
        request.user_context = {
            'user_id': payload['user_id'],
            'bar_number': payload['bar_number'],
            'permissions': payload['permissions']
        }
    
    def _check_rate_limit(self, request: ToolRequest, tool_name: str):
        """Check rate limits for the request"""
        if not request.user_context:
            from .security import AuthorizationError
            raise AuthorizationError("User context required for rate limiting")
        
        user_id = request.user_context['user_id']
        if not self.rate_limiter.check_rate_limit(user_id, tool_name):
            from .security import AuthorizationError
            raise AuthorizationError("Rate limit exceeded - please try again later")
    
    def _check_case_access(self, request: ToolRequest, required_permission: str):
        """Check case access permissions"""
        if not request.user_context:
            from .security import AuthorizationError
            raise AuthorizationError("User context required for authorization")
        
        user_id = request.user_context['user_id']
        case_id = request.parameters.get('case_id')
        
        if not case_id:
            from .security import AuthorizationError
            raise AuthorizationError("Case ID required for this operation")
        
        if not self.authz_manager.check_case_access(user_id, case_id, required_permission):
            from .security import AuthorizationError
            raise AuthorizationError(f"Insufficient permissions for case {case_id}")


def create_security_wrapper(auth_manager: AuthenticationManager,
                          authz_manager: AuthorizationManager,
                          rate_limiter: RateLimiter) -> SecureToolWrapper:
    """Factory function to create a security wrapper"""
    return SecureToolWrapper(auth_manager, authz_manager, rate_limiter)


# Tool security configurations
TOOL_SECURITY_CONFIG = {
    'search_statutes': {
        'requires_auth': True,
        'requires_case_access': None,
        'requires_rate_limit': True
    },
    'find_case_law': {
        'requires_auth': True,
        'requires_case_access': None,
        'requires_rate_limit': True
    },
    'process_document': {
        'requires_auth': True,
        'requires_case_access': 'write',
        'requires_rate_limit': True
    },
    'transcribe_audio': {
        'requires_auth': True,
        'requires_case_access': 'write',
        'requires_rate_limit': True
    },
    'analyze_case': {
        'requires_auth': True,
        'requires_case_access': 'read',
        'requires_rate_limit': True
    },
    'generate_motion': {
        'requires_auth': True,
        'requires_case_access': 'write',
        'requires_rate_limit': True
    },
    'legal_similarity_search': {
        'requires_auth': True,
        'requires_case_access': None,  # Access checked within handler if case_id provided
        'requires_rate_limit': True
    }
}


def apply_security_to_tools(server, security_wrapper: SecureToolWrapper):
    """Apply security wrappers to all tools in a server"""
    for tool_name, tool_def in server.tools.items():
        config = TOOL_SECURITY_CONFIG.get(tool_name, {
            'requires_auth': True,
            'requires_case_access': None,
            'requires_rate_limit': True
        })
        
        # Wrap the handler with security
        original_handler = tool_def.handler
        secured_handler = security_wrapper.wrap_tool_handler(
            handler=original_handler,
            tool_name=tool_name,
            **config
        )
        
        # Replace the handler in the tool definition
        tool_def.handler = secured_handler
        
        logger.info(f"Applied security wrapper to tool: {tool_name}")
    
    logger.info(f"Security applied to {len(server.tools)} tools")