# Florida Public Defender Case Management System - Comprehensive Specification

## Executive Summary

This document outlines a unified case management and workflow automation system for Florida Public Defender's Offices. It covers the full lifecycle of criminal cases in Florida's state courts – from arrest or case initiation through final resolution, appeals, and post-conviction proceedings. The system is designed to support various user roles, integrate with external systems, track data and documents, manage deadlines, and provide a flexible, configurable platform that adapts to changing laws and procedures.

## Key User Roles and Responsibilities

### Primary Legal Staff
- **Assistant Public Defenders (Attorneys)**: Manage assigned cases, view/update case information, court dates, discovery, motions, client communication. Need legal research tools, document drafting capabilities, and deadline alerts.
- **Division Chiefs / Supervising Attorneys**: Oversee cases within their division/team. Require dashboards for caseload overview, progress review, quality control, and case/task reassignment capabilities.

### Support Staff
- **Investigators**: Access case files for charges, witness information. Manage investigative tasks (interviews, evidence collection, subpoena service). Report investigation results.
- **Legal Assistants / Paralegals**: Monitor calendars/deadlines, file documents via e-filing, prepare forms, coordinate between attorneys and staff. Update case data and ensure attorneys have necessary materials.

### Specialized Roles
- **Mitigation Specialists**: Develop mitigation evidence for serious cases (capital/life felonies). Need access to client background information, ability to upload reports/findings.
- **Forensic Specialists / Experts**: In-house or external experts requiring limited case access. Track involvement, evidence/reports provided, scheduled interactions.
- **Interpreter/Translator**: Track assignments, hearing schedules, preparation materials. Limited case access focused on language services.
- **Administrative Staff/System Administrators**: Manage user accounts, permissions, system configuration, templates, integrations, backups, and reporting.

### External Partners (Limited Access)
- Conflict attorneys, contracted experts with controlled, case-specific access for discovery receipt or report uploads.

## Case Initiation and Intake Pathways

### Multiple Entry Points
1. **Arrest and First Appearance**
   - Track arrest information: date, agency, charges, bond amount
   - First Appearance within 24 hours (adults) or Detention Hearing (juveniles)
   - Capture outcome: bond set/modified, conditions, PD appointment
   - Auto-assignment based on court division or duty roster

2. **Warrant/Capias Initiation**
   - Direct filing by State Attorney with warrant issuance
   - Track formal charges, case number, first court event scheduling
   - PD appointment at first hearing after warrant execution

3. **Notice to Appear / Summons**
   - Minor offenses without physical arrest
   - Create case file from notice/summons
   - Track required appearance date and attorney assignment

### Client Intake Requirements
- **Indigency Screening**: Track affidavit status and fees
- **Client Information**: Name, DOB, contact info, booking number, jail location
- **Special Needs**: Immigration status, language requirements, mental health flags

### Initial Tasks and Deadlines
- Auto-generate tasks:
  - Client contact within specified timeframe
  - Calendar next court date
  - Monitor custody status
  - Track charging deadlines (21/30/33-day rule for felonies)
  - Flag VOP cases for expedited handling

## Core Case Data Tracking

### Defendant Information
- Personal details, aliases, demographics
- Custody status and location
- Mental health indicators
- Immigration holds
- Indigency status

### Case Information
- Court case number, offense type, jurisdiction
- Assigned judge, prosecutor
- Special program enrollment (Drug Court, Mental Health Court)

### Charges Management
- Detailed charge tracking per count:
  - Statute number and description
  - Degree of offense
  - Enhancements (firearm, domestic violence, gang)
  - Current status (pending, dismissed, reduced)
- Maintain modification history
- Support juvenile petition format

### Related Cases
- Co-defendants and conflict tracking
- Multiple cases for same client
- Prior criminal history
- Linked VOP cases

### Evidence and Discovery
- Discovery timeline tracking (15-day rule)
- Comprehensive evidence catalog
- Outstanding discovery items
- Reciprocal discovery obligations
- Digital file storage/linking

### Legal Proceedings
- Motion tracking with outcomes
- Court orders and judgments
- Plea negotiations and offers
- Client communication log

## Scheduling and Court Events

### Court Event Types
- **Initial Proceedings**: First Appearance, Arraignment
- **Regular Hearings**: Status conferences, docket soundings, pre-trials
- **Substantive Hearings**: Motion hearings, trials, pleas, sentencing
- **Specialty Courts**: Drug Court reviews, Mental Health Court status
- **Post-Conviction**: Appeals, VOP hearings, 3.850 motions

### Deadline Management
- **Speedy Trial Calculations**:
  - Misdemeanor: 90 days
  - Felony: 175 days
  - Juvenile detained: 21 days
  - Configurable for rule changes
- **Filing Deadlines**: Motions, appeals, discovery
- **Administrative Deadlines**: Internal performance standards

### Calendar Features
- User-specific views with filtering
- External calendar sync (Outlook/Google)
- Color-coded event types
- Automated reminders and alerts
- Continuance tracking with history

## Pre-Trial Phase Management

### Discovery Workflow
- Track Notice of Discovery filing
- Common evidence checklist by case type
- Receipt logging with dates/formats
- Supplemental discovery handling
- Document accessibility and search

### Investigation Management
- Task assignment and tracking
- Expert witness appointments
- Defense strategy notes (confidential)
- Client preparation sessions

### Motion Practice
- Template library for common motions
- Auto-population of case details
- Drafting and collaboration tools
- Filing and hearing scheduling
- Outcome tracking

### Special Procedures
- **Competency Evaluations**:
  - Motion filing and expert appointments
  - Evaluation tracking
  - Periodic review scheduling
  - Status management (competent/incompetent)

### Plea Negotiations
- Offer tracking with details and expiration
- Counter-offer documentation
- Client decision recording
- Automated reminders

## Resolution Processing

### Plea Workflow
- Decision tracking
- Automated paperwork generation
- Court scheduling coordination
- Acceptance recording
- Immediate or delayed sentencing

### Trial Management
- Final preparation checklists
- Trial progress logging
- Verdict recording by count
- Post-verdict motion tracking
- Mistrial handling

### Sentencing
- **Pre-Sentencing**:
  - PSI tracking
  - Guidelines scoresheet review
  - Mitigation evidence collection
  - Victim input notation
- **Sentence Recording**:
  - Detailed terms per count
  - Incarceration/probation details
  - Fines, costs, restitution
  - Special conditions
  - Credit for time served
- **Post-Sentencing**:
  - Appeal deadline calculation
  - Release/transfer notation
  - Probation summary generation
  - Case status updates

## Appeals and Post-Conviction

### Appellate Process
- Notice of Appeal deadline tracking (30 days)
- Appellate case creation and attorney assignment
- Transcript ordering and record preparation
- Brief deadline management
- Oral argument scheduling
- Decision recording and next steps

### Post-Conviction Motions
- Rule 3.850 tracking (2-year deadline)
- 3.800 sentence correction motions
- Conflict counsel notation
- Hearing scheduling
- Outcome impact on original case

## Special Case Types

### Juvenile Delinquency
- Enhanced privacy controls
- Adjusted terminology (respondent, petition, adjudication)
- Detention status tracking
- Parental involvement requirements
- School/services coordination
- Direct file to adult court handling

### Specialty Courts
- **Drug Court**:
  - Program enrollment tracking
  - Frequent review hearing scheduling
  - Compliance monitoring
  - Termination/completion handling
- **Mental Health Court**: Similar structure with treatment focus
- **Veterans Court**: Service-related issue tracking

### Civil Commitment (Baker/Marchman Act)
- Expedited timeline management (5-day hearings)
- Facility and petitioner tracking
- Medical record handling
- Outcome recording (dismissal/commitment)
- Review scheduling

### Capital Cases
- Enhanced team collaboration
- Penalty phase preparation
- Extensive mitigation tracking
- Automatic appeal handling

## Data Analytics and Reporting

### Performance Metrics
- Caseload statistics by attorney/type
- Case flow analysis (opened/closed/pending)
- Time to disposition tracking
- Trial rates and outcomes
- Dismissal rates

### Resource Management
- Attorney workload analysis
- Task completion rates
- Investigator utilization
- Division performance comparison

### Trend Analysis
- Case type patterns
- Court processing times
- Outcome trends
- Geographic patterns

### External Reporting
- Legislative requirements
- Grant applications
- Annual reports
- Public records compliance

## External System Integrations

### Court Systems
- **E-Filing Portal**: Direct document submission, service receipt
- **Clerk Database**: Case creation/updates, docket sync, judge/prosecutor info
- **Court Calendar**: Unified scheduling feed

### Criminal Justice Partners
- **Jail Management**: Custody status, transfers, visitation scheduling
- **Law Enforcement**: Evidence portals, incident reports
- **State Attorney**: Discovery exchange, case updates

### Information Systems
- **FDLE**: Criminal history queries
- **DMV**: License status (DUI cases)
- **Legal Research**: Westlaw/Lexis integration

### Administrative
- **Email/Phone**: Communication logging
- **Calendar Systems**: Personal schedule management
- **Financial Systems**: Expert payments, billing

## Document Management

### Repository Features
- Organized storage with folders/tags
- Version control
- Advanced search capabilities
- OCR for scanned documents
- Media file handling

### Document Automation
- Extensive template library
- Auto-population from case data
- Batch generation capabilities
- E-signature integration

### Legal Research Integration
- Database access
- Internal knowledge base
- Previous filing repository
- Statute/rule quick reference

### Distribution Management
- E-filing integration
- Service tracking
- Client document packets
- Secure sharing controls

## Workflow Automation

### Automated Task Generation
- Case initiation tasks
- Event-triggered tasks
- Deadline-based tasks
- Role-specific assignments

### Workflow Templates
- Case type templates (felony, misdemeanor, juvenile)
- Specialized workflows (DUI, domestic violence)
- Customizable task sequences

### Conditional Logic
- Status-based task adjustment
- Automatic task cancellation
- Reactivation triggers
- User-defined rules

### Task Management
- Personal dashboards
- Team oversight
- Priority settings
- Due date tracking
- Completion logging

## Security and Administration

### Access Control
- Role-based permissions
- Case-specific authorization
- Sensitive case restrictions
- Audit logging

### Conflict Management
- Automated conflict checking
- Withdrawal documentation
- Access restriction
- Historical tracking

### Compliance
- CJIS security standards
- Data encryption (transit/rest)
- Complex authentication
- Session management

### System Administration
- User management
- Template maintenance
- Rule configuration
- Backup/recovery
- Update deployment

## Technical Requirements

### Architecture
- Web-based application
- Responsive design
- Scalable infrastructure
- Multi-tenant capability

### Performance
- High availability
- Load balancing
- Efficient search
- Quick response times

### Flexibility
- Configurable workflows
- Adjustable deadlines
- Custom fields
- Rule engine

### Integration
- API framework
- Secure data exchange
- Real-time sync
- Batch processing

## Implementation Considerations

### Data Migration
- Legacy system import
- Data validation
- Historical preservation
- Parallel running

### Training
- Role-specific modules
- Documentation
- Help system
- Ongoing support

### Change Management
- Phased rollout
- User feedback
- Iterative improvements
- Law/rule updates

### Success Metrics
- User adoption rates
- Efficiency gains
- Error reduction
- Compliance scores

## Conclusion

This comprehensive specification ensures the case management system will effectively support Florida Public Defender offices through every phase of criminal defense representation. The system's flexibility allows adaptation to changing laws and procedures while maintaining security, efficiency, and usability across all user roles and case types.

The unified platform will transform how Public Defender offices manage their caseloads, ensuring no deadlines are missed, all evidence is tracked, and every client receives thorough representation despite high case volumes. By automating routine tasks and providing intelligent workflows, attorneys and staff can focus on substantive legal work while the system handles administrative complexity.