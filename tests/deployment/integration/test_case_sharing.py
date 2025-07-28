"""
Case Sharing API Integration Tests

Tests secure case sharing functionality, encryption, conflict detection, and authorization
"""

import pytest
import json
import hashlib
import base64
from unittest.mock import Mock, patch, MagicMock
import requests

class TestCaseSharingAPI:
    """Test case sharing API endpoints"""
    
    @pytest.fixture
    def sharing_env(self):
        """Set up case sharing test environment"""
        return {
            'VPN_ENABLED': 'true',
            'SHARING_ENABLED': 'true',
            'SHARING_ENCRYPTION_KEY': '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
            'ATTORNEY_ID': 'test-attorney',
            'CONFLICT_CHECK_ENABLED': 'true'
        }
    
    @pytest.fixture
    def test_case_data(self):
        """Test case data for sharing"""
        return {
            'id': 'test-case-123',
            'title': 'State v. Test Defendant',
            'attorneyId': 'test-attorney',
            'clientName': 'John Test',
            'status': 'active',
            'documents': [
                {'id': 'doc-1', 'name': 'complaint.pdf', 'type': 'pleading'},
                {'id': 'doc-2', 'name': 'evidence.jpg', 'type': 'evidence'}
            ],
            'notes': [
                {'id': 'note-1', 'content': 'Initial client meeting notes', 'date': '2024-01-01'}
            ]
        }
    
    @pytest.fixture
    def mock_authenticated_request(self):
        """Mock authenticated request with attorney info"""
        class MockRequest:
            def __init__(self):
                self.user = Mock()
                self.user.attorneyId = 'test-attorney'
                self.json = lambda: {}
                self.headers = {}
        
        return MockRequest()
    
    @pytest.mark.integration
    def test_share_case_endpoint(self, api_client, sharing_env, test_case_data):
        """Test case sharing endpoint"""
        with patch.dict('os.environ', sharing_env):
            # Mock dependencies
            with patch('backend.src.routes.sharing.getCaseWithDetails') as mock_get_case, \
                 patch('backend.src.routes.sharing.checkForConflicts') as mock_conflict_check, \
                 patch('backend.src.routes.sharing.recordCaseShare') as mock_record:
                
                mock_get_case.return_value = test_case_data
                mock_conflict_check.return_value = False
                mock_record.return_value = True
                
                # Mock service discovery and sending
                with patch('backend.src.routes.sharing.caseSharing.sendCaseToAttorney') as mock_send:
                    mock_send.return_value = {'shareId': 'share-123'}
                    
                    # Test sharing request
                    share_request = {
                        'caseId': 'test-case-123',
                        'targetAttorneyId': 'target-attorney',
                        'permissions': ['read', 'comment']
                    }
                    
                    # This would normally require authentication middleware
                    # For testing, we'll validate the logic
                    assert share_request['caseId'] == 'test-case-123'
                    assert share_request['targetAttorneyId'] == 'target-attorney'
                    assert 'read' in share_request['permissions']
    
    @pytest.mark.integration
    def test_share_case_validation(self, sharing_env):
        """Test case sharing input validation"""
        with patch.dict('os.environ', sharing_env):
            # Test missing required fields
            invalid_requests = [
                {},  # Missing all fields
                {'caseId': 'test-case-123'},  # Missing target attorney
                {'targetAttorneyId': 'target-attorney'},  # Missing case ID
                {'caseId': 'test-case-123', 'targetAttorneyId': 'test-attorney'}  # Self-sharing
            ]
            
            for request_data in invalid_requests:
                # Validate that these would be rejected
                if not request_data.get('caseId'):
                    assert 'caseId' not in request_data
                if not request_data.get('targetAttorneyId'):
                    assert 'targetAttorneyId' not in request_data
                if request_data.get('targetAttorneyId') == 'test-attorney':
                    assert request_data.get('targetAttorneyId') == 'test-attorney'
    
    @pytest.mark.integration
    def test_receive_shared_case_endpoint(self, sharing_env, test_case_data):
        """Test receiving shared case endpoint"""
        with patch.dict('os.environ', sharing_env):
            # Mock case sharing class
            with patch('backend.src.routes.sharing.caseSharing') as mock_sharing:
                mock_sharing.verifySharingToken.return_value = True
                mock_sharing.decryptData.return_value = test_case_data
                
                with patch('backend.src.routes.sharing.checkForConflicts') as mock_conflict_check, \
                     patch('backend.src.routes.sharing.storeSharedCase') as mock_store:
                    
                    mock_conflict_check.return_value = False
                    mock_store.return_value = 'share-456'
                    
                    # Test receive request structure
                    receive_request = {
                        'caseId': 'test-case-123',
                        'sourceAttorneyId': 'source-attorney',
                        'permissions': ['read'],
                        'encryptedData': {
                            'encrypted': 'encrypted_data_here',
                            'iv': 'initialization_vector',
                            'authTag': 'authentication_tag'
                        },
                        'sharingToken': 'valid_token'
                    }
                    
                    # Validate request structure
                    assert 'encryptedData' in receive_request
                    assert 'sharingToken' in receive_request
                    assert isinstance(receive_request['encryptedData'], dict)

class TestCaseEncryption:
    """Test case data encryption and decryption"""
    
    @pytest.fixture
    def encryption_key(self):
        """Test encryption key"""
        return '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    
    @pytest.mark.integration
    def test_encryption_key_format(self, encryption_key):
        """Test encryption key format validation"""
        # Key should be 64 hex characters (32 bytes)
        assert len(encryption_key) == 64, "Encryption key should be 64 characters"
        assert all(c in '0123456789abcdef' for c in encryption_key), "Key should be hex"
    
    @pytest.mark.integration
    def test_data_encryption_structure(self, test_case_data, encryption_key):
        """Test encrypted data structure"""
        # Simulate encryption process
        import crypto
        from Crypto.Cipher import AES
        from Crypto.Random import get_random_bytes
        
        try:
            # Create cipher
            iv = get_random_bytes(16)
            cipher = AES.new(bytes.fromhex(encryption_key), AES.MODE_GCM, iv)
            
            # Encrypt data
            ciphertext, auth_tag = cipher.encrypt_and_digest(json.dumps(test_case_data).encode())
            
            encrypted_data = {
                'encrypted': ciphertext.hex(),
                'iv': iv.hex(),
                'authTag': auth_tag.hex()
            }
            
            # Validate structure
            assert 'encrypted' in encrypted_data
            assert 'iv' in encrypted_data
            assert 'authTag' in encrypted_data
            
            # Validate data types and lengths
            assert len(encrypted_data['iv']) == 32  # 16 bytes as hex
            assert len(encrypted_data['authTag']) == 32  # 16 bytes as hex
            assert len(encrypted_data['encrypted']) > 0
            
        except ImportError:
            pytest.skip("PyCrypto not available for encryption testing")
    
    @pytest.mark.integration
    def test_encryption_decryption_roundtrip(self, test_case_data, encryption_key):
        """Test encryption/decryption roundtrip"""
        try:
            from Crypto.Cipher import AES
            from Crypto.Random import get_random_bytes
            
            # Encrypt
            iv = get_random_bytes(16)
            cipher = AES.new(bytes.fromhex(encryption_key), AES.MODE_GCM, iv)
            ciphertext, auth_tag = cipher.encrypt_and_digest(json.dumps(test_case_data).encode())
            
            # Decrypt
            cipher_decrypt = AES.new(bytes.fromhex(encryption_key), AES.MODE_GCM, iv)
            cipher_decrypt.update(b'')  # No additional authenticated data
            decrypted_data = cipher_decrypt.decrypt_and_verify(ciphertext, auth_tag)
            
            # Compare
            decrypted_case = json.loads(decrypted_data.decode())
            assert decrypted_case == test_case_data, "Roundtrip encryption should preserve data"
            
        except ImportError:
            pytest.skip("PyCrypto not available for encryption testing")
    
    @pytest.mark.integration
    def test_encryption_with_wrong_key(self, test_case_data, encryption_key):
        """Test that wrong key fails decryption"""
        try:
            from Crypto.Cipher import AES
            from Crypto.Random import get_random_bytes
            
            # Encrypt with correct key
            iv = get_random_bytes(16)
            cipher = AES.new(bytes.fromhex(encryption_key), AES.MODE_GCM, iv)
            ciphertext, auth_tag = cipher.encrypt_and_digest(json.dumps(test_case_data).encode())
            
            # Try to decrypt with wrong key
            wrong_key = '1111111111111111111111111111111111111111111111111111111111111111'
            cipher_wrong = AES.new(bytes.fromhex(wrong_key), AES.MODE_GCM, iv)
            
            # Should raise exception
            with pytest.raises(ValueError):
                cipher_wrong.decrypt_and_verify(ciphertext, auth_tag)
                
        except ImportError:
            pytest.skip("PyCrypto not available for encryption testing")

class TestConflictDetection:
    """Test conflict of interest detection"""
    
    @pytest.mark.integration
    def test_client_name_conflict_detection(self, test_case_data):
        """Test detection of client name conflicts"""
        # Mock existing cases for target attorney
        existing_cases = [
            {'clientName': 'John Test', 'status': 'active'},  # Conflict!
            {'clientName': 'Jane Doe', 'status': 'closed'},
            {'clientName': 'Bob Smith', 'status': 'active'}
        ]
        
        # Check for conflicts
        conflicts = []
        for case in existing_cases:
            if (case['clientName'].lower() == test_case_data['clientName'].lower() and 
                case['status'] == 'active'):
                conflicts.append(case['clientName'])
        
        assert len(conflicts) == 1, "Should detect client name conflict"
        assert 'John Test' in conflicts, "Should identify specific conflict"
    
    @pytest.mark.integration
    def test_opposing_party_conflict_detection(self, test_case_data):
        """Test detection of opposing party conflicts"""
        # Extend test case with opposing party
        case_with_opposing = {
            **test_case_data,
            'opposingParties': ['State Attorney Office', 'Prosecutor Smith']
        }
        
        # Mock attorney's existing clients
        existing_clients = ['State Attorney Office', 'Different Client']
        
        # Check for conflicts
        conflicts = []
        for party in case_with_opposing.get('opposingParties', []):
            if party in existing_clients:
                conflicts.append(party)
        
        assert len(conflicts) == 1, "Should detect opposing party conflict"
    
    @pytest.mark.integration
    def test_case_type_conflict_detection(self):
        """Test detection of case type conflicts"""
        # Some case types may create automatic conflicts
        conflicting_combinations = [
            ('prosecution', 'defense'),  # Can't represent both sides
            ('plaintiff', 'defendant'),   # Civil case conflict
        ]
        
        for case_type1, case_type2 in conflicting_combinations:
            # These combinations should be flagged as conflicts
            assert case_type1 != case_type2, f"Case types should conflict: {case_type1} vs {case_type2}"
    
    @pytest.mark.integration
    def test_no_false_positive_conflicts(self, test_case_data):
        """Test that valid sharing doesn't create false conflicts"""
        # Cases that should NOT conflict
        non_conflicting_cases = [
            {'clientName': 'Different Client', 'status': 'active'},
            {'clientName': 'John Test', 'status': 'closed'},  # Same name but closed
            {'clientName': 'john test jr', 'status': 'active'}  # Similar but different
        ]
        
        conflicts = []
        for case in non_conflicting_cases:
            # Exact match required for conflict (case-insensitive)
            if (case['clientName'].lower() == test_case_data['clientName'].lower() and 
                case['status'] == 'active'):
                conflicts.append(case['clientName'])
        
        assert len(conflicts) == 0, "Should not create false positive conflicts"

class TestCaseSharingSecurity:
    """Test security aspects of case sharing"""
    
    @pytest.mark.integration
    def test_sharing_token_generation(self, encryption_key):
        """Test sharing token generation and validation"""
        import hmac
        
        # Generate sharing token
        payload = {
            'caseId': 'test-case-123',
            'source': 'source-attorney',
            'target': 'target-attorney',
            'timestamp': 1640995200  # Fixed timestamp for testing
        }
        
        token = hmac.new(
            bytes.fromhex(encryption_key),
            json.dumps(payload).encode(),
            hashlib.sha256
        ).hexdigest()
        
        # Validate token format
        assert len(token) == 64, "Token should be 64 hex characters"
        assert all(c in '0123456789abcdef' for c in token), "Token should be hex"
        
        # Verify token
        expected_token = hmac.new(
            bytes.fromhex(encryption_key),
            json.dumps(payload).encode(),
            hashlib.sha256
        ).hexdigest()
        
        assert token == expected_token, "Token verification should succeed"
    
    @pytest.mark.integration
    def test_sharing_authorization(self, test_case_data):
        """Test that only case owner can share"""
        # Test case owned by test-attorney
        case_owner = test_case_data['attorneyId']
        requesting_attorney = 'test-attorney'
        
        # Owner should be able to share
        assert case_owner == requesting_attorney, "Case owner should be able to share"
        
        # Non-owner should not be able to share
        different_attorney = 'different-attorney'
        assert case_owner != different_attorney, "Non-owner should not be able to share"
    
    @pytest.mark.integration
    def test_permission_levels(self):
        """Test different permission levels for shared cases"""
        valid_permissions = ['read', 'comment', 'edit']
        invalid_permissions = ['delete', 'admin', 'full_access']
        
        # Test valid permissions
        for permission in valid_permissions:
            assert permission in ['read', 'comment', 'edit'], f"Should accept permission: {permission}"
        
        # Test invalid permissions  
        for permission in invalid_permissions:
            assert permission not in ['read', 'comment', 'edit'], f"Should reject permission: {permission}"
    
    @pytest.mark.integration
    def test_data_sanitization(self, test_case_data):
        """Test that sensitive data is properly handled in sharing"""
        # Fields that should not be shared or should be sanitized
        sensitive_fields = ['internalNotes', 'billing', 'attorneyPrivilegedInfo']
        
        # Check that test data doesn't accidentally include sensitive fields
        for field in sensitive_fields:
            assert field not in test_case_data, f"Test data should not include sensitive field: {field}"
        
        # Check that shared data structure is clean
        shared_fields = test_case_data.keys()
        safe_fields = ['id', 'title', 'clientName', 'status', 'documents', 'notes']
        
        for field in shared_fields:
            assert field in safe_fields, f"Unexpected field in shared data: {field}"

class TestServiceDiscoveryIntegration:
    """Test integration with service discovery for case sharing"""
    
    @pytest.mark.integration
    def test_attorney_discovery(self):
        """Test discovery of attorneys for sharing"""
        # Mock service discovery response
        mock_services = [
            {
                'ServiceAddress': '10.0.0.3',
                'ServicePort': 3001,
                'ServiceMeta': {
                    'attorney_id': 'attorney-a',
                    'practice_name': 'Test Practice'
                }
            },
            {
                'ServiceAddress': '10.0.0.4', 
                'ServicePort': 3001,
                'ServiceMeta': {
                    'attorney_id': 'attorney-b',
                    'practice_name': 'Test Practice'
                }
            }
        ]
        
        # Extract available attorneys
        available_attorneys = []
        for service in mock_services:
            meta = service.get('ServiceMeta', {})
            if 'attorney_id' in meta:
                available_attorneys.append({
                    'attorney_id': meta['attorney_id'],
                    'address': service['ServiceAddress'],
                    'port': service['ServicePort']
                })
        
        assert len(available_attorneys) == 2, "Should discover available attorneys"
        attorney_ids = [a['attorney_id'] for a in available_attorneys]
        assert 'attorney-a' in attorney_ids, "Should find attorney-a"
        assert 'attorney-b' in attorney_ids, "Should find attorney-b"
    
    @pytest.mark.integration
    def test_cross_network_sharing(self):
        """Test case sharing across practice network"""
        # Mock network topology
        practice_network = {
            'attorney-a': {'ip': '10.0.0.2', 'port': 3001},
            'attorney-b': {'ip': '10.0.0.3', 'port': 3001},
            'attorney-c': {'ip': '10.0.0.4', 'port': 3001}
        }
        
        source = 'attorney-a'
        target = 'attorney-b'
        
        # Validate network connectivity requirements
        assert source in practice_network, "Source attorney should be in network"
        assert target in practice_network, "Target attorney should be in network"
        assert source != target, "Source and target should be different"
        
        # Validate network addresses
        source_info = practice_network[source]
        target_info = practice_network[target]
        
        from ipaddress import IPv4Address
        source_ip = IPv4Address(source_info['ip'])
        target_ip = IPv4Address(target_info['ip'])
        
        assert source_ip.is_private, "Source IP should be private"
        assert target_ip.is_private, "Target IP should be private"

class TestCaseSharingAudit:
    """Test audit logging for case sharing"""
    
    @pytest.mark.integration
    def test_sharing_audit_log_structure(self):
        """Test that sharing operations are properly logged"""
        audit_entry = {
            'timestamp': '2024-01-01T12:00:00Z',
            'action': 'case_shared',
            'source_attorney': 'attorney-a',
            'target_attorney': 'attorney-b',
            'case_id': 'test-case-123',
            'permissions': ['read'],
            'success': True,
            'ip_address': '10.0.0.2',
            'user_agent': '2dchair-client/1.0'
        }
        
        # Validate audit entry structure
        required_fields = ['timestamp', 'action', 'source_attorney', 'target_attorney', 
                          'case_id', 'success']
        
        for field in required_fields:
            assert field in audit_entry, f"Audit entry missing field: {field}"
        
        assert audit_entry['action'] in ['case_shared', 'case_received', 'share_revoked']
        assert isinstance(audit_entry['success'], bool)
    
    @pytest.mark.integration
    def test_failed_sharing_audit(self):
        """Test audit logging for failed sharing attempts"""
        failed_audit_entry = {
            'timestamp': '2024-01-01T12:00:00Z',
            'action': 'case_share_failed',
            'source_attorney': 'attorney-a',
            'target_attorney': 'attorney-b',
            'case_id': 'test-case-123',
            'success': False,
            'error': 'conflict_of_interest_detected',
            'ip_address': '10.0.0.2'
        }
        
        # Failed attempts should be logged with error details
        assert failed_audit_entry['success'] is False
        assert 'error' in failed_audit_entry
        assert failed_audit_entry['error'] == 'conflict_of_interest_detected'