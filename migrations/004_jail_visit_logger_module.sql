-- Migration: Add Jail Visit Logger Module Tables
-- Description: Creates tables for tracking and managing jail visits for incarcerated clients
-- Date: 2025-07-30

-- Jail facilities table
CREATE TABLE jail_facilities (
    id SERIAL PRIMARY KEY,
    facility_name VARCHAR(255) NOT NULL,
    facility_code VARCHAR(50) UNIQUE,
    facility_type VARCHAR(50) DEFAULT 'county', -- county, state, federal, private
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(2),
    zip_code VARCHAR(10),
    phone VARCHAR(20),
    email VARCHAR(255),
    website VARCHAR(500),
    visiting_hours JSONB, -- {"monday": {"start": "09:00", "end": "17:00"}, ...}
    visiting_rules TEXT,
    visiting_requirements TEXT, -- ID requirements, dress code, etc.
    max_visitors_per_session INTEGER DEFAULT 2,
    visit_duration_minutes INTEGER DEFAULT 30,
    advance_booking_days INTEGER DEFAULT 7, -- How many days in advance visits must be scheduled
    contact_info JSONB, -- {"scheduling": "555-1234", "main": "555-5678"}
    transportation_info TEXT,
    parking_info TEXT,
    security_level VARCHAR(50), -- minimum, medium, maximum
    metadata JSONB,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Jail visits table
CREATE TABLE jail_visits (
    id SERIAL PRIMARY KEY,
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    case_id INTEGER REFERENCES cases(id),
    visitor_user_id INTEGER REFERENCES users(id),
    facility_id INTEGER REFERENCES jail_facilities(id),
    scheduled_date DATE NOT NULL,
    scheduled_time TIME NOT NULL,
    actual_start_time TIMESTAMP,
    actual_end_time TIMESTAMP,
    visit_type VARCHAR(50) DEFAULT 'in_person', -- in_person, video, phone, attorney_booth
    visit_status VARCHAR(50) DEFAULT 'scheduled', -- scheduled, confirmed, in_progress, completed, cancelled, no_show, denied
    confirmation_number VARCHAR(100),
    check_in_time TIMESTAMP,
    check_out_time TIMESTAMP,
    visit_purpose VARCHAR(100), -- legal_consultation, case_update, document_review, plea_discussion
    visitors JSONB, -- [{"name": "John Doe", "role": "attorney"}, {"name": "Jane Smith", "role": "investigator"}]
    notes TEXT,
    documents_reviewed VARCHAR(255)[],
    private_notes TEXT, -- Attorney work product, privileged
    facility_notes TEXT, -- Notes from jail facility
    issues_encountered TEXT,
    follow_up_required BOOLEAN DEFAULT false,
    follow_up_notes TEXT,
    cancellation_reason TEXT,
    denial_reason TEXT,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    CONSTRAINT check_visit_type CHECK (visit_type IN ('in_person', 'video', 'phone', 'attorney_booth')),
    CONSTRAINT check_visit_status CHECK (visit_status IN ('scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show', 'denied'))
);

-- Visit requests table (for scheduling)
CREATE TABLE visit_requests (
    id SERIAL PRIMARY KEY,
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    requested_by INTEGER REFERENCES users(id),
    facility_id INTEGER REFERENCES jail_facilities(id),
    preferred_dates DATE[], -- Array of preferred dates
    preferred_time_range VARCHAR(50), -- morning, afternoon, evening, any
    visit_type VARCHAR(50) DEFAULT 'in_person',
    urgency VARCHAR(20) DEFAULT 'normal', -- urgent, normal, routine
    reason TEXT NOT NULL,
    special_requirements TEXT,
    interpreter_needed BOOLEAN DEFAULT false,
    interpreter_language VARCHAR(50),
    status VARCHAR(50) DEFAULT 'pending', -- pending, approved, scheduled, denied, expired
    reviewed_by INTEGER REFERENCES users(id),
    reviewed_at TIMESTAMP,
    scheduled_visit_id INTEGER REFERENCES jail_visits(id),
    approval_notes TEXT,
    denial_reason TEXT,
    expires_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    CONSTRAINT check_urgency CHECK (urgency IN ('urgent', 'normal', 'routine')),
    CONSTRAINT check_request_status CHECK (status IN ('pending', 'approved', 'scheduled', 'denied', 'expired'))
);

-- Visitor authorizations for facilities
CREATE TABLE visitor_authorizations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    facility_id INTEGER REFERENCES jail_facilities(id),
    authorization_type VARCHAR(50), -- attorney, paralegal, investigator, interpreter
    authorization_number VARCHAR(100),
    bar_number VARCHAR(50), -- For attorneys
    issuing_authority VARCHAR(255),
    valid_from DATE NOT NULL,
    valid_until DATE NOT NULL,
    background_check_completed BOOLEAN DEFAULT false,
    background_check_date DATE,
    training_completed BOOLEAN DEFAULT false,
    training_date DATE,
    documents JSONB, -- Stored document references
    restrictions TEXT,
    is_active BOOLEAN DEFAULT true,
    revoked_date DATE,
    revocation_reason TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    CONSTRAINT check_authorization_type CHECK (authorization_type IN ('attorney', 'paralegal', 'investigator', 'interpreter'))
);

-- Visit check-in/out log for audit trail
CREATE TABLE visit_logs (
    id SERIAL PRIMARY KEY,
    visit_id INTEGER REFERENCES jail_visits(id) ON DELETE CASCADE,
    log_type VARCHAR(50) NOT NULL, -- check_in, check_out, denied_entry, incident
    logged_by VARCHAR(255), -- Could be system or facility staff name
    log_time TIMESTAMP DEFAULT NOW(),
    details TEXT,
    metadata JSONB
);

-- Visit reminders and notifications
CREATE TABLE visit_reminders (
    id SERIAL PRIMARY KEY,
    visit_id INTEGER REFERENCES jail_visits(id) ON DELETE CASCADE,
    reminder_type VARCHAR(50) NOT NULL, -- email, sms, in_app
    recipient_user_id INTEGER REFERENCES users(id),
    scheduled_for TIMESTAMP NOT NULL,
    sent_at TIMESTAMP,
    status VARCHAR(50) DEFAULT 'pending', -- pending, sent, failed
    error_message TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_jail_visits_client_id ON jail_visits(client_id);
CREATE INDEX idx_jail_visits_visitor_user_id ON jail_visits(visitor_user_id);
CREATE INDEX idx_jail_visits_facility_id ON jail_visits(facility_id);
CREATE INDEX idx_jail_visits_scheduled_date ON jail_visits(scheduled_date);
CREATE INDEX idx_jail_visits_status ON jail_visits(visit_status);
CREATE INDEX idx_jail_visits_case_id ON jail_visits(case_id);
CREATE INDEX idx_visit_requests_client_id ON visit_requests(client_id);
CREATE INDEX idx_visit_requests_status ON visit_requests(status);
CREATE INDEX idx_visitor_authorizations_user_id ON visitor_authorizations(user_id);
CREATE INDEX idx_visitor_authorizations_facility_id ON visitor_authorizations(facility_id);
CREATE INDEX idx_visitor_authorizations_valid_dates ON visitor_authorizations(valid_from, valid_until);
CREATE INDEX idx_visit_logs_visit_id ON visit_logs(visit_id);
CREATE INDEX idx_visit_reminders_visit_id ON visit_reminders(visit_id);
CREATE INDEX idx_visit_reminders_scheduled_for ON visit_reminders(scheduled_for);

-- Add audit triggers
CREATE TRIGGER update_jail_facilities_updated_at 
    BEFORE UPDATE ON jail_facilities 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_jail_visits_updated_at 
    BEFORE UPDATE ON jail_visits 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_visit_requests_updated_at 
    BEFORE UPDATE ON visit_requests 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_visitor_authorizations_updated_at 
    BEFORE UPDATE ON visitor_authorizations 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comment on tables
COMMENT ON TABLE jail_facilities IS 'Stores information about jail and detention facilities';
COMMENT ON TABLE jail_visits IS 'Records of all jail visits including scheduled, completed, and cancelled visits';
COMMENT ON TABLE visit_requests IS 'Requests for jail visits that need approval or scheduling';
COMMENT ON TABLE visitor_authorizations IS 'Authorization records for users to visit specific facilities';
COMMENT ON TABLE visit_logs IS 'Audit trail for visit check-ins, check-outs, and incidents';
COMMENT ON TABLE visit_reminders IS 'Scheduled reminders for upcoming jail visits';

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON jail_facilities TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON jail_visits TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON visit_requests TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON visitor_authorizations TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON visit_logs TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON visit_reminders TO casemanager;

-- Grant sequence permissions
GRANT USAGE, SELECT ON SEQUENCE jail_facilities_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE jail_visits_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE visit_requests_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE visitor_authorizations_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE visit_logs_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE visit_reminders_id_seq TO casemanager;