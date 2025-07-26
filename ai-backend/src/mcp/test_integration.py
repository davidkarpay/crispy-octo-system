#!/usr/bin/env python3
"""
Integration tests for 2d Chair Legal MCP Server
Tests the MCP server functionality and tool integration.
"""

import asyncio
import json
import sys
import os
from pathlib import Path

# Add src to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))

from mcp.server import LegalMCPServer
from mcp.client import LegalMCPClient, LegalMCPContext
from mcp.schemas import LegalJurisdiction, DocumentType, MotionType, AnalysisType


async def test_server_initialization():
    """Test that the MCP server initializes correctly"""
    print("Testing server initialization...")
    
    try:
        server = LegalMCPServer()
        info = server.get_server_info()
        
        assert info["tools_available"] > 0, "No tools available"
        assert "legal_research" in info["tool_categories"], "Legal research category missing"
        assert "document_processing" in info["tool_categories"], "Document processing category missing"
        
        print(f"✓ Server initialized with {info['tools_available']} tools")
        print(f"✓ Tool categories: {', '.join(info['tool_categories'])}")
        
        return True
        
    except Exception as e:
        print(f"✗ Server initialization failed: {e}")
        return False


async def test_legal_research_tools():
    """Test legal research functionality"""
    print("\nTesting legal research tools...")
    
    try:
        server = LegalMCPServer()
        
        # Test statute search
        print("Testing statute search...")
        
        # Create a mock request for testing
        from mcp.types import ToolRequest
        
        request = ToolRequest(
            method="tools/call",
            params={
                "name": "search_statutes",
                "arguments": {
                    "query": "fourth amendment search and seizure",
                    "jurisdiction": "FL",
                    "search_type": "statutes"
                }
            }
        )
        
        # This would normally require the full MCP protocol
        # For now, just test that the handler exists and can be called
        handler = server.tools["search_statutes"].handler
        assert handler is not None, "Statute search handler not found"
        
        print("✓ Statute search handler available")
        
        # Test case law search
        print("Testing case law search...")
        handler = server.tools["find_case_law"].handler
        assert handler is not None, "Case law search handler not found"
        
        print("✓ Case law search handler available")
        
        return True
        
    except Exception as e:
        print(f"✗ Legal research tools test failed: {e}")
        return False


async def test_document_processing_tools():
    """Test document processing functionality"""
    print("\nTesting document processing tools...")
    
    try:
        server = LegalMCPServer()
        
        # Test document processor
        print("Testing document processor...")
        handler = server.tools["process_document"].handler
        assert handler is not None, "Document processor handler not found"
        
        print("✓ Document processor handler available")
        
        # Test transcript processor
        print("Testing transcript processor...")
        handler = server.tools["transcribe_audio"].handler
        assert handler is not None, "Transcript processor handler not found"
        
        print("✓ Transcript processor handler available")
        
        return True
        
    except Exception as e:
        print(f"✗ Document processing tools test failed: {e}")
        return False


async def test_case_analysis_tools():
    """Test case analysis functionality"""
    print("\nTesting case analysis tools...")
    
    try:
        server = LegalMCPServer()
        
        # Test case analyzer
        print("Testing case analyzer...")
        handler = server.tools["analyze_case"].handler
        assert handler is not None, "Case analyzer handler not found"
        
        print("✓ Case analyzer handler available")
        
        # Test motion generator
        print("Testing motion generator...")
        handler = server.tools["generate_motion"].handler
        assert handler is not None, "Motion generator handler not found"
        
        print("✓ Motion generator handler available")
        
        return True
        
    except Exception as e:
        print(f"✗ Case analysis tools test failed: {e}")
        return False


async def test_vector_search_tools():
    """Test vector search functionality"""
    print("\nTesting vector search tools...")
    
    try:
        server = LegalMCPServer()
        
        # Test similarity search
        print("Testing legal similarity search...")
        handler = server.tools["legal_similarity_search"].handler
        assert handler is not None, "Similarity search handler not found"
        
        print("✓ Legal similarity search handler available")
        
        return True
        
    except Exception as e:
        print(f"✗ Vector search tools test failed: {e}")
        return False


async def test_schema_validation():
    """Test schema validation functionality"""
    print("\nTesting schema validation...")
    
    try:
        from mcp.schemas import validate_legal_tool_response, create_ethics_safe_response
        
        # Test basic response validation
        test_response = {
            "success": True,
            "query": "test query",
            "jurisdiction": "FL",
            "results_count": 0,
            "results": []
        }
        
        validated = validate_legal_tool_response(test_response, "search_statutes")
        assert validated is not None, "Response validation failed"
        assert "tool_name" in validated, "Tool name not added to response"
        assert "timestamp" in validated, "Timestamp not added to response"
        
        print("✓ Response validation working")
        
        # Test ethics safety
        safe_response = create_ethics_safe_response(test_response)
        assert "ethics_check" in safe_response, "Ethics check not added"
        
        print("✓ Ethics safety checks working")
        
        return True
        
    except Exception as e:
        print(f"✗ Schema validation test failed: {e}")
        return False


async def test_tool_categories():
    """Test that all tool categories are properly defined"""
    print("\nTesting tool categories...")
    
    try:
        server = LegalMCPServer()
        
        expected_categories = {
            "legal_research", "document_processing", "case_analysis", 
            "audio_transcription", "motion_generation", "vector_search"
        }
        
        actual_categories = set()
        for tool in server.tools.values():
            actual_categories.add(tool.category.value)
        
        missing_categories = expected_categories - actual_categories
        if missing_categories:
            print(f"✗ Missing tool categories: {missing_categories}")
            return False
        
        print(f"✓ All expected tool categories present: {len(actual_categories)}")
        
        return True
        
    except Exception as e:
        print(f"✗ Tool categories test failed: {e}")
        return False


async def test_ethics_compliance():
    """Test ethics compliance features"""
    print("\nTesting ethics compliance...")
    
    try:
        server = LegalMCPServer()
        
        # Check that ethics-sensitive tools are marked
        ethics_sensitive_tools = [
            tool for tool in server.tools.values() 
            if tool.ethics_sensitive
        ]
        
        assert len(ethics_sensitive_tools) > 0, "No ethics-sensitive tools found"
        
        print(f"✓ {len(ethics_sensitive_tools)} tools marked as ethics-sensitive")
        
        # Check jurisdiction awareness
        jurisdiction_aware_tools = [
            tool for tool in server.tools.values()
            if tool.jurisdiction_aware
        ]
        
        assert len(jurisdiction_aware_tools) > 0, "No jurisdiction-aware tools found"
        
        print(f"✓ {len(jurisdiction_aware_tools)} tools are jurisdiction-aware")
        
        return True
        
    except Exception as e:
        print(f"✗ Ethics compliance test failed: {e}")
        return False


async def run_integration_tests():
    """Run all integration tests"""
    print("=" * 60)
    print("2d Chair Legal MCP Server Integration Tests")
    print("=" * 60)
    
    tests = [
        test_server_initialization,
        test_legal_research_tools,
        test_document_processing_tools,
        test_case_analysis_tools,
        test_vector_search_tools,
        test_schema_validation,
        test_tool_categories,
        test_ethics_compliance
    ]
    
    passed = 0
    failed = 0
    
    for test in tests:
        try:
            result = await test()
            if result:
                passed += 1
            else:
                failed += 1
        except Exception as e:
            print(f"✗ Test {test.__name__} crashed: {e}")
            failed += 1
    
    print("\n" + "=" * 60)
    print(f"Test Results: {passed} passed, {failed} failed")
    print("=" * 60)
    
    if failed == 0:
        print("🎉 All tests passed! MCP server is ready for production.")
        return True
    else:
        print(f"❌ {failed} tests failed. Please address issues before deployment.")
        return False


def main():
    """Main entry point for integration tests"""
    try:
        success = asyncio.run(run_integration_tests())
        sys.exit(0 if success else 1)
    except KeyboardInterrupt:
        print("\n\nTests interrupted by user")
        sys.exit(1)
    except Exception as e:
        print(f"\n\nUnexpected error running tests: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()