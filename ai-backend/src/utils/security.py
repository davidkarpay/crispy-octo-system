import functools
from flask import request, jsonify
import jwt
import os
from typing import List, Optional, Dict, Any

# Security configuration
JWT_SECRET = os.getenv('JWT_SECRET', 'dev-secret-key')
AI_BACKEND_TOKEN = os.getenv('AI_BACKEND_TOKEN', 'dev-token')

def require_auth(f):
    """Decorator to require authentication for API endpoints."""
    @functools.wraps(f)
    def decorated_function(*args, **kwargs):
        # Check for bearer token
        auth_header = request.headers.get('Authorization')
        if not auth_header:
            return jsonify({
                'success': False,
                'error': 'Authorization header required'
            }), 401
        
        # Extract token
        try:
            token_type, token = auth_header.split(' ')
            if token_type.lower() != 'bearer':
                raise ValueError('Invalid token type')
        except ValueError:
            return jsonify({
                'success': False,
                'error': 'Invalid authorization header format'
            }), 401
        
        # For development, accept simple token
        if token == AI_BACKEND_TOKEN:
            return f(*args, **kwargs)
        
        # Try JWT verification
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
            request.user = payload
            return f(*args, **kwargs)
        except jwt.ExpiredSignatureError:
            return jsonify({
                'success': False,
                'error': 'Token has expired'
            }), 401
        except jwt.InvalidTokenError:
            return jsonify({
                'success': False,
                'error': 'Invalid token'
            }), 401
    
    return decorated_function

def validate_input(required_fields: List[str], optional_fields: Optional[List[str]] = None):
    """Decorator to validate required input fields."""
    def decorator(f):
        @functools.wraps(f)
        def decorated_function(*args, **kwargs):
            # Get data based on request method
            if request.method == 'GET':
                data = request.args.to_dict()
            elif request.content_type and 'application/json' in request.content_type:
                data = request.get_json() or {}
            else:
                data = request.form.to_dict()
            
            # Check required fields
            missing_fields = []
            for field in required_fields:
                if field not in data or not data[field]:
                    missing_fields.append(field)
            
            if missing_fields:
                return jsonify({
                    'success': False,
                    'error': f'Missing required fields: {", ".join(missing_fields)}'
                }), 400
            
            # Sanitize input data
            sanitized_data = {}
            all_fields = required_fields + (optional_fields or [])
            
            for field in all_fields:
                if field in data:
                    sanitized_data[field] = sanitize_input(data[field])
            
            # Add sanitized data to request
            request.validated_data = sanitized_data
            
            return f(*args, **kwargs)
        
        return decorated_function
    return decorator

def sanitize_input(value: Any) -> Any:
    """Sanitize input data to prevent injection attacks."""
    if isinstance(value, str):
        # Basic XSS prevention
        value = value.replace('<', '&lt;').replace('>', '&gt;')
        
        # Remove null bytes
        value = value.replace('\x00', '')
        
        # Limit length for security
        if len(value) > 10000:  # 10KB limit
            value = value[:10000]
    
    return value

def check_file_security(filename: str, allowed_extensions: set) -> Dict[str, Any]:
    """Check if uploaded file is secure."""
    # Check filename
    if not filename or filename == '':
        return {
            'safe': False,
            'error': 'Empty filename'
        }
    
    # Check for path traversal
    if '..' in filename or '/' in filename or '\\' in filename:
        return {
            'safe': False,
            'error': 'Invalid filename - path traversal detected'
        }
    
    # Check extension
    if '.' not in filename:
        return {
            'safe': False,
            'error': 'No file extension'
        }
    
    extension = filename.rsplit('.', 1)[1].lower()
    if extension not in allowed_extensions:
        return {
            'safe': False,
            'error': f'Unsupported file extension: {extension}'
        }
    
    # Check for suspicious patterns
    suspicious_patterns = [
        '.php', '.exe', '.bat', '.cmd', '.sh', '.ps1',
        'javascript:', 'data:', 'vbscript:'
    ]
    
    filename_lower = filename.lower()
    for pattern in suspicious_patterns:
        if pattern in filename_lower:
            return {
                'safe': False,
                'error': f'Suspicious pattern detected: {pattern}'
            }
    
    return {
        'safe': True,
        'extension': extension
    }

def rate_limit(max_requests: int = 60, window_seconds: int = 60):
    """Basic rate limiting decorator (in production, use Redis)."""
    def decorator(f):
        @functools.wraps(f)
        def decorated_function(*args, **kwargs):
            # For development, skip rate limiting
            # In production, implement proper rate limiting with Redis
            return f(*args, **kwargs)
        return decorated_function
    return decorator

def log_security_event(event_type: str, details: Dict[str, Any], request_info: Optional[Dict] = None):
    """Log security-related events."""
    import logging
    
    logger = logging.getLogger('security')
    
    if not request_info and request:
        request_info = {
            'ip': request.remote_addr,
            'user_agent': request.headers.get('User-Agent', ''),
            'endpoint': request.endpoint,
            'method': request.method
        }
    
    log_entry = {
        'event_type': event_type,
        'details': details,
        'request_info': request_info,
        'timestamp': __import__('datetime').datetime.now().isoformat()
    }
    
    if event_type in ['auth_failure', 'suspicious_activity', 'rate_limit_exceeded']:
        logger.warning(f"Security Event: {log_entry}")
    else:
        logger.info(f"Security Event: {log_entry}")

def create_audit_log(action: str, resource: str, user_id: Optional[str] = None, details: Optional[Dict] = None):
    """Create audit log entry for important actions."""
    import logging
    
    logger = logging.getLogger('audit')
    
    audit_entry = {
        'action': action,
        'resource': resource,
        'user_id': user_id,
        'details': details or {},
        'timestamp': __import__('datetime').datetime.now().isoformat(),
        'ip': request.remote_addr if request else None
    }
    
    logger.info(f"Audit Log: {audit_entry}")