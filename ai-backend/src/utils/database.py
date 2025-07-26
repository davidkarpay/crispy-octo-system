import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.pool import StaticPool
from contextlib import contextmanager
import logging

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Database URL from environment (fallback to SQLite for research processing)
DATABASE_URL = os.getenv('DATABASE_URL', 'sqlite:///./data/research_processing.db')

# Create SQLAlchemy engine
engine = create_engine(
    DATABASE_URL,
    poolclass=StaticPool,
    pool_pre_ping=True,
    echo=os.getenv('DATABASE_DEBUG', 'false').lower() == 'true'
)

# Create session factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Create declarative base
Base = declarative_base()

# Session management
db_session = SessionLocal()

@contextmanager
def get_db_session():
    """Context manager for database sessions."""
    session = SessionLocal()
    try:
        yield session
        session.commit()
    except Exception as e:
        session.rollback()
        logger.error(f"Database error: {e}")
        raise
    finally:
        session.close()

def init_db():
    """Initialize database tables."""
    Base.metadata.create_all(bind=engine)

def get_db():
    """Dependency for FastAPI-style database sessions."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

class DatabaseManager:
    """Database manager for AI backend operations."""
    
    def __init__(self):
        self.engine = engine
        self.session_factory = SessionLocal
    
    def get_session(self):
        """Get a new database session."""
        return self.session_factory()
    
    def test_connection(self):
        """Test database connection."""
        try:
            with self.get_session() as session:
                session.execute('SELECT 1')
            return True
        except Exception as e:
            logger.error(f"Database connection test failed: {e}")
            return False
    
    def execute_query(self, query, params=None):
        """Execute a raw SQL query."""
        with self.get_session() as session:
            result = session.execute(query, params or {})
            return result.fetchall()
    
    def health_check(self):
        """Perform database health check."""
        try:
            connection_ok = self.test_connection()
            return {
                'status': 'healthy' if connection_ok else 'unhealthy',
                'database_url': DATABASE_URL.split('@')[1] if '@' in DATABASE_URL else 'local',
                'connection': connection_ok
            }
        except Exception as e:
            return {
                'status': 'error',
                'error': str(e)
            }

# Global database manager instance
db_manager = DatabaseManager()