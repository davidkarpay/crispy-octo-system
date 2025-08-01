-- Migration: Add Court Reporter Module Tables
-- Description: Creates tables for court reporting functionality including transcripts, annotations, and reporter management
-- Date: 2025-07-30

-- Court reporters table
CREATE TABLE court_reporters (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    certification_number VARCHAR(100),
    phone VARCHAR(20),
    email VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Court transcripts table
CREATE TABLE court_transcripts (
    id SERIAL PRIMARY KEY,
    hearing_id INTEGER REFERENCES hearings(id) ON DELETE CASCADE,
    reporter_id INTEGER REFERENCES court_reporters(id),
    case_id INTEGER REFERENCES cases(id) ON DELETE CASCADE,
    transcript_status VARCHAR(50) DEFAULT 'in_progress', -- in_progress, completed, reviewed, final
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    audio_file_path VARCHAR(500),
    transcript_file_path VARCHAR(500),
    raw_transcript TEXT,
    formatted_transcript TEXT,
    speaker_identifications JSONB, -- {"judge": "Hon. Smith", "prosecutor": "Jane Doe", etc.}
    speaking_times JSONB, -- {"judge": 1234, "prosecutor": 5678} in seconds
    key_moments JSONB, -- Timestamped important moments
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    CONSTRAINT check_transcript_status CHECK (transcript_status IN ('in_progress', 'completed', 'reviewed', 'final'))
);

-- Transcript annotations table
CREATE TABLE transcript_annotations (
    id SERIAL PRIMARY KEY,
    transcript_id INTEGER REFERENCES court_transcripts(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id),
    timestamp_start TIME NOT NULL,
    timestamp_end TIME NOT NULL,
    annotation_type VARCHAR(50), -- objection, ruling, key_testimony, etc.
    content TEXT NOT NULL,
    tags VARCHAR(255)[],
    created_at TIMESTAMP DEFAULT NOW()
);

-- Transcript segments table for deposition mode
CREATE TABLE transcript_segments (
    id SERIAL PRIMARY KEY,
    transcript_id INTEGER REFERENCES court_transcripts(id) ON DELETE CASCADE,
    segment_number INTEGER NOT NULL,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    segment_type VARCHAR(50) DEFAULT 'continuous', -- continuous, paused, resumed
    notes TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_court_transcripts_hearing_id ON court_transcripts(hearing_id);
CREATE INDEX idx_court_transcripts_case_id ON court_transcripts(case_id);
CREATE INDEX idx_court_transcripts_reporter_id ON court_transcripts(reporter_id);
CREATE INDEX idx_court_transcripts_status ON court_transcripts(transcript_status);
CREATE INDEX idx_transcript_annotations_transcript_id ON transcript_annotations(transcript_id);
CREATE INDEX idx_transcript_segments_transcript_id ON transcript_segments(transcript_id);

-- Full text search index on transcripts
CREATE INDEX idx_court_transcripts_search ON court_transcripts 
    USING gin(to_tsvector('english', COALESCE(raw_transcript, '') || ' ' || COALESCE(formatted_transcript, '')));

-- Add audit triggers
CREATE TRIGGER update_court_reporters_updated_at 
    BEFORE UPDATE ON court_reporters 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_court_transcripts_updated_at 
    BEFORE UPDATE ON court_transcripts 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comment on tables
COMMENT ON TABLE court_reporters IS 'Stores information about court reporters who create transcripts';
COMMENT ON TABLE court_transcripts IS 'Stores court hearing transcripts with audio and text data';
COMMENT ON TABLE transcript_annotations IS 'Stores user annotations on specific transcript segments';
COMMENT ON TABLE transcript_segments IS 'Tracks recording segments for deposition mode with pause/resume';

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON court_reporters TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON court_transcripts TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON transcript_annotations TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON transcript_segments TO casemanager;

-- Grant sequence permissions
GRANT USAGE, SELECT ON SEQUENCE court_reporters_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE court_transcripts_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE transcript_annotations_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE transcript_segments_id_seq TO casemanager;