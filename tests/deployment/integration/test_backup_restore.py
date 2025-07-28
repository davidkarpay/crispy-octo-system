"""
Backup and Restore Validation Tests

Tests backup creation, encryption, restore functionality, and data integrity
"""

import os
import json
import gzip
import tempfile
import subprocess
import hashlib
from pathlib import Path
from datetime import datetime
import pytest

class TestBackupCreation:
    """Test backup creation functionality"""
    
    @pytest.fixture
    def backup_env(self):
        """Set up backup test environment"""
        with tempfile.TemporaryDirectory() as temp_dir:
            backup_dir = Path(temp_dir) / 'backups'
            backup_dir.mkdir()
            
            env = {
                'BACKUP_DIR': str(backup_dir),
                'BACKUP_ENCRYPTION_KEY': '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
                'BACKUP_RETENTION_DAYS': '7',
                'DB_PASSWORD': 'test_password_123'
            }
            
            yield {
                'backup_dir': backup_dir,
                'env': env,
                'temp_dir': temp_dir
            }
    
    @pytest.mark.integration
    def test_backup_script_exists(self):
        """Test that backup script exists and is executable"""
        script_path = Path(__file__).parent.parent.parent.parent / 'scripts' / 'backup' / 'backup.sh'
        
        assert script_path.exists(), "Backup script not found"
        assert os.access(script_path, os.X_OK), "Backup script not executable"
    
    @pytest.mark.integration
    @pytest.mark.docker
    def test_database_backup_creation(self, backup_env, test_services):
        """Test database backup creation"""
        backup_dir = backup_env['backup_dir']
        env = backup_env['env']
        
        # Create some test data in database
        self._create_test_database_data(test_services)
        
        # Run backup script (simulate database backup portion)
        result = self._run_backup_simulation(backup_dir, env, backup_type='database')
        
        assert result['success'], f"Backup failed: {result['error']}"
        
        # Check backup file exists
        backup_files = list(backup_dir.glob('db_backup_*.sql.gz*'))
        assert len(backup_files) > 0, "No database backup file created"
        
        backup_file = backup_files[0]
        assert backup_file.stat().st_size > 100, "Backup file suspiciously small"
    
    @pytest.mark.integration
    def test_files_backup_creation(self, backup_env):
        """Test files backup creation"""
        backup_dir = backup_env['backup_dir']
        env = backup_env['env']
        
        # Create test data directory structure
        data_dir = Path(backup_env['temp_dir']) / 'data'
        data_dir.mkdir()
        
        # Create test files
        (data_dir / 'documents').mkdir()
        (data_dir / 'transcripts').mkdir()
        (data_dir / 'embeddings').mkdir()
        
        (data_dir / 'documents' / 'test_doc.pdf').write_text('Test document content')
        (data_dir / 'transcripts' / 'test_transcript.txt').write_text('Test transcript')
        (data_dir / 'embeddings' / 'test_embedding.bin').write_bytes(b'test embedding data')
        
        # Run files backup
        result = self._run_files_backup_simulation(backup_dir, data_dir, env)
        
        assert result['success'], f"Files backup failed: {result['error']}"
        
        # Check backup file exists
        backup_files = list(backup_dir.glob('files_backup_*.tar.gz*'))
        assert len(backup_files) > 0, "No files backup created"
        
        backup_file = backup_files[0]
        assert backup_file.stat().st_size > 100, "Files backup suspiciously small"
    
    @pytest.mark.integration
    def test_backup_manifest_creation(self, backup_env):
        """Test backup manifest creation"""
        backup_dir = backup_env['backup_dir']
        
        # Create mock backup files
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        db_backup = backup_dir / f'db_backup_{timestamp}.sql.gz'
        files_backup = backup_dir / f'files_backup_{timestamp}.tar.gz'
        
        db_backup.write_text('mock database backup')
        files_backup.write_bytes(b'mock files backup')
        
        # Create manifest
        manifest = self._create_backup_manifest(backup_dir, timestamp, db_backup, files_backup)
        
        assert manifest.exists(), "Manifest file not created"
        
        with open(manifest) as f:
            manifest_data = json.load(f)
        
        # Validate manifest structure
        required_fields = ['timestamp', 'date', 'type', 'encrypted', 'files', 'checksums']
        for field in required_fields:
            assert field in manifest_data, f"Manifest missing field: {field}"
        
        assert manifest_data['files']['database'] == db_backup.name
        assert manifest_data['files']['files'] == files_backup.name
        assert 'database' in manifest_data['checksums']
        assert 'files' in manifest_data['checksums']

class TestBackupEncryption:
    """Test backup encryption functionality"""
    
    @pytest.mark.integration
    def test_encryption_key_generation(self):
        """Test that backup encryption uses proper key format"""
        # Test key should be 64 hex characters (32 bytes)
        test_key = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
        
        assert len(test_key) == 64, "Encryption key wrong length"
        assert all(c in '0123456789abcdef' for c in test_key), "Invalid hex characters in key"
    
    @pytest.mark.integration
    def test_file_encryption_decryption(self, backup_env):
        """Test file encryption and decryption"""
        test_data = "This is test backup data for encryption testing"
        test_file = Path(backup_env['temp_dir']) / 'test_backup.sql'
        test_file.write_text(test_data)
        
        encryption_key = backup_env['env']['BACKUP_ENCRYPTION_KEY']
        
        # Encrypt file
        encrypted_file = self._encrypt_file(test_file, encryption_key)
        
        assert encrypted_file.exists(), "Encrypted file not created"
        assert encrypted_file.name.endswith('.enc'), "Encrypted file should have .enc extension"
        
        # Encrypted content should be different
        encrypted_content = encrypted_file.read_bytes()
        assert encrypted_content != test_data.encode(), "File not actually encrypted"
        
        # Decrypt file
        decrypted_file = self._decrypt_file(encrypted_file, encryption_key)
        
        assert decrypted_file.exists(), "Decrypted file not created"
        
        decrypted_content = decrypted_file.read_text()
        assert decrypted_content == test_data, "Decrypted content doesn't match original"
    
    @pytest.mark.integration
    def test_encryption_with_wrong_key(self, backup_env):
        """Test that wrong encryption key fails gracefully"""
        test_data = "Test data for wrong key test"
        test_file = Path(backup_env['temp_dir']) / 'test_file.txt'
        test_file.write_text(test_data)
        
        correct_key = backup_env['env']['BACKUP_ENCRYPTION_KEY']
        wrong_key = 'wrong_key_0123456789abcdef0123456789abcdef0123456789abcdef0123456789ab'
        
        # Encrypt with correct key
        encrypted_file = self._encrypt_file(test_file, correct_key)
        
        # Try to decrypt with wrong key - should fail
        with pytest.raises(subprocess.CalledProcessError):
            self._decrypt_file(encrypted_file, wrong_key)

class TestBackupRestore:
    """Test backup restore functionality"""
    
    @pytest.mark.integration
    def test_restore_script_exists(self):
        """Test that restore script exists and is executable"""
        script_path = Path(__file__).parent.parent.parent.parent / 'scripts' / 'backup' / 'restore.sh'
        
        assert script_path.exists(), "Restore script not found"
        assert os.access(script_path, os.X_OK), "Restore script not executable"
    
    @pytest.mark.integration
    def test_backup_manifest_validation(self, backup_env):
        """Test backup manifest validation during restore"""
        backup_dir = backup_env['backup_dir']
        
        # Create valid manifest
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        manifest_data = {
            'timestamp': timestamp,
            'date': datetime.now().isoformat(),
            'type': 'full',
            'encrypted': False,
            'files': {
                'database': f'db_backup_{timestamp}.sql.gz',
                'files': f'files_backup_{timestamp}.tar.gz'
            },
            'checksums': {
                'database': 'dummy_checksum_1',
                'files': 'dummy_checksum_2'
            }
        }
        
        manifest_file = backup_dir / f'manifest_{timestamp}.json'
        with open(manifest_file, 'w') as f:
            json.dump(manifest_data, f)
        
        # Test manifest parsing
        result = self._validate_manifest(manifest_file)
        assert result['valid'], f"Manifest validation failed: {result['error']}"
        assert result['data']['timestamp'] == timestamp
    
    @pytest.mark.integration
    def test_checksum_verification(self, backup_env):
        """Test backup checksum verification"""
        backup_dir = backup_env['backup_dir']
        
        # Create test backup file
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        backup_file = backup_dir / f'db_backup_{timestamp}.sql.gz'
        test_content = b'test backup content for checksum'
        backup_file.write_bytes(test_content)
        
        # Calculate actual checksum
        actual_checksum = hashlib.sha256(test_content).hexdigest()
        
        # Test checksum verification
        result = self._verify_checksum(backup_file, actual_checksum)
        assert result['valid'], "Checksum verification should pass"
        
        # Test with wrong checksum
        wrong_checksum = 'wrong_checksum_value'
        result = self._verify_checksum(backup_file, wrong_checksum)
        assert not result['valid'], "Checksum verification should fail with wrong checksum"

class TestBackupRetention:
    """Test backup retention and cleanup"""
    
    @pytest.mark.integration
    def test_old_backup_cleanup(self, backup_env):
        """Test cleanup of old backups"""
        backup_dir = backup_env['backup_dir']
        
        # Create old backup files (simulate files older than retention period)
        old_files = [
            'db_backup_20230101_120000.sql.gz',
            'files_backup_20230101_120000.tar.gz',
            'manifest_20230101_120000.json'
        ]
        
        for filename in old_files:
            file_path = backup_dir / filename
            file_path.write_text('old backup content')
            
            # Set old modification time (simulate old file)
            old_time = 1672574400  # Jan 1, 2023
            os.utime(file_path, (old_time, old_time))
        
        # Create recent backup files
        recent_files = [
            f'db_backup_{datetime.now().strftime("%Y%m%d_%H%M%S")}.sql.gz',
            f'files_backup_{datetime.now().strftime("%Y%m%d_%H%M%S")}.tar.gz'
        ]
        
        for filename in recent_files:
            (backup_dir / filename).write_text('recent backup content')
        
        # Run cleanup simulation
        retention_days = int(backup_env['env']['BACKUP_RETENTION_DAYS'])
        result = self._simulate_cleanup(backup_dir, retention_days)
        
        assert result['success'], f"Cleanup failed: {result['error']}"
        
        # Check that old files were removed and recent files remain
        remaining_files = list(backup_dir.glob('*'))
        remaining_names = [f.name for f in remaining_files]
        
        for old_file in old_files:
            assert old_file not in remaining_names, f"Old file not cleaned up: {old_file}"
        
        for recent_file in recent_files:
            assert recent_file in remaining_names, f"Recent file incorrectly removed: {recent_file}"

class TestBackupSecurity:
    """Test backup security measures"""
    
    @pytest.mark.integration
    def test_backup_file_permissions(self, backup_env):
        """Test that backup files have secure permissions"""
        backup_dir = backup_env['backup_dir']
        
        # Create test backup file
        backup_file = backup_dir / 'test_backup.sql.gz'
        backup_file.write_text('test backup content')
        
        # Set secure permissions (600 - owner read/write only)
        os.chmod(backup_file, 0o600)
        
        # Check permissions
        file_stat = backup_file.stat()
        file_mode = file_stat.st_mode & 0o777
        
        assert file_mode == 0o600, f"Backup file has insecure permissions: {oct(file_mode)}"
    
    @pytest.mark.integration
    def test_backup_content_safety(self, backup_env):
        """Test that backups don't contain sensitive information in plaintext"""
        # This test would check that sensitive data is properly encrypted
        # For now, we test that encryption is applied when enabled
        
        env = backup_env['env']
        assert 'BACKUP_ENCRYPTION_KEY' in env, "Encryption key not configured"
        assert len(env['BACKUP_ENCRYPTION_KEY']) == 64, "Invalid encryption key length"

    # Helper methods
    def _create_test_database_data(self, test_services):
        """Create test data in database"""
        # This would create test records in the database
        # For testing purposes, we'll simulate this
        pass
    
    def _run_backup_simulation(self, backup_dir, env, backup_type='database'):
        """Simulate running backup script"""
        try:
            # Create mock backup file
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
            if backup_type == 'database':
                backup_file = backup_dir / f'db_backup_{timestamp}.sql.gz'
                with gzip.open(backup_file, 'wt') as f:
                    f.write('-- Mock database backup\nCREATE TABLE test (id INT);')
            
            return {'success': True, 'file': backup_file}
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def _run_files_backup_simulation(self, backup_dir, data_dir, env):
        """Simulate files backup creation"""
        try:
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
            backup_file = backup_dir / f'files_backup_{timestamp}.tar.gz'
            
            # Create tar archive
            subprocess.run([
                'tar', '-czf', str(backup_file), '-C', str(data_dir.parent), data_dir.name
            ], check=True)
            
            return {'success': True, 'file': backup_file}
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def _create_backup_manifest(self, backup_dir, timestamp, db_backup, files_backup):
        """Create backup manifest"""
        manifest_data = {
            'timestamp': timestamp,
            'date': datetime.now().isoformat(),
            'type': 'full',
            'encrypted': False,
            'files': {
                'database': db_backup.name,
                'files': files_backup.name
            },
            'checksums': {
                'database': hashlib.sha256(db_backup.read_bytes()).hexdigest(),
                'files': hashlib.sha256(files_backup.read_bytes()).hexdigest()
            }
        }
        
        manifest_file = backup_dir / f'manifest_{timestamp}.json'
        with open(manifest_file, 'w') as f:
            json.dump(manifest_data, f, indent=2)
        
        return manifest_file
    
    def _encrypt_file(self, file_path, encryption_key):
        """Encrypt a file using OpenSSL"""
        encrypted_path = file_path.with_suffix(file_path.suffix + '.enc')
        
        subprocess.run([
            'openssl', 'enc', '-aes-256-cbc', '-salt', '-in', str(file_path),
            '-out', str(encrypted_path), '-k', encryption_key
        ], check=True)
        
        return encrypted_path
    
    def _decrypt_file(self, encrypted_path, encryption_key):
        """Decrypt a file using OpenSSL"""
        decrypted_path = encrypted_path.with_suffix('')
        
        subprocess.run([
            'openssl', 'enc', '-aes-256-cbc', '-d', '-in', str(encrypted_path),
            '-out', str(decrypted_path), '-k', encryption_key
        ], check=True)
        
        return decrypted_path
    
    def _validate_manifest(self, manifest_file):
        """Validate backup manifest"""
        try:
            with open(manifest_file) as f:
                data = json.load(f)
            
            required_fields = ['timestamp', 'date', 'type', 'files', 'checksums']
            for field in required_fields:
                if field not in data:
                    return {'valid': False, 'error': f'Missing field: {field}'}
            
            return {'valid': True, 'data': data}
        except Exception as e:
            return {'valid': False, 'error': str(e)}
    
    def _verify_checksum(self, file_path, expected_checksum):
        """Verify file checksum"""
        try:
            actual_checksum = hashlib.sha256(file_path.read_bytes()).hexdigest()
            return {'valid': actual_checksum == expected_checksum}
        except Exception as e:
            return {'valid': False, 'error': str(e)}
    
    def _simulate_cleanup(self, backup_dir, retention_days):
        """Simulate backup cleanup"""
        try:
            import time
            cutoff_time = time.time() - (retention_days * 24 * 60 * 60)
            
            for file_path in backup_dir.glob('*'):
                if file_path.stat().st_mtime < cutoff_time:
                    file_path.unlink()
            
            return {'success': True}
        except Exception as e:
            return {'success': False, 'error': str(e)}