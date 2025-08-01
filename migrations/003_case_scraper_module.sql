-- Migration: Add Case Scraper Module Tables
-- Description: Creates tables for automated case information scraping from public court records
-- Date: 2025-07-30

-- Scraping configurations table
CREATE TABLE scraping_configs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    config_name VARCHAR(255) NOT NULL,
    court_system VARCHAR(100) NOT NULL, -- county, circuit, federal
    jurisdiction VARCHAR(255) NOT NULL,
    base_url VARCHAR(500),
    scraper_type VARCHAR(50) DEFAULT 'selenium', -- selenium, api, rss
    authentication JSONB, -- encrypted credentials if needed
    selectors JSONB, -- CSS/XPath selectors for web scraping
    request_headers JSONB, -- Custom headers for requests
    rate_limit INTEGER DEFAULT 10, -- requests per minute
    timeout INTEGER DEFAULT 30000, -- milliseconds
    retry_attempts INTEGER DEFAULT 3,
    schedule_cron VARCHAR(100), -- cron expression for scheduling
    is_active BOOLEAN DEFAULT true,
    last_run TIMESTAMP,
    next_run TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    CONSTRAINT check_scraper_type CHECK (scraper_type IN ('selenium', 'api', 'rss'))
);

-- Scraping jobs table
CREATE TABLE scraping_jobs (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES scraping_configs(id) ON DELETE CASCADE,
    job_type VARCHAR(50) DEFAULT 'manual', -- manual, scheduled, triggered
    job_status VARCHAR(50) DEFAULT 'pending', -- pending, running, completed, failed, cancelled
    priority INTEGER DEFAULT 5, -- 1-10, higher is more important
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    total_cases INTEGER DEFAULT 0,
    records_found INTEGER DEFAULT 0,
    records_processed INTEGER DEFAULT 0,
    records_updated INTEGER DEFAULT 0,
    records_failed INTEGER DEFAULT 0,
    error_message TEXT,
    job_log TEXT,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    CONSTRAINT check_job_status CHECK (job_status IN ('pending', 'running', 'completed', 'failed', 'cancelled'))
);

-- Scraped case data table (temporary storage before matching)
CREATE TABLE scraped_case_data (
    id SERIAL PRIMARY KEY,
    job_id INTEGER REFERENCES scraping_jobs(id) ON DELETE CASCADE,
    case_number VARCHAR(50) NOT NULL,
    court_system VARCHAR(100),
    raw_data JSONB NOT NULL, -- All scraped data
    parsed_data JSONB, -- Structured data after parsing
    matched_case_id INTEGER REFERENCES cases(id),
    match_confidence DECIMAL(3,2), -- 0.00 to 1.00
    match_method VARCHAR(50), -- exact_case_number, fuzzy_match, manual
    processing_status VARCHAR(50) DEFAULT 'pending', -- pending, matched, created, ignored, failed
    processing_notes TEXT,
    error_details JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    processed_at TIMESTAMP,
    CONSTRAINT check_processing_status CHECK (processing_status IN ('pending', 'matched', 'created', 'ignored', 'failed'))
);

-- Scraping field mappings for each config
CREATE TABLE scraping_field_mappings (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES scraping_configs(id) ON DELETE CASCADE,
    source_field VARCHAR(255) NOT NULL, -- field name from scraped data
    target_table VARCHAR(100) NOT NULL, -- cases, hearings, parties, etc.
    target_field VARCHAR(255) NOT NULL, -- field name in our schema
    field_type VARCHAR(50) DEFAULT 'string', -- string, date, number, boolean, json
    transformation VARCHAR(50), -- uppercase, date_format, trim, etc.
    transformation_params JSONB, -- parameters for transformation
    is_required BOOLEAN DEFAULT false,
    default_value VARCHAR(255),
    validation_regex VARCHAR(500),
    created_at TIMESTAMP DEFAULT NOW()
);

-- Scraping queue for managing case numbers to scrape
CREATE TABLE scraping_queue (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES scraping_configs(id) ON DELETE CASCADE,
    case_number VARCHAR(50) NOT NULL,
    priority INTEGER DEFAULT 5,
    status VARCHAR(50) DEFAULT 'queued', -- queued, processing, completed, failed
    attempts INTEGER DEFAULT 0,
    last_attempt TIMESTAMP,
    error_message TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(config_id, case_number)
);

-- Scraping error log for debugging
CREATE TABLE scraping_errors (
    id SERIAL PRIMARY KEY,
    job_id INTEGER REFERENCES scraping_jobs(id) ON DELETE CASCADE,
    case_number VARCHAR(50),
    error_type VARCHAR(100),
    error_message TEXT,
    stack_trace TEXT,
    url VARCHAR(500),
    request_data JSONB,
    response_data TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_scraping_jobs_config_id ON scraping_jobs(config_id);
CREATE INDEX idx_scraping_jobs_status ON scraping_jobs(job_status);
CREATE INDEX idx_scraping_jobs_created_at ON scraping_jobs(created_at DESC);
CREATE INDEX idx_scraped_case_data_job_id ON scraped_case_data(job_id);
CREATE INDEX idx_scraped_case_data_case_number ON scraped_case_data(case_number);
CREATE INDEX idx_scraped_case_data_processing_status ON scraped_case_data(processing_status);
CREATE INDEX idx_scraping_field_mappings_config_id ON scraping_field_mappings(config_id);
CREATE INDEX idx_scraping_queue_config_status ON scraping_queue(config_id, status);
CREATE INDEX idx_scraping_errors_job_id ON scraping_errors(job_id);

-- Add audit triggers
CREATE TRIGGER update_scraping_configs_updated_at 
    BEFORE UPDATE ON scraping_configs 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comment on tables
COMMENT ON TABLE scraping_configs IS 'Stores configurations for different court system scrapers';
COMMENT ON TABLE scraping_jobs IS 'Tracks individual scraping job executions';
COMMENT ON TABLE scraped_case_data IS 'Temporary storage for scraped data before matching to existing cases';
COMMENT ON TABLE scraping_field_mappings IS 'Maps scraped fields to database schema fields';
COMMENT ON TABLE scraping_queue IS 'Queue of case numbers to be scraped';
COMMENT ON TABLE scraping_errors IS 'Detailed error logging for debugging scraping issues';

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON scraping_configs TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON scraping_jobs TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON scraped_case_data TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON scraping_field_mappings TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON scraping_queue TO casemanager;
GRANT SELECT, INSERT, UPDATE, DELETE ON scraping_errors TO casemanager;

-- Grant sequence permissions
GRANT USAGE, SELECT ON SEQUENCE scraping_configs_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE scraping_jobs_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE scraped_case_data_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE scraping_field_mappings_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE scraping_queue_id_seq TO casemanager;
GRANT USAGE, SELECT ON SEQUENCE scraping_errors_id_seq TO casemanager;