-- Migration: Module Integration Functions and Views
-- Description: Creates helper functions and views for the three new modules
-- Date: 2025-07-30

-- Function to check if update_updated_at_column exists, create if not
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column') THEN
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $func$
        BEGIN
            NEW.updated_at = NOW();
            RETURN NEW;
        END;
        $func$ LANGUAGE plpgsql;
    END IF;
END
$$;

-- Court Reporter Module Views and Functions

-- View for active transcripts with case information
CREATE OR REPLACE VIEW v_active_transcripts AS
SELECT 
    ct.id,
    ct.case_id,
    c.case_number,
    ct.hearing_id,
    h.hearing_date,
    h.hearing_type,
    ct.transcript_status,
    ct.start_time,
    ct.end_time,
    cr.name as reporter_name,
    ct.audio_file_path,
    ct.created_at
FROM court_transcripts ct
JOIN cases c ON ct.case_id = c.id
LEFT JOIN hearings h ON ct.hearing_id = h.id
LEFT JOIN court_reporters cr ON ct.reporter_id = cr.id
WHERE ct.transcript_status != 'final';

-- Function to calculate speaking time statistics
CREATE OR REPLACE FUNCTION calculate_speaking_time_stats(transcript_id INTEGER)
RETURNS TABLE (
    speaker VARCHAR,
    total_seconds INTEGER,
    percentage DECIMAL(5,2)
) AS $$
BEGIN
    RETURN QUERY
    WITH speaking_data AS (
        SELECT 
            jsonb_each_text(speaking_times) as speaker_time
        FROM court_transcripts
        WHERE id = transcript_id
    ),
    total_time AS (
        SELECT SUM((speaker_time).value::INTEGER) as total
        FROM speaking_data
    )
    SELECT 
        (sd.speaker_time).key as speaker,
        (sd.speaker_time).value::INTEGER as total_seconds,
        ROUND(((sd.speaker_time).value::INTEGER * 100.0 / tt.total), 2) as percentage
    FROM speaking_data sd, total_time tt
    ORDER BY total_seconds DESC;
END;
$$ LANGUAGE plpgsql;

-- Case Scraper Module Views and Functions

-- View for pending scraping jobs
CREATE OR REPLACE VIEW v_pending_scraping_jobs AS
SELECT 
    sj.id,
    sj.config_id,
    sc.config_name,
    sc.court_system,
    sc.jurisdiction,
    sj.job_status,
    sj.priority,
    sj.created_at,
    COUNT(sq.id) as queued_cases
FROM scraping_jobs sj
JOIN scraping_configs sc ON sj.config_id = sc.id
LEFT JOIN scraping_queue sq ON sq.config_id = sc.id AND sq.status = 'queued'
WHERE sj.job_status IN ('pending', 'running')
GROUP BY sj.id, sj.config_id, sc.config_name, sc.court_system, sc.jurisdiction, 
         sj.job_status, sj.priority, sj.created_at
ORDER BY sj.priority DESC, sj.created_at ASC;

-- Function to match scraped data to existing cases
CREATE OR REPLACE FUNCTION match_scraped_case(scraped_id INTEGER)
RETURNS TABLE (
    case_id INTEGER,
    case_number VARCHAR,
    match_confidence DECIMAL(3,2),
    match_reason TEXT
) AS $$
DECLARE
    scraped_record RECORD;
BEGIN
    SELECT * INTO scraped_record FROM scraped_case_data WHERE id = scraped_id;
    
    -- First try exact case number match
    RETURN QUERY
    SELECT 
        c.id,
        c.case_number,
        1.00::DECIMAL(3,2) as match_confidence,
        'Exact case number match'::TEXT as match_reason
    FROM cases c
    WHERE c.case_number = scraped_record.case_number
    LIMIT 1;
    
    -- If no exact match, try fuzzy matching
    IF NOT FOUND THEN
        RETURN QUERY
        SELECT 
            c.id,
            c.case_number,
            similarity(c.case_number, scraped_record.case_number)::DECIMAL(3,2) as match_confidence,
            'Fuzzy case number match'::TEXT as match_reason
        FROM cases c
        WHERE similarity(c.case_number, scraped_record.case_number) > 0.8
        ORDER BY similarity(c.case_number, scraped_record.case_number) DESC
        LIMIT 1;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Jail Visit Logger Module Views and Functions

-- View for upcoming visits
CREATE OR REPLACE VIEW v_upcoming_visits AS
SELECT 
    jv.id,
    jv.client_id,
    cl.first_name || ' ' || cl.last_name as client_name,
    jv.facility_id,
    jf.facility_name,
    jv.scheduled_date,
    jv.scheduled_time,
    jv.visit_type,
    jv.visit_status,
    jv.visitor_user_id,
    u.email as visitor_email,
    jv.confirmation_number
FROM jail_visits jv
JOIN clients cl ON jv.client_id = cl.id
JOIN jail_facilities jf ON jv.facility_id = jf.id
JOIN users u ON jv.visitor_user_id = u.id
WHERE jv.scheduled_date >= CURRENT_DATE
  AND jv.visit_status IN ('scheduled', 'confirmed')
ORDER BY jv.scheduled_date, jv.scheduled_time;

-- Function to check visitor authorization
CREATE OR REPLACE FUNCTION check_visitor_authorization(
    p_user_id INTEGER,
    p_facility_id INTEGER,
    p_visit_date DATE
)
RETURNS BOOLEAN AS $$
DECLARE
    is_authorized BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1
        FROM visitor_authorizations
        WHERE user_id = p_user_id
          AND facility_id = p_facility_id
          AND is_active = true
          AND p_visit_date BETWEEN valid_from AND valid_until
    ) INTO is_authorized;
    
    RETURN is_authorized;
END;
$$ LANGUAGE plpgsql;

-- Function to get facility availability
CREATE OR REPLACE FUNCTION get_facility_availability(
    p_facility_id INTEGER,
    p_date DATE
)
RETURNS TABLE (
    time_slot TIME,
    is_available BOOLEAN,
    current_bookings INTEGER
) AS $$
BEGIN
    RETURN QUERY
    WITH time_slots AS (
        SELECT generate_series(
            '08:00'::TIME,
            '17:00'::TIME,
            '30 minutes'::INTERVAL
        )::TIME as slot
    ),
    bookings AS (
        SELECT 
            scheduled_time,
            COUNT(*) as booking_count
        FROM jail_visits
        WHERE facility_id = p_facility_id
          AND scheduled_date = p_date
          AND visit_status IN ('scheduled', 'confirmed')
        GROUP BY scheduled_time
    )
    SELECT 
        ts.slot as time_slot,
        COALESCE(b.booking_count, 0) < 10 as is_available, -- Assuming max 10 visits per slot
        COALESCE(b.booking_count, 0)::INTEGER as current_bookings
    FROM time_slots ts
    LEFT JOIN bookings b ON ts.slot = b.scheduled_time
    ORDER BY ts.slot;
END;
$$ LANGUAGE plpgsql;

-- Cross-module integration views

-- View combining case information with transcripts and visits
CREATE OR REPLACE VIEW v_case_activity_summary AS
SELECT 
    c.id as case_id,
    c.case_number,
    c.status as case_status,
    cl.first_name || ' ' || cl.last_name as client_name,
    COUNT(DISTINCT ct.id) as transcript_count,
    COUNT(DISTINCT jv.id) as visit_count,
    MAX(ct.created_at) as last_transcript_date,
    MAX(jv.scheduled_date) as last_visit_date,
    COUNT(DISTINCT scd.id) as scraped_updates
FROM cases c
JOIN clients cl ON c.client_id = cl.id
LEFT JOIN court_transcripts ct ON ct.case_id = c.id
LEFT JOIN jail_visits jv ON jv.case_id = c.id
LEFT JOIN scraped_case_data scd ON scd.matched_case_id = c.id
GROUP BY c.id, c.case_number, c.status, cl.first_name, cl.last_name;

-- Create extension for fuzzy string matching if not exists
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Grant permissions on new views and functions
GRANT SELECT ON v_active_transcripts TO casemanager;
GRANT SELECT ON v_pending_scraping_jobs TO casemanager;
GRANT SELECT ON v_upcoming_visits TO casemanager;
GRANT SELECT ON v_case_activity_summary TO casemanager;

GRANT EXECUTE ON FUNCTION calculate_speaking_time_stats(INTEGER) TO casemanager;
GRANT EXECUTE ON FUNCTION match_scraped_case(INTEGER) TO casemanager;
GRANT EXECUTE ON FUNCTION check_visitor_authorization(INTEGER, INTEGER, DATE) TO casemanager;
GRANT EXECUTE ON FUNCTION get_facility_availability(INTEGER, DATE) TO casemanager;