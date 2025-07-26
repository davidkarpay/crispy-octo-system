"""
Security module for 2d Chair Legal MCP Server
Implements critical security controls for legal AI operations.
"""

import re
import jwt
import hashlib
import time
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional, Set
from datetime import datetime, timedelta
from functools import wraps
from collections import defaultdict

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class SecurityError(Exception):
    """Base class for security-related errors"""
    pass


class AuthenticationError(SecurityError):
    """Authentication failed"""
    pass


class AuthorizationError(SecurityError):
    """Authorization denied"""
    pass


class PrivilegeViolationError(SecurityError):
    """Attorney-client privilege violation detected"""
    pass


class InputValidationError(SecurityError):
    """Input validation failed"""
    pass


class SecurityValidator:
    """Comprehensive input validation and sanitization"""
    
    # File security constraints
    ALLOWED_FILE_EXTENSIONS = {'.pdf', '.docx', '.txt', '.wav', '.mp3', '.m4a', '.flac'}
    MAX_FILE_SIZE = 100 * 1024 * 1024  # 100MB
    BLOCKED_FILE_PATTERNS = [
        r'\.\./',           # Path traversal
        r'^/',              # Absolute paths
        r'~/',              # Home directory
        r'\$\{.*\}',        # Variable expansion
        r'`.*`',            # Command substitution
        r'\|',              # Pipe commands
        r'&',               # Command chaining
        r';',               # Command separation
        r'<',               # Input redirection
        r'>',               # Output redirection
    ]
    
    # Query security constraints
    MAX_QUERY_LENGTH = 2000
    MAX_CASE_ID_LENGTH = 50
    DANGEROUS_SQL_PATTERNS = [
        r'union\s+select',
        r'drop\s+table',
        r'delete\s+from',
        r'insert\s+into',
        r'update\s+.*\s+set',
        r'exec\s*\(',
        r'execute\s*\(',
        r';.*--',
        r'\/\*.*\*\/',
        r'xp_.*\(',
    ]
    
    # Code injection patterns
    CODE_INJECTION_PATTERNS = [
        r'<script.*?>.*?</script>',
        r'javascript:',
        r'eval\s*\(',
        r'exec\s*\(',
        r'system\s*\(',
        r'os\.system',
        r'subprocess\.',
        r'__import__',
        r'getattr\s*\(',
        r'setattr\s*\(',
        r'\$\(',
        r'`[^`]*`',
    ]
    
    @classmethod
    def validate_file_path(cls, file_path: str, user_id: str, base_dir: str = "/secure/legal_docs") -> str:
        """
        Validate and sanitize file paths with strict security controls.
        
        Args:
            file_path: User-provided file path
            user_id: Authenticated user ID
            base_dir: Base directory for file operations
            
        Returns:
            Validated absolute file path
            
        Raises:
            InputValidationError: If path is invalid or dangerous
        """
        if not file_path or not isinstance(file_path, str):
            raise InputValidationError("File path is required and must be a string")
        
        # Check for dangerous patterns
        for pattern in cls.BLOCKED_FILE_PATTERNS:
            if re.search(pattern, file_path, re.IGNORECASE):
                logger.warning(f"Blocked dangerous file path pattern: {pattern} in {file_path}")
                raise InputValidationError("Invalid file path format")
        
        # Convert to Path object for safe handling
        try:
            # Remove any potential null bytes or unusual characters
            clean_path = file_path.replace('\x00', '').strip()
            path = Path(clean_path).resolve()
        except (OSError, ValueError) as e:
            raise InputValidationError(f"Invalid file path: {str(e)}")
        
        # Construct user-specific directory
        user_base = Path(base_dir, user_id).resolve()
        
        # Ensure path is within user's allowed directory
        try:
            path.relative_to(user_base)
        except ValueError:
            logger.warning(f"Path traversal attempt by user {user_id}: {file_path}")
            raise InputValidationError("File access denied - path outside allowed directory")
        
        # Check file extension
        if path.suffix.lower() not in cls.ALLOWED_FILE_EXTENSIONS:
            raise InputValidationError(f"File type '{path.suffix}' not allowed")
        
        # Check if file exists and is readable
        if not path.exists():
            raise InputValidationError("File not found")
        
        if not path.is_file():
            raise InputValidationError("Path is not a file")
        
        # Check file size
        try:
            file_size = path.stat().st_size
            if file_size > cls.MAX_FILE_SIZE:
                raise InputValidationError(f"File too large: {file_size} bytes (max: {cls.MAX_FILE_SIZE})")
        except OSError:
            raise InputValidationError("Cannot access file")
        
        return str(path)
    
    @classmethod
    def sanitize_query(cls, query: str) -> str:
        """
        Sanitize search queries to prevent injection attacks.
        
        Args:
            query: User-provided search query
            
        Returns:
            Sanitized query string
            
        Raises:
            InputValidationError: If query contains dangerous patterns
        """
        if not query or not isinstance(query, str):
            raise InputValidationError("Query is required and must be a string")
        
        if len(query) > cls.MAX_QUERY_LENGTH:
            raise InputValidationError(f"Query too long: {len(query)} characters (max: {cls.MAX_QUERY_LENGTH})")
        
        # Check for SQL injection patterns
        for pattern in cls.DANGEROUS_SQL_PATTERNS:
            if re.search(pattern, query, re.IGNORECASE):
                logger.warning(f"Blocked SQL injection attempt: {pattern} in query")
                raise InputValidationError("Query contains dangerous patterns")
        
        # Check for code injection patterns
        for pattern in cls.CODE_INJECTION_PATTERNS:
            if re.search(pattern, query, re.IGNORECASE):
                logger.warning(f"Blocked code injection attempt: {pattern} in query")
                raise InputValidationError("Query contains executable code")
        
        # Remove null bytes and control characters
        sanitized = re.sub(r'[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]', '', query)
        
        # Limit special characters
        sanitized = re.sub(r'[<>"\']', '', sanitized)
        
        return sanitized.strip()
    
    @classmethod
    def validate_case_id(cls, case_id: str) -> str:
        """
        Validate case ID format and length.
        
        Args:
            case_id: User-provided case ID
            
        Returns:
            Validated case ID
            
        Raises:
            InputValidationError: If case ID is invalid
        """
        if not case_id or not isinstance(case_id, str):
            raise InputValidationError("Case ID is required and must be a string")
        
        if len(case_id) > cls.MAX_CASE_ID_LENGTH:
            raise InputValidationError(f"Case ID too long: {len(case_id)} characters")
        
        # Only allow alphanumeric, hyphens, and underscores
        if not re.match(r'^[A-Za-z0-9\-_]+$', case_id):
            raise InputValidationError("Case ID contains invalid characters")
        
        return case_id.upper()
    
    @classmethod
    def validate_integer_param(cls, value: Any, param_name: str, min_val: int = 1, max_val: int = 100) -> int:
        """
        Validate integer parameters with bounds checking.
        
        Args:
            value: Parameter value to validate
            param_name: Name of parameter for error messages
            min_val: Minimum allowed value
            max_val: Maximum allowed value
            
        Returns:
            Validated integer value
            
        Raises:
            InputValidationError: If value is invalid
        """
        if value is None:
            return min_val
        
        try:
            int_val = int(value)
        except (ValueError, TypeError):
            raise InputValidationError(f"{param_name} must be an integer")
        
        if not (min_val <= int_val <= max_val):
            raise InputValidationError(f"{param_name} must be between {min_val} and {max_val}")
        
        return int_val


class AuthenticationManager:
    """JWT-based authentication for legal tools"""
    
    def __init__(self, secret_key: str, token_expiry_hours: int = 8):
        self.secret_key = secret_key
        self.token_expiry = timedelta(hours=token_expiry_hours)
        self.algorithm = 'HS256'
    
    def create_token(self, user_id: str, bar_number: str, permissions: List[str]) -> str:
        """
        Create JWT token for authenticated attorney.
        
        Args:
            user_id: Unique user identifier
            bar_number: Attorney bar number
            permissions: List of permissions
            
        Returns:
            JWT token string
        """
        payload = {
            'user_id': user_id,
            'bar_number': bar_number,
            'permissions': permissions,
            'iat': datetime.utcnow(),
            'exp': datetime.utcnow() + self.token_expiry,
            'iss': '2d-chair-legal'
        }
        
        return jwt.encode(payload, self.secret_key, algorithm=self.algorithm)
    
    def validate_token(self, token: str) -> Dict[str, Any]:
        """
        Validate and decode JWT token.
        
        Args:
            token: JWT token string
            
        Returns:
            Decoded token payload
            
        Raises:
            AuthenticationError: If token is invalid
        """
        try:
            payload = jwt.decode(token, self.secret_key, algorithms=[self.algorithm])
            
            # Verify required fields
            required_fields = ['user_id', 'bar_number', 'permissions']
            for field in required_fields:
                if field not in payload:
                    raise AuthenticationError(f"Token missing required field: {field}")
            
            return payload
            
        except jwt.ExpiredSignatureError:
            raise AuthenticationError("Token has expired")
        except jwt.InvalidTokenError as e:
            raise AuthenticationError(f"Invalid token: {str(e)}")


class AuthorizationManager:
    """Case-based authorization and access control"""
    
    def __init__(self):
        # In production, this would connect to a database
        self.case_permissions = defaultdict(set)
        self.user_roles = {}
    
    def grant_case_access(self, user_id: str, case_id: str, permission: str = 'read'):
        """Grant user access to a specific case"""
        self.case_permissions[f"{user_id}:{case_id}"].add(permission)
    
    def check_case_access(self, user_id: str, case_id: str, required_permission: str = 'read') -> bool:
        """
        Check if user has permission to access case.
        
        Args:
            user_id: User identifier
            case_id: Case identifier
            required_permission: Required permission level
            
        Returns:
            True if access is allowed
        """
        user_permissions = self.case_permissions.get(f"{user_id}:{case_id}", set())
        
        # Check specific permission
        if required_permission in user_permissions:
            return True
        
        # Check for admin permission
        if 'admin' in user_permissions:
            return True
        
        # Check for write permission when read is required
        if required_permission == 'read' and 'write' in user_permissions:
            return True
        
        return False
    
    def get_user_cases(self, user_id: str) -> List[str]:
        """Get list of cases user has access to"""
        cases = []
        for key in self.case_permissions:
            if key.startswith(f"{user_id}:"):
                case_id = key.split(':', 1)[1]
                cases.append(case_id)
        return cases


class RateLimiter:
    """Rate limiting with user-specific and tool-specific limits"""
    
    def __init__(self):
        self.requests = defaultdict(list)
        self.limits = {
            # Tool-specific limits (requests, time_window_seconds)
            'search_statutes': (20, 300),      # 20 requests per 5 minutes
            'find_case_law': (15, 300),        # 15 requests per 5 minutes
            'process_document': (5, 600),      # 5 documents per 10 minutes
            'transcribe_audio': (3, 1800),     # 3 transcriptions per 30 minutes
            'analyze_case': (10, 600),         # 10 analyses per 10 minutes
            'generate_motion': (5, 3600),      # 5 motions per hour
            'legal_similarity_search': (50, 300)  # 50 searches per 5 minutes
        }
        self.global_limit = (100, 3600)  # 100 requests per hour per user
    
    def check_rate_limit(self, user_id: str, tool_name: str) -> bool:
        """
        Check if request is within rate limits.
        
        Args:
            user_id: User identifier
            tool_name: Name of tool being called
            
        Returns:
            True if request is allowed
        """
        now = time.time()
        
        # Check tool-specific limit
        if tool_name in self.limits:
            max_requests, time_window = self.limits[tool_name]
            key = f"{user_id}:{tool_name}"
            
            # Clean old requests
            self.requests[key] = [
                req_time for req_time in self.requests[key]
                if now - req_time < time_window
            ]
            
            # Check limit
            if len(self.requests[key]) >= max_requests:
                logger.warning(f"Rate limit exceeded for user {user_id} on tool {tool_name}")
                return False
            
            # Record request
            self.requests[key].append(now)
        
        # Check global limit
        global_key = f"{user_id}:global"
        max_global, global_window = self.global_limit
        
        # Clean old global requests
        self.requests[global_key] = [
            req_time for req_time in self.requests[global_key]
            if now - req_time < global_window
        ]
        
        # Check global limit
        if len(self.requests[global_key]) >= max_global:
            logger.warning(f"Global rate limit exceeded for user {user_id}")
            return False
        
        # Record global request
        self.requests[global_key].append(now)
        
        return True


class PrivilegeProtection:
    """Attorney-client privilege and work product protection"""
    
    # Patterns that may indicate privileged communications
    PRIVILEGE_PATTERNS = [
        # Attorney-client communications
        r'(?:client|defendant)\s+(?:told|said|admitted|confessed|stated)\s+(?:me|us|attorney)',
        r'(?:in\s+)?confidence(?:\s+to\s+attorney)?',
        r'attorney[- ]client\s+(?:privilege|communication)',
        r'confidential\s+(?:communication|discussion|meeting)',
        r'privileged\s+(?:information|communication)',
        
        # Work product
        r'(?:attorney\s+)?work\s+product',
        r'litigation\s+strategy',
        r'defense\s+strategy',
        r'trial\s+strategy',
        r'legal\s+strategy',
        r'attorney\s+notes',
        r'mental\s+impressions',
        r'legal\s+theories',
        
        # Sensitive legal discussions
        r'plea\s+negotiations?',
        r'settlement\s+discussions?',
        r'off[- ]the[- ]record',
        r'without\s+prejudice',
        r'for\s+settlement\s+purposes\s+only',
    ]
    
    # Client identifying information patterns
    CLIENT_INFO_PATTERNS = [
        r'(?:client|defendant)\s+name\s*:\s*\w+',
        r'(?:client|defendant)\s+(?:is|was)\s+\w+\s+\w+',
        r'social\s+security\s+number',
        r'date\s+of\s+birth',
        r'home\s+address',
        r'phone\s+number',
    ]
    
    @classmethod
    def scan_for_privilege_violations(cls, content: str) -> List[Dict[str, str]]:
        """
        Scan content for potential attorney-client privilege violations.
        
        Args:
            content: Text content to scan
            
        Returns:
            List of potential violations with details
        """
        violations = []
        
        # Check for privilege patterns
        for pattern in cls.PRIVILEGE_PATTERNS:
            matches = re.finditer(pattern, content, re.IGNORECASE | re.MULTILINE)
            for match in matches:
                violations.append({
                    'type': 'privilege_violation',
                    'pattern': pattern,
                    'match': match.group(0),
                    'position': match.start(),
                    'severity': 'high'
                })
        
        # Check for client identifying information
        for pattern in cls.CLIENT_INFO_PATTERNS:
            matches = re.finditer(pattern, content, re.IGNORECASE | re.MULTILINE)
            for match in matches:
                violations.append({
                    'type': 'client_info',
                    'pattern': pattern,
                    'match': match.group(0),
                    'position': match.start(),
                    'severity': 'medium'
                })
        
        return violations
    
    @classmethod
    def redact_privileged_content(cls, content: str, case_id: str) -> str:
        """
        Redact potentially privileged information from content.
        
        Args:
            content: Original content
            case_id: Associated case ID
            
        Returns:
            Content with privileged information redacted
        """
        redacted = content
        
        # Add work product header
        redacted = f"[ATTORNEY WORK PRODUCT - CASE {case_id}]\n{redacted}"
        
        # Redact client communications
        redacted = re.sub(
            r'(?:client|defendant)\s+(?:told|said|admitted)[^.!?]*[.!?]',
            '[CLIENT COMMUNICATION REDACTED]',
            redacted,
            flags=re.IGNORECASE
        )
        
        # Redact strategy discussions
        redacted = re.sub(
            r'(?:defense|litigation|legal)\s+strategy[^.!?]*[.!?]',
            '[STRATEGY DISCUSSION REDACTED]',
            redacted,
            flags=re.IGNORECASE
        )
        
        # Redact specific client information
        redacted = re.sub(
            r'(?:client|defendant)\s+name\s*:\s*\w+',
            '[CLIENT NAME REDACTED]',
            redacted,
            flags=re.IGNORECASE
        )
        
        return redacted


class SecureErrorHandler:
    """Secure error handling that prevents information disclosure"""
    
    SAFE_ERROR_MESSAGES = {
        InputValidationError: "Invalid input parameters provided",
        AuthenticationError: "Authentication failed",
        AuthorizationError: "Access denied - insufficient permissions",
        PrivilegeViolationError: "Content review required for privilege compliance",
        FileNotFoundError: "Requested resource not found",
        PermissionError: "Access to resource denied",
        ValueError: "Invalid parameter value",
        TypeError: "Invalid parameter type",
        ConnectionError: "Service temporarily unavailable",
        TimeoutError: "Request timed out"
    }
    
    @classmethod
    def create_safe_error_response(cls, error: Exception, request_id: str = None) -> Dict[str, Any]:
        """
        Create a sanitized error response that doesn't leak sensitive information.
        
        Args:
            error: The original exception
            request_id: Optional request identifier
            
        Returns:
            Safe response dictionary
        """
        # Log the full error internally for debugging
        logger.error(f"Tool error [Request: {request_id}]: {type(error).__name__}: {str(error)}")
        
        # Determine safe client message
        error_type = type(error)
        client_message = cls.SAFE_ERROR_MESSAGES.get(error_type, "Internal server error")
        
        # Special handling for security violations
        if isinstance(error, (InputValidationError, AuthenticationError, AuthorizationError)):
            # Log security events with more detail
            logger.warning(f"Security event [Request: {request_id}]: {error_type.__name__}: {str(error)}")
        
        return {
            "success": False,
            "error": client_message,
            "error_code": error_type.__name__,
            "request_id": request_id,
            "timestamp": datetime.utcnow().isoformat()
        }


# Security decorators for tool methods
def require_authentication(auth_manager: AuthenticationManager):
    """Decorator to require valid authentication token"""
    def decorator(func):
        @wraps(func)
        def wrapper(self, request, *args, **kwargs):
            try:
                # Extract token from request
                auth_header = getattr(request, 'auth_header', None)
                if not auth_header or not auth_header.startswith('Bearer '):
                    raise AuthenticationError("Authentication token required")
                
                token = auth_header[7:]  # Remove 'Bearer ' prefix
                
                # Validate token
                payload = auth_manager.validate_token(token)
                
                # Add user context to request
                request.user_context = {
                    'user_id': payload['user_id'],
                    'bar_number': payload['bar_number'],
                    'permissions': payload['permissions']
                }
                
                return func(self, request, *args, **kwargs)
                
            except (AuthenticationError, AuthorizationError) as e:
                return SecureErrorHandler.create_safe_error_response(e, getattr(request, 'request_id', None))
                
        return wrapper
    return decorator


def require_case_access(auth_manager: AuthorizationManager, permission: str = 'read'):
    """Decorator to require case access permission"""
    def decorator(func):
        @wraps(func)
        def wrapper(self, request, *args, **kwargs):
            try:
                user_id = request.user_context['user_id']
                case_id = request.parameters.get('case_id')
                
                if not case_id:
                    raise AuthorizationError("Case ID required for this operation")
                
                if not auth_manager.check_case_access(user_id, case_id, permission):
                    raise AuthorizationError(f"Insufficient permissions for case {case_id}")
                
                return func(self, request, *args, **kwargs)
                
            except AuthorizationError as e:
                return SecureErrorHandler.create_safe_error_response(e, getattr(request, 'request_id', None))
                
        return wrapper
    return decorator


def rate_limit(rate_limiter: RateLimiter):
    """Decorator to enforce rate limits"""
    def decorator(func):
        @wraps(func)
        def wrapper(self, request, *args, **kwargs):
            try:
                user_id = request.user_context.get('user_id')
                tool_name = func.__name__.replace('_handle_', '')
                
                if not rate_limiter.check_rate_limit(user_id, tool_name):
                    raise AuthorizationError("Rate limit exceeded - please try again later")
                
                return func(self, request, *args, **kwargs)
                
            except AuthorizationError as e:
                return SecureErrorHandler.create_safe_error_response(e, getattr(request, 'request_id', None))
                
        return wrapper
    return decorator