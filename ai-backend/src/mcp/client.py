"""
MCP Client for 2d Chair Legal AI
Provides easy interface for connecting to and using the Legal MCP Server.
"""

import asyncio
import json
import logging
from typing import Dict, Any, List, Optional, Union
from datetime import datetime

# MCP client imports
from mcp import Client, ClientSession, Tool
from mcp.types import ToolCall, ToolRequest

from .schemas import (
    LegalJurisdiction, DocumentType, MotionType, AnalysisType,
    validate_legal_tool_response, create_ethics_safe_response
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class LegalMCPClient:
    """Client for interacting with 2d Chair Legal MCP Server"""
    
    def __init__(self, server_transport=None):
        self.client = Client()
        self.session: Optional[ClientSession] = None
        self.server_transport = server_transport
        self.available_tools: Dict[str, Tool] = {}
        self.server_info: Dict[str, Any] = {}
        
    async def connect(self) -> bool:
        """Connect to the Legal MCP Server"""
        try:
            if self.server_transport:
                self.session = await self.client.connect(self.server_transport)
            else:
                # Default to stdio connection
                from mcp.client.stdio import stdio_client
                self.session = await stdio_client(
                    "python", 
                    ["-m", "src.mcp.server"]
                )
            
            # Get available tools
            tools_result = await self.session.list_tools()
            self.available_tools = {tool.name: tool for tool in tools_result.tools}
            
            logger.info(f"Connected to Legal MCP Server with {len(self.available_tools)} tools")
            return True
            
        except Exception as e:
            logger.error(f"Failed to connect to MCP server: {e}")
            return False
    
    async def disconnect(self):
        """Disconnect from the MCP server"""
        if self.session:
            await self.session.close()
            self.session = None
    
    async def get_server_info(self) -> Dict[str, Any]:
        """Get information about the MCP server"""
        if not self.session:
            raise RuntimeError("Not connected to MCP server")
        
        try:
            # This would be a custom call to get server info
            # For now, return basic info about available tools
            return {
                "connected": True,
                "tools_available": len(self.available_tools),
                "available_tools": list(self.available_tools.keys()),
                "connection_time": datetime.now().isoformat()
            }
        except Exception as e:
            logger.error(f"Failed to get server info: {e}")
            return {"connected": False, "error": str(e)}
    
    # Legal Research Methods
    async def search_statutes(self, 
                            query: str, 
                            jurisdiction: LegalJurisdiction = LegalJurisdiction.FLORIDA,
                            search_type: str = "statutes") -> Dict[str, Any]:
        """Search for relevant statutes and legal provisions"""
        if not self.session:
            raise RuntimeError("Not connected to MCP server")
        
        try:
            result = await self.session.call_tool(
                "search_statutes",
                {
                    "query": query,
                    "jurisdiction": jurisdiction.value,
                    "search_type": search_type
                }
            )
            
            # Parse and validate response
            if result.content and len(result.content) > 0:
                response_data = json.loads(result.content[0].text)
                return validate_legal_tool_response(response_data, "search_statutes")
            
            return {"success": False, "error": "Empty response from server"}
            
        except Exception as e:
            logger.error(f"Statute search failed: {e}")
            return {"success": False, "error": str(e)}
    
    async def find_case_law(self,
                          legal_issue: str,
                          jurisdiction: LegalJurisdiction = LegalJurisdiction.FLORIDA,
                          date_range: Optional[Dict[str, str]] = None,
                          limit: int = 5) -> Dict[str, Any]:
        """Find relevant case law and precedents"""
        if not self.session:
            raise RuntimeError("Not connected to MCP server")
        
        try:
            params = {
                "legal_issue": legal_issue,
                "jurisdiction": jurisdiction.value,
                "limit": limit
            }
            
            if date_range:
                params["date_range"] = date_range
                
            result = await self.session.call_tool("find_case_law", params)
            
            if result.content and len(result.content) > 0:
                response_data = json.loads(result.content[0].text)
                return validate_legal_tool_response(response_data, "find_case_law")
            
            return {"success": False, "error": "Empty response from server"}
            
        except Exception as e:
            logger.error(f"Case law search failed: {e}")
            return {"success": False, "error": str(e)}
    
    # Document Processing Methods
    async def process_document(self,
                             file_path: str,
                             case_id: str,
                             document_type: DocumentType = DocumentType.GENERAL,
                             extract_entities: bool = True) -> Dict[str, Any]:
        """Process a legal document and extract structured information"""
        if not self.session:
            raise RuntimeError("Not connected to MCP server")
        
        try:
            result = await self.session.call_tool(
                "process_document",
                {
                    "file_path": file_path,
                    "case_id": case_id,
                    "document_type": document_type.value,
                    "extract_entities": extract_entities
                }
            )
            
            if result.content and len(result.content) > 0:
                response_data = json.loads(result.content[0].text)
                return validate_legal_tool_response(response_data, "process_document")
            
            return {"success": False, "error": "Empty response from server"}
            
        except Exception as e:
            logger.error(f"Document processing failed: {e}")
            return {"success": False, "error": str(e)}
    
    async def transcribe_audio(self,
                             audio_path: str,
                             case_id: str,
                             hearing_type: str = "general",
                             speaker_labels: Optional[Dict[str, str]] = None,
                             extract_legal_moments: bool = True) -> Dict[str, Any]:
        """Transcribe legal audio recordings"""
        if not self.session:
            raise RuntimeError("Not connected to MCP server")
        
        try:
            params = {
                "audio_path": audio_path,
                "case_id": case_id,  
                "hearing_type": hearing_type,
                "extract_legal_moments": extract_legal_moments
            }
            
            if speaker_labels:
                params["speaker_labels"] = speaker_labels
                
            result = await self.session.call_tool("transcribe_audio", params)
            
            if result.content and len(result.content) > 0:
                response_data = json.loads(result.content[0].text)
                return validate_legal_tool_response(response_data, "transcribe_audio")
            
            return {"success": False, "error": "Empty response from server"}
            
        except Exception as e:
            logger.error(f"Audio transcription failed: {e}")
            return {"success": False, "error": str(e)}
    
    # Case Analysis Methods
    async def analyze_case(self,
                         case_id: str,
                         analysis_type: AnalysisType = AnalysisType.OVERVIEW,
                         focus_areas: Optional[List[str]] = None) -> Dict[str, Any]:
        """Perform comprehensive case analysis"""
        if not self.session:
            raise RuntimeError("Not connected to MCP server")
        
        try:
            params = {
                "case_id": case_id,
                "analysis_type": analysis_type.value
            }
            
            if focus_areas:
                params["focus_areas"] = focus_areas
                
            result = await self.session.call_tool("analyze_case", params)
            
            if result.content and len(result.content) > 0:
                response_data = json.loads(result.content[0].text)
                return validate_legal_tool_response(response_data, "analyze_case")
            
            return {"success": False, "error": "Empty response from server"}
            
        except Exception as e:
            logger.error(f"Case analysis failed: {e}")
            return {"success": False, "error": str(e)}
    
    async def generate_motion(self,
                            motion_type: MotionType,
                            case_id: str,
                            legal_arguments: Optional[List[str]] = None,
                            supporting_cases: Optional[List[str]] = None,
                            urgency_level: str = "standard") -> Dict[str, Any]:
        """Generate a legal motion"""
        if not self.session:
            raise RuntimeError("Not connected to MCP server")
        
        try:
            params = {
                "motion_type": motion_type.value,
                "case_id": case_id,
                "urgency_level": urgency_level
            }
            
            if legal_arguments:
                params["legal_arguments"] = legal_arguments
                
            if supporting_cases:
                params["supporting_cases"] = supporting_cases
                
            result = await self.session.call_tool("generate_motion", params)
            
            if result.content and len(result.content) > 0:
                response_data = json.loads(result.content[0].text)
                return validate_legal_tool_response(response_data, "generate_motion")
            
            return {"success": False, "error": "Empty response from server"}
            
        except Exception as e:
            logger.error(f"Motion generation failed: {e}")
            return {"success": False, "error": str(e)}
    
    # Vector Search Methods
    async def legal_similarity_search(self,
                                    query: str,
                                    collection_types: Optional[List[str]] = None,
                                    case_id: Optional[str] = None,
                                    limit: int = 5) -> Dict[str, Any]:
        """Perform semantic search across legal document collections"""
        if not self.session:
            raise RuntimeError("Not connected to MCP server")
        
        try:
            params = {
                "query": query,
                "limit": limit
            }
            
            if collection_types:
                params["collection_types"] = collection_types
                
            if case_id:
                params["case_id"] = case_id
                
            result = await self.session.call_tool("legal_similarity_search", params)
            
            if result.content and len(result.content) > 0:
                response_data = json.loads(result.content[0].text)
                return validate_legal_tool_response(response_data, "legal_similarity_search")
            
            return {"success": False, "error": "Empty response from server"}
            
        except Exception as e:
            logger.error(f"Similarity search failed: {e}")
            return {"success": False, "error": str(e)}
    
    # Utility Methods
    async def list_available_tools(self) -> List[str]:
        """List all available tools on the server"""
        return list(self.available_tools.keys())
    
    async def get_tool_info(self, tool_name: str) -> Optional[Tool]:
        """Get information about a specific tool"""
        return self.available_tools.get(tool_name)
    
    async def health_check(self) -> Dict[str, Any]:
        """Check the health of the MCP connection and server"""
        try:
            if not self.session:
                return {"healthy": False, "error": "Not connected"}
            
            # Try a simple operation
            tools = await self.session.list_tools()
            
            return {
                "healthy": True,
                "tools_available": len(tools.tools),
                "connection_active": True,
                "timestamp": datetime.now().isoformat()
            }
            
        except Exception as e:
            return {
                "healthy": False,
                "error": str(e),
                "timestamp": datetime.now().isoformat()
            }


# Convenience functions for common operations
async def quick_statute_search(query: str, jurisdiction: str = "FL") -> Dict[str, Any]:
    """Quick statute search without managing client connection"""
    client = LegalMCPClient()
    try:
        await client.connect()
        result = await client.search_statutes(
            query=query,
            jurisdiction=LegalJurisdiction(jurisdiction)
        )
        return result
    finally:
        await client.disconnect()


async def quick_case_analysis(case_id: str, analysis_type: str = "overview") -> Dict[str, Any]:
    """Quick case analysis without managing client connection"""
    client = LegalMCPClient()
    try:
        await client.connect()
        result = await client.analyze_case(
            case_id=case_id,
            analysis_type=AnalysisType(analysis_type)
        )
        return result
    finally:
        await client.disconnect()


async def quick_document_processing(file_path: str, case_id: str, doc_type: str = "general") -> Dict[str, Any]:
    """Quick document processing without managing client connection"""
    client = LegalMCPClient()
    try:
        await client.connect()
        result = await client.process_document(
            file_path=file_path,
            case_id=case_id,
            document_type=DocumentType(doc_type)
        )
        return result
    finally:
        await client.disconnect()


# Context manager for easier client usage
class LegalMCPContext:
    """Context manager for Legal MCP Client"""
    
    def __init__(self, server_transport=None):
        self.client = LegalMCPClient(server_transport)
    
    async def __aenter__(self) -> LegalMCPClient:
        await self.client.connect()
        return self.client
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        await self.client.disconnect()


# Example usage
async def example_usage():
    """Example of how to use the Legal MCP Client"""
    
    # Using context manager (recommended)
    async with LegalMCPContext() as client:
        # Search for statutes
        statutes = await client.search_statutes(
            query="fourth amendment search and seizure",
            jurisdiction=LegalJurisdiction.FLORIDA
        )
        print(f"Found {statutes.get('results_count', 0)} statutes")
        
        # Process a document
        doc_result = await client.process_document(
            file_path="/path/to/legal/document.pdf",
            case_id="CASE-2024-001",
            document_type=DocumentType.MOTION
        )
        print(f"Document processing: {doc_result.get('success', False)}")
        
        # Analyze case
        analysis = await client.analyze_case(
            case_id="CASE-2024-001",
            analysis_type=AnalysisType.COMPREHENSIVE
        )
        print(f"Case analysis completed: {analysis.get('success', False)}")
        
        # Generate motion
        motion = await client.generate_motion(
            motion_type=MotionType.SUPPRESS_EVIDENCE,
            case_id="CASE-2024-001",
            legal_arguments=["Fourth Amendment violation", "Improper search warrant"]
        )
        print(f"Motion generated: {motion.get('success', False)}")


if __name__ == "__main__":
    # Run example
    asyncio.run(example_usage())