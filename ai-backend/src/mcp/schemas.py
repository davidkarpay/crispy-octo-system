"""
MCP Schema definitions for 2d Chair Legal AI
Defines structured data schemas for legal tool responses and requests.
"""

from typing import Dict, Any, List, Optional, Union
from datetime import datetime
from pydantic import BaseModel, Field
from enum import Enum


class LegalJurisdiction(str, Enum):
    """Legal jurisdictions supported"""
    FLORIDA = "FL"
    FEDERAL = "US"
    FEDERAL_CIRCUIT = "FEDERAL"


class DocumentType(str, Enum):
    """Types of legal documents"""
    MOTION = "motion"
    DISCOVERY = "discovery"
    POLICE_REPORT = "police_report"
    TRANSCRIPT = "transcript"
    EVIDENCE = "evidence"
    BRIEF = "brief"
    ORDER = "order"
    COMPLAINT = "complaint"
    PLEA = "plea"
    CORRESPONDENCE = "correspondence"
    GENERAL = "general"


class MotionType(str, Enum):
    """Types of legal motions"""
    SUPPRESS_EVIDENCE = "suppress_evidence"
    SUPPRESS_STATEMENTS = "suppress_statements"
    DISMISS = "dismiss"
    CONTINUANCE = "continuance"
    DISCOVERY = "discovery"
    BAIL_REDUCTION = "bail_reduction"
    SEVERANCE = "severance"
    CHANGE_OF_VENUE = "change_of_venue"


class AnalysisType(str, Enum):
    """Types of case analysis"""
    OVERVIEW = "overview"
    CHARGES = "charges"
    EVIDENCE = "evidence"
    STRATEGY = "strategy"
    CONSTITUTIONAL = "constitutional"
    COMPREHENSIVE = "comprehensive"


# Base Response Models
class LegalToolResponse(BaseModel):
    """Base response for all legal tools"""
    success: bool = True
    error: Optional[str] = None
    timestamp: datetime = Field(default_factory=datetime.now)
    tool_name: str
    execution_time_ms: Optional[float] = None


# Legal Research Schemas
class StatuteResult(BaseModel):
    """Result from statute search"""
    title: str
    citation: str
    statute_number: Optional[str] = None
    text: str
    url: Optional[str] = None
    relevance_score: float = Field(ge=0.0, le=1.0)
    jurisdiction: LegalJurisdiction
    effective_date: Optional[str] = None
    chapter: Optional[str] = None


class CaseLawResult(BaseModel):
    """Result from case law search"""
    case_name: str
    citation: str
    court: str
    date: Optional[str] = None
    summary: str
    url: Optional[str] = None
    relevance_score: float = Field(ge=0.0, le=1.0)
    jurisdiction: LegalJurisdiction
    precedential_value: Optional[str] = None


class LegalResearchResponse(LegalToolResponse):
    """Response from legal research tools"""
    query: str
    jurisdiction: LegalJurisdiction
    search_type: str
    results_count: int
    statutes: List[StatuteResult] = []
    cases: List[CaseLawResult] = []


# Document Processing Schemas
class ExtractedEntity(BaseModel):
    """Legal entity extracted from document"""
    entity_type: str
    value: str
    confidence: float = Field(ge=0.0, le=1.0)
    position: Optional[int] = None
    context: Optional[str] = None


class DocumentClassification(BaseModel):
    """Document classification result"""
    primary_type: DocumentType
    confidence: float = Field(ge=0.0, le=1.0)
    secondary_types: List[Dict[str, Union[str, float]]] = []


class LegalAnalysis(BaseModel):
    """Legal analysis of document content"""
    key_issues: List[str] = []
    deadlines: List[str] = []
    required_actions: List[str] = []
    risk_indicators: List[str] = []
    constitutional_issues: List[str] = []


class DocumentMetadata(BaseModel):
    """Metadata extracted from processed document"""
    filename: str
    file_size: int
    mime_type: Optional[str] = None
    pages: Optional[int] = None
    creation_date: Optional[datetime] = None
    author: Optional[str] = None
    case_id: str
    doc_type: DocumentType
    processing_method: str


class DocumentProcessingResponse(LegalToolResponse):
    """Response from document processing"""
    document_classification: DocumentClassification
    entities_extracted: Dict[str, List[str]]
    legal_analysis: LegalAnalysis
    metadata: DocumentMetadata
    content_preview: str = Field(max_length=1000)
    ingested_to_rag: bool = False


# Transcription Schemas
class Speaker(BaseModel):
    """Speaker identification in transcript"""
    speaker_id: str
    label: str
    role: str
    name: Optional[str] = None
    line_count: int


class LegalMoment(BaseModel):
    """Legal moment identified in transcript"""
    moment_type: str
    text: str
    position: int
    context: str
    timestamp: Optional[float] = None
    speaker: Optional[str] = None
    grounds: Optional[str] = None  # For objections
    ruling: Optional[str] = None   # For court rulings


class TranscriptSummary(BaseModel):
    """Summary of hearing transcript"""
    duration: str
    total_speakers: int
    total_words: int
    objections: int
    rulings: int
    exhibits: int
    motions: int
    speaker_breakdown: List[Dict[str, Union[str, int]]]


class TranscriptionResponse(LegalToolResponse):
    """Response from audio transcription"""
    transcript: str
    speakers: List[Speaker]
    legal_moments: List[LegalMoment]
    summary: TranscriptSummary
    confidence: float = Field(ge=0.0, le=1.0)
    transcription_engine: str


# Case Analysis Schemas
class ChargeAnalysis(BaseModel):
    """Analysis of criminal charges"""
    charge_name: str
    classification: str
    required_elements: List[str]
    prosecution_evidence: Dict[str, List[str]]
    weak_elements: List[str]
    potential_defenses: List[str]
    plea_strength: str


class EvidenceItem(BaseModel):
    """Individual piece of evidence"""
    evidence_type: str
    description: str
    source: str
    admissibility_issues: List[str]
    constitutional_challenges: List[str]
    chain_of_custody_issues: List[str]


class DefenseStrategy(BaseModel):
    """Defense strategy recommendation"""
    strategy_name: str
    description: str
    confidence: float = Field(ge=0.0, le=1.0)
    required_investigation: List[str]
    expert_witnesses_needed: List[str]
    supporting_precedents: List[str]
    risks: List[str]


class ConstitutionalIssue(BaseModel):
    """Constitutional violation analysis"""
    amendment: str
    violation_type: str
    description: str
    evidence: List[str]
    recommended_motions: List[MotionType]
    success_likelihood: float = Field(ge=0.0, le=1.0)


class CaseAnalysisResponse(LegalToolResponse):
    """Response from case analysis"""
    case_id: str
    analysis_type: AnalysisType
    document_count: int
    charges: List[ChargeAnalysis] = []
    evidence: List[EvidenceItem] = []
    defense_strategies: List[DefenseStrategy] = []
    constitutional_issues: List[ConstitutionalIssue] = []
    priority_issues: List[str]
    complexity_score: float = Field(ge=0.0, le=1.0)
    case_strength_assessment: str


# Motion Generation Schemas
class SupportingLaw(BaseModel):
    """Supporting legal authority for motion"""
    citation: str
    principle: str
    relevance: str
    quote: Optional[str] = None


class MotionSection(BaseModel):
    """Section of generated motion"""
    section_name: str
    content: str
    legal_authorities: List[SupportingLaw] = []


class MotionGenerationResponse(LegalToolResponse):
    """Response from motion generation"""
    motion_type: MotionType
    case_id: str
    title: str
    sections: List[MotionSection]
    supporting_law: List[SupportingLaw]
    urgency_level: str
    estimated_success_rate: Optional[float] = Field(None, ge=0.0, le=1.0)
    filing_deadline: Optional[datetime] = None


# Vector Search Schemas
class SimilarityResult(BaseModel):
    """Result from similarity search"""
    content: str = Field(max_length=1000)
    metadata: Dict[str, Any]
    collection: str
    relevance_score: float = Field(ge=0.0, le=1.0)
    document_type: Optional[DocumentType] = None
    case_id: Optional[str] = None


class VectorSearchResponse(LegalToolResponse):
    """Response from vector similarity search"""
    query: str
    collections_searched: List[str]
    results_found: int
    results: List[SimilarityResult]
    search_time_ms: float


# Server Information Schema
class ToolInfo(BaseModel):
    """Information about available tool"""
    name: str
    description: str
    category: str
    ethics_sensitive: bool
    jurisdiction_aware: bool
    parameters_schema: Dict[str, Any]


class ServerInfo(BaseModel):
    """MCP Server information"""
    name: str
    version: str
    description: str
    tools_available: int
    tool_categories: List[str]
    tools: Dict[str, ToolInfo]
    capabilities: List[str]
    supported_jurisdictions: List[LegalJurisdiction]
    supported_document_types: List[DocumentType]


# Error Schemas
class LegalToolError(BaseModel):
    """Error response from legal tools"""
    error_code: str
    error_message: str
    error_details: Optional[Dict[str, Any]] = None
    suggested_action: Optional[str] = None
    ethics_violation: bool = False


# Ethics and Compliance Schemas
class EthicsCheck(BaseModel):
    """Ethics compliance check result"""
    compliant: bool
    violations: List[str] = []
    warnings: List[str] = []
    privilege_concerns: List[str] = []
    recommendations: List[str] = []


class PrivilegeMarker(BaseModel):
    """Attorney-client privilege marker"""
    content_type: str
    privilege_level: str  # "attorney_client", "work_product", "public"
    client_identifiers: List[str] = []
    case_identifiers: List[str] = []
    marked_at: datetime = Field(default_factory=datetime.now)
    marked_by: str


# Utility functions for schema validation
def validate_legal_tool_response(response_data: Dict[str, Any], tool_name: str) -> Dict[str, Any]:
    """Validate and structure legal tool response"""
    try:
        # Add common fields
        response_data.update({
            "tool_name": tool_name,
            "timestamp": datetime.now()
        })
        
        # Validate based on tool type
        if tool_name in ["search_statutes", "find_case_law"]:
            return LegalResearchResponse(**response_data).dict()
        elif tool_name == "process_document":
            return DocumentProcessingResponse(**response_data).dict()
        elif tool_name == "transcribe_audio":
            return TranscriptionResponse(**response_data).dict()
        elif tool_name == "analyze_case":
            return CaseAnalysisResponse(**response_data).dict()
        elif tool_name == "generate_motion":
            return MotionGenerationResponse(**response_data).dict()
        elif tool_name == "legal_similarity_search":
            return VectorSearchResponse(**response_data).dict()
        else:
            return LegalToolResponse(**response_data).dict()
            
    except Exception as e:
        return LegalToolError(
            error_code="SCHEMA_VALIDATION_ERROR",
            error_message=f"Failed to validate response schema: {str(e)}",
            suggested_action="Check response format and required fields"
        ).dict()


def create_ethics_safe_response(response_data: Dict[str, Any], 
                               privilege_markers: List[PrivilegeMarker] = None) -> Dict[str, Any]:
    """Create ethics-compliant response with privilege markers"""
    
    # Add privilege markers if provided
    if privilege_markers:
        response_data["privilege_markers"] = [marker.dict() for marker in privilege_markers]
    
    # Add ethics compliance check
    ethics_check = EthicsCheck(
        compliant=True,
        violations=[],
        warnings=[],
        privilege_concerns=[],
        recommendations=[]
    )
    
    # Scan for potential privilege issues
    content_str = str(response_data).lower()
    
    # Check for client names or sensitive info (simplified check)
    if any(term in content_str for term in ["defendant", "client", "confidential"]):
        ethics_check.privilege_concerns.append("Response may contain privileged information")
        ethics_check.recommendations.append("Review for attorney-client privilege before sharing")
    
    response_data["ethics_check"] = ethics_check.dict()
    
    return response_data


# Export all schemas for easy import
__all__ = [
    "LegalJurisdiction", "DocumentType", "MotionType", "AnalysisType",
    "LegalToolResponse", "StatuteResult", "CaseLawResult", "LegalResearchResponse",
    "ExtractedEntity", "DocumentClassification", "LegalAnalysis", "DocumentMetadata",
    "DocumentProcessingResponse", "Speaker", "LegalMoment", "TranscriptSummary",
    "TranscriptionResponse", "ChargeAnalysis", "EvidenceItem", "DefenseStrategy",
    "ConstitutionalIssue", "CaseAnalysisResponse", "SupportingLaw", "MotionSection",
    "MotionGenerationResponse", "SimilarityResult", "VectorSearchResponse",
    "ToolInfo", "ServerInfo", "LegalToolError", "EthicsCheck", "PrivilegeMarker",
    "validate_legal_tool_response", "create_ethics_safe_response"
]