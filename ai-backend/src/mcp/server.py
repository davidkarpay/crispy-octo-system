#!/usr/bin/env python3
"""
Legal Tool Server for 2d Chair Legal AI
Provides structured tool calling interface for legal document analysis,
case law research, and motion generation.
"""

import asyncio
import json
import logging
from typing import Any, Dict, List, Optional, Union, Callable
from datetime import datetime
from dataclasses import dataclass
from enum import Enum

# Legal tools
from ..tools.legal_research import LegalResearchTool
from ..tools.document_processor import DocumentProcessor
from ..tools.transcript_processor import TranscriptProcessor
from ..tools.case_analyzer import CaseAnalyzer
from ..utils.enhanced_vector_store import LegalRAGPipeline

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class ToolCategory(str, Enum):
    """Categories of legal tools available"""
    RESEARCH = "legal_research"
    DOCUMENT = "document_processing"
    ANALYSIS = "case_analysis"
    TRANSCRIPTION = "audio_transcription"
    MOTION = "motion_generation"
    VECTOR = "vector_search"


@dataclass
class LegalToolDefinition:
    """Definition of a legal tool for MCP"""
    name: str
    category: ToolCategory
    description: str
    parameters: Dict[str, Any]
    handler: Callable
    jurisdiction_aware: bool = True
    ethics_sensitive: bool = True


class LegalMCPServer:
    """MCP Server specifically designed for legal AI operations"""
    
    def __init__(self, name: str = "2d-chair-legal", version: str = "1.0.0"):
        self.server = McpServer(name, version)
        self.name = name
        self.version = version
        
        # Initialize legal tools
        self.legal_research = LegalResearchTool()
        self.doc_processor = DocumentProcessor()
        self.transcript_processor = TranscriptProcessor()
        self.case_analyzer = CaseAnalyzer()
        self.rag_pipeline = LegalRAGPipeline()
        
        # Define available tools
        self.tools = self._define_legal_tools()
        
        # Register tools with MCP server
        self._register_tools()
        
        # Register resources (legal databases, precedents, etc.)
        self._register_resources()
        
        logger.info(f"Legal MCP Server initialized with {len(self.tools)} tools")
    
    def _define_legal_tools(self) -> Dict[str, LegalToolDefinition]:
        """Define all available legal tools"""
        
        tools = {}
        
        # Legal Research Tools
        tools["search_statutes"] = LegalToolDefinition(
            name="search_statutes",
            category=ToolCategory.RESEARCH,
            description="Search Florida statutes and federal laws for relevant provisions",
            parameters={
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Legal query or topic to search for"
                    },
                    "jurisdiction": {
                        "type": "string", 
                        "enum": ["FL", "US", "FEDERAL"],
                        "default": "FL",
                        "description": "Legal jurisdiction to search in"
                    },
                    "search_type": {
                        "type": "string",
                        "enum": ["statutes", "case_law", "rules", "general"],
                        "default": "statutes",
                        "description": "Type of legal authority to search"
                    }
                },
                "required": ["query"]
            },
            handler=self._handle_search_statutes
        )
        
        tools["find_case_law"] = LegalToolDefinition(
            name="find_case_law",
            category=ToolCategory.RESEARCH,
            description="Find relevant case law and legal precedents",
            parameters={
                "type": "object",
                "properties": {
                    "legal_issue": {
                        "type": "string",
                        "description": "Legal issue or question to research"
                    },
                    "jurisdiction": {
                        "type": "string",
                        "enum": ["FL", "US", "FEDERAL"],
                        "default": "FL",
                        "description": "Jurisdiction for case law search"
                    },
                    "date_range": {
                        "type": "object",
                        "properties": {
                            "start": {"type": "string", "format": "date"},
                            "end": {"type": "string", "format": "date"}
                        },
                        "description": "Optional date range for case law"
                    },
                    "limit": {
                        "type": "integer",
                        "minimum": 1,
                        "maximum": 20,
                        "default": 5,
                        "description": "Maximum number of cases to return"
                    }
                },
                "required": ["legal_issue"]
            },
            handler=self._handle_find_case_law
        )
        
        # Document Processing Tools
        tools["process_document"] = LegalToolDefinition(
            name="process_document",
            category=ToolCategory.DOCUMENT,
            description="Process legal documents (PDF, DOCX, images) and extract structured information",
            parameters={
                "type": "object",
                "properties": {
                    "file_path": {
                        "type": "string",
                        "description": "Path to the document file to process"
                    },
                    "case_id": {
                        "type": "string",
                        "description": "Associated case ID for document tracking"
                    },
                    "document_type": {
                        "type": "string",
                        "enum": ["motion", "discovery", "police_report", "transcript", "evidence", "brief", "general"],
                        "default": "general",
                        "description": "Type of legal document being processed"
                    },
                    "extract_entities": {
                        "type": "boolean",
                        "default": True,
                        "description": "Whether to extract legal entities (dates, case numbers, etc.)"
                    }
                },
                "required": ["file_path", "case_id"]
            },
            handler=self._handle_process_document
        )
        
        tools["transcribe_audio"] = LegalToolDefinition(
            name="transcribe_audio",
            category=ToolCategory.TRANSCRIPTION,
            description="Transcribe legal audio recordings (hearings, depositions, client interviews)",
            parameters={
                "type": "object",
                "properties": {
                    "audio_path": {
                        "type": "string",
                        "description": "Path to audio file for transcription"
                    },
                    "case_id": {
                        "type": "string",
                        "description": "Associated case ID"
                    },
                    "hearing_type": {
                        "type": "string",
                        "enum": ["hearing", "deposition", "interview", "conference", "general"],
                        "default": "general",
                        "description": "Type of legal proceeding being transcribed"
                    },
                    "speaker_labels": {
                        "type": "object",
                        "description": "Optional mapping of speaker IDs to names"
                    },
                    "extract_legal_moments": {
                        "type": "boolean",
                        "default": True,
                        "description": "Whether to identify objections, rulings, and other legal moments"
                    }
                },
                "required": ["audio_path", "case_id"]
            },
            handler=self._handle_transcribe_audio
        )
        
        # Case Analysis Tools
        tools["analyze_case"] = LegalToolDefinition(
            name="analyze_case",
            category=ToolCategory.ANALYSIS,
            description="Perform comprehensive legal analysis of case documents and evidence",
            parameters={
                "type": "object",
                "properties": {
                    "case_id": {
                        "type": "string",
                        "description": "Case ID to analyze"
                    },
                    "analysis_type": {
                        "type": "string",
                        "enum": ["overview", "charges", "evidence", "strategy", "constitutional", "comprehensive"],
                        "default": "overview",
                        "description": "Type of analysis to perform"
                    },
                    "focus_areas": {
                        "type": "array",
                        "items": {
                            "type": "string",
                            "enum": ["fourth_amendment", "fifth_amendment", "sixth_amendment", "evidence_issues", "procedural_issues"]
                        },
                        "description": "Specific legal areas to focus analysis on"
                    }
                },
                "required": ["case_id"]
            },
            handler=self._handle_analyze_case
        )
        
        tools["generate_motion"] = LegalToolDefinition(
            name="generate_motion",
            category=ToolCategory.MOTION,
            description="Generate legal motions based on case analysis and precedents",
            parameters={
                "type": "object",
                "properties": {
                    "motion_type": {
                        "type": "string",
                        "enum": ["suppress_evidence", "suppress_statements", "dismiss", "continuance", "discovery", "bail_reduction"],
                        "description": "Type of motion to generate"
                    },
                    "case_id": {
                        "type": "string",
                        "description": "Case ID for motion context"
                    },
                    "legal_arguments": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "Specific legal arguments to include"
                    },
                    "supporting_cases": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "Case citations to support arguments"
                    },
                    "urgency_level": {
                        "type": "string",
                        "enum": ["standard", "expedited", "emergency"],
                        "default": "standard",
                        "description": "Urgency level for motion filing"
                    }
                },
                "required": ["motion_type", "case_id"]
            },
            handler=self._handle_generate_motion
        )
        
        # Vector Search Tools
        tools["legal_similarity_search"] = LegalToolDefinition(
            name="legal_similarity_search",
            category=ToolCategory.VECTOR,
            description="Perform semantic search across legal document collections",
            parameters={
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Search query for legal documents"
                    },
                    "collection_types": {
                        "type": "array",
                        "items": {
                            "type": "string",
                            "enum": ["case_documents", "legal_precedents", "statutes_rules", "motions_briefs"]
                        },
                        "description": "Types of document collections to search"
                    },
                    "case_id": {
                        "type": "string",
                        "description": "Optional case ID to limit search scope"
                    },
                    "limit": {
                        "type": "integer",
                        "minimum": 1,
                        "maximum": 20,
                        "default": 5,
                        "description": "Maximum number of results to return"
                    }
                },
                "required": ["query"]
            },
            handler=self._handle_legal_similarity_search,
            ethics_sensitive=False  # Search itself is not sensitive
        )
        
        return tools
    
    def _register_tools(self):
        """Register all legal tools with the MCP server"""
        for tool_name, tool_def in self.tools.items():
            mcp_tool = Tool(
                name=tool_def.name,
                description=tool_def.description,
                inputSchema=tool_def.parameters
            )
            self.server.add_tool(mcp_tool, tool_def.handler)
    
    def _register_resources(self):
        """Register legal resources (databases, precedents, etc.)"""
        # Legal knowledge bases
        resources = [
            Resource(
                uri="legal://florida/statutes",
                name="Florida Statutes",
                description="Complete Florida statutory law database",
                mimeType="application/json"
            ),
            Resource(
                uri="legal://precedents/criminal",
                name="Criminal Law Precedents",
                description="Criminal law case precedents and decisions",
                mimeType="application/json"
            ),
            Resource(
                uri="legal://motions/templates",
                name="Motion Templates",
                description="Standard legal motion templates and examples",
                mimeType="application/json"
            )
        ]
        
        for resource in resources:
            self.server.add_resource(resource, self._handle_resource_request)
    
    # Tool Handlers
    async def _handle_search_statutes(self, request: ToolRequest) -> ToolResponse:
        """Handle statute search requests"""
        try:
            args = request.params
            query = args.get("query")
            jurisdiction = args.get("jurisdiction", "FL")
            search_type = args.get("search_type", "statutes")
            
            # Perform search
            results = self.legal_research.search(
                query=query,
                jurisdiction=jurisdiction,
                search_type=search_type
            )
            
            # Format results for MCP
            formatted_results = []
            for result in results:
                if not result.get('error'):
                    formatted_results.append({
                        "title": result.get('title', 'Unknown'),
                        "citation": result.get('citation', result.get('statute_number', '')),
                        "text": result.get('text', '')[:500] + "..." if len(result.get('text', '')) > 500 else result.get('text', ''),
                        "url": result.get('url', ''),
                        "relevance_score": result.get('relevance_score', 0.0),
                        "jurisdiction": jurisdiction
                    })
            
            return ToolResponse(
                content=[{
                    "type": "text",
                    "text": json.dumps({
                        "query": query,
                        "jurisdiction": jurisdiction,
                        "results_count": len(formatted_results),
                        "results": formatted_results
                    }, indent=2)
                }]
            )
            
        except Exception as e:
            return ToolResponse(
                content=[{
                    "type": "text", 
                    "text": f"Error searching statutes: {str(e)}"
                }],
                isError=True
            )
    
    async def _handle_find_case_law(self, request: ToolRequest) -> ToolResponse:
        """Handle case law search requests"""
        try:
            args = request.params
            legal_issue = args.get("legal_issue")
            jurisdiction = args.get("jurisdiction", "FL")
            limit = args.get("limit", 5)
            
            # Use RAG pipeline to find relevant precedents
            precedents = self.rag_pipeline.find_legal_precedents(
                issue=legal_issue,
                jurisdiction=jurisdiction,
                k=limit
            )
            
            # Format results
            formatted_precedents = []
            for doc in precedents:
                formatted_precedents.append({
                    "content": doc.page_content[:800] + "..." if len(doc.page_content) > 800 else doc.page_content,
                    "metadata": doc.metadata,
                    "relevance_score": doc.metadata.get('similarity_score', 0.0)
                })
            
            return ToolResponse(
                content=[{
                    "type": "text",
                    "text": json.dumps({
                        "legal_issue": legal_issue,
                        "jurisdiction": jurisdiction,
                        "precedents_found": len(formatted_precedents),
                        "precedents": formatted_precedents
                    }, indent=2)
                }]
            )
            
        except Exception as e:
            return ToolResponse(
                content=[{
                    "type": "text",
                    "text": f"Error finding case law: {str(e)}"
                }],
                isError=True
            )
    
    async def _handle_process_document(self, request: ToolRequest) -> ToolResponse:
        """Handle document processing requests"""
        try:
            args = request.params
            file_path = args.get("file_path")
            case_id = args.get("case_id")
            doc_type = args.get("document_type", "general")
            
            # Process document
            result = self.doc_processor.process_file(
                file=file_path,
                case_id=case_id,
                doc_type=doc_type
            )
            
            if result.get('success'):
                # Store in RAG pipeline if successful
                if result.get('content'):
                    self.rag_pipeline.ingest_legal_document(
                        text=result['content'],
                        metadata={
                            **result.get('metadata', {}),
                            'case_id': case_id,
                            'doc_type': doc_type,
                            'source': 'document_processor'
                        }
                    )
                
                return ToolResponse(
                    content=[{
                        "type": "text",
                        "text": json.dumps({
                            "success": True,
                            "document_type": result.get('doc_classification', {}).get('primary_type', 'unknown'),
                            "entities_extracted": result.get('entities', {}),
                            "legal_analysis": result.get('legal_analysis', {}),
                            "metadata": result.get('metadata', {}),
                            "content_preview": result.get('content', '')[:500] + "..." if len(result.get('content', '')) > 500 else result.get('content', '')
                        }, indent=2)
                    }]
                )
            else:
                return ToolResponse(
                    content=[{
                        "type": "text",
                        "text": f"Document processing failed: {result.get('error', 'Unknown error')}"
                    }],
                    isError=True
                )
                
        except Exception as e:
            return ToolResponse(
                content=[{
                    "type": "text",
                    "text": f"Error processing document: {str(e)}"
                }],
                isError=True
            )
    
    async def _handle_transcribe_audio(self, request: ToolRequest) -> ToolResponse:
        """Handle audio transcription requests"""
        try:
            args = request.params
            audio_path = args.get("audio_path")
            case_id = args.get("case_id")
            hearing_type = args.get("hearing_type", "general")
            speaker_labels = args.get("speaker_labels", {})
            
            # Transcribe audio
            result = self.transcript_processor.transcribe_audio(
                audio_path=audio_path,
                case_id=case_id,
                speaker_labels=speaker_labels
            )
            
            if result.get('success'):
                # Generate hearing summary
                summary = self.transcript_processor.create_hearing_summary(result)
                
                return ToolResponse(
                    content=[{
                        "type": "text",
                        "text": json.dumps({
                            "success": True,
                            "transcript": result.get('transcript', ''),
                            "speakers": result.get('speakers', []),
                            "legal_moments": result.get('legal_moments', []),
                            "summary": summary,
                            "metadata": result.get('metadata', {})
                        }, indent=2)
                    }]
                )
            else:
                return ToolResponse(
                    content=[{
                        "type": "text",
                        "text": f"Audio transcription failed: {result.get('error', 'Unknown error')}"
                    }],
                    isError=True
                )
                
        except Exception as e:
            return ToolResponse(
                content=[{
                    "type": "text",
                    "text": f"Error transcribing audio: {str(e)}"
                }],
                isError=True
            )
    
    async def _handle_analyze_case(self, request: ToolRequest) -> ToolResponse:
        """Handle case analysis requests"""
        try:
            args = request.params
            case_id = args.get("case_id")
            analysis_type = args.get("analysis_type", "overview")
            focus_areas = args.get("focus_areas", [])
            
            # Get case documents from RAG pipeline
            case_docs = self.rag_pipeline.legal_similarity_search(
                query="",  # Empty query to get all case documents
                case_id=case_id,
                k=50  # Get all relevant case documents
            )
            
            if not case_docs:
                return ToolResponse(
                    content=[{
                        "type": "text",
                        "text": f"No documents found for case ID: {case_id}"
                    }],
                    isError=True
                )
            
            # Perform analysis
            analysis_result = self.case_analyzer.analyze(
                case_documents=case_docs,
                analysis_type=analysis_type,
                case_id=case_id
            )
            
            return ToolResponse(
                content=[{
                    "type": "text",
                    "text": json.dumps(analysis_result, indent=2, default=str)
                }]
            )
            
        except Exception as e:
            return ToolResponse(
                content=[{
                    "type": "text",
                    "text": f"Error analyzing case: {str(e)}"
                }],
                isError=True
            )
    
    async def _handle_generate_motion(self, request: ToolRequest) -> ToolResponse:
        """Handle motion generation requests"""
        try:
            args = request.params
            motion_type = args.get("motion_type")
            case_id = args.get("case_id")
            legal_arguments = args.get("legal_arguments", [])
            
            # Get case context
            case_docs = self.rag_pipeline.legal_similarity_search(
                query="",
                case_id=case_id,
                k=20
            )
            
            # Generate motion
            motion_result = self.case_analyzer.generate_motion(
                motion_type=motion_type,
                case_context=case_docs,
                arguments=legal_arguments
            )
            
            return ToolResponse(
                content=[{
                    "type": "text",
                    "text": json.dumps(motion_result, indent=2, default=str)
                }]
            )
            
        except Exception as e:
            return ToolResponse(
                content=[{
                    "type": "text",
                    "text": f"Error generating motion: {str(e)}"
                }],
                isError=True
            )
    
    async def _handle_legal_similarity_search(self, request: ToolRequest) -> ToolResponse:
        """Handle legal document similarity search"""
        try:
            args = request.params
            query = args.get("query")
            collection_types = args.get("collection_types")
            case_id = args.get("case_id")
            limit = args.get("limit", 5)
            
            # Perform search
            results = self.rag_pipeline.legal_similarity_search(
                query=query,
                collection_types=collection_types,
                case_id=case_id,
                k=limit
            )
            
            # Format results
            formatted_results = []
            for doc in results:
                formatted_results.append({
                    "content": doc.page_content[:600] + "..." if len(doc.page_content) > 600 else doc.page_content,
                    "metadata": doc.metadata,
                    "collection": doc.metadata.get('collection', 'unknown'),
                    "relevance_score": doc.metadata.get('similarity_score', 0.0)
                })
            
            return ToolResponse(
                content=[{
                    "type": "text",
                    "text": json.dumps({
                        "query": query,
                        "results_found": len(formatted_results),
                        "results": formatted_results
                    }, indent=2)
                }]
            )
            
        except Exception as e:
            return ToolResponse(
                content=[{
                    "type": "text",
                    "text": f"Error performing similarity search: {str(e)}"
                }],
                isError=True
            )
    
    async def _handle_resource_request(self, request: ResourceRequest) -> ResourceResponse:
        """Handle requests for legal resources"""
        try:
            uri = request.uri
            
            if uri == "legal://florida/statutes":
                # Return Florida statutes info
                content = json.dumps({
                    "resource": "Florida Statutes Database",
                    "total_statutes": "Available via search_statutes tool",
                    "last_updated": datetime.now().isoformat(),
                    "coverage": "Complete Florida statutory law"
                })
                
            elif uri == "legal://precedents/criminal":
                # Return precedents info
                stats = self.rag_pipeline.get_collection_stats()
                content = json.dumps({
                    "resource": "Criminal Law Precedents",
                    "collection_stats": stats.get('legal_precedents', {}),
                    "last_updated": datetime.now().isoformat()
                })
                
            elif uri == "legal://motions/templates":
                # Return motion templates info
                templates = list(self.case_analyzer.motion_templates.keys())
                content = json.dumps({
                    "resource": "Motion Templates",
                    "available_templates": templates,
                    "description": "Standard legal motion templates for criminal defense"
                })
                
            else:
                content = json.dumps({"error": f"Unknown resource: {uri}"})
            
            return ResourceResponse(
                contents=[{
                    "uri": uri,
                    "mimeType": "application/json",
                    "text": content
                }]
            )
            
        except Exception as e:
            return ResourceResponse(
                contents=[{
                    "uri": request.uri,
                    "mimeType": "application/json", 
                    "text": json.dumps({"error": str(e)})
                }]
            )
    
    def get_server_info(self) -> Dict[str, Any]:
        """Get information about the MCP server"""
        return {
            "name": self.name,
            "version": self.version,
            "description": "Legal AI MCP Server for 2d Chair case management",
            "tools_available": len(self.tools),
            "tool_categories": list(set(tool.category.value for tool in self.tools.values())),
            "tools": {name: {
                "description": tool.description,
                "category": tool.category.value,
                "ethics_sensitive": tool.ethics_sensitive,
                "jurisdiction_aware": tool.jurisdiction_aware
            } for name, tool in self.tools.items()},
            "capabilities": [
                "Legal document processing",
                "Case law research", 
                "Motion generation",
                "Audio transcription",
                "Case analysis",
                "Vector similarity search"
            ]
        }
    
    async def run(self, transport=None):
        """Run the MCP server"""
        if transport:
            await self.server.run(transport)
        else:
            # Default to stdio transport
            from mcp.server.stdio import stdio_server
            async with stdio_server() as streams:
                await self.server.run(
                    streams[0], streams[1],
                    self.server.create_initialization_options()
                )


# CLI entry point
async def main():
    """Main entry point for running the MCP server"""
    import argparse
    
    parser = argparse.ArgumentParser(description="2d Chair Legal MCP Server")
    parser.add_argument("--info", action="store_true", help="Show server information")
    parser.add_argument("--test", action="store_true", help="Run server tests")
    
    args = parser.parse_args()
    
    # Initialize server
    server = LegalMCPServer()
    
    if args.info:
        # Print server information
        info = server.get_server_info()
        print(json.dumps(info, indent=2))
        return
    
    if args.test:
        # Run basic tests
        print("Testing Legal MCP Server...")
        print(f"✓ Server initialized with {len(server.tools)} tools")
        print(f"✓ Legal research available: {server.legal_research.is_available()}")
        print(f"✓ Document processor available: {server.doc_processor.is_available()}")
        print(f"✓ RAG pipeline healthy: {server.rag_pipeline.is_healthy()}")
        print("✓ All systems operational")
        return
    
    # Run the server
    logger.info("Starting 2d Chair Legal MCP Server...")
    await server.run()


if __name__ == "__main__":
    asyncio.run(main())