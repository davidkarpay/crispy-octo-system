#!/usr/bin/env python3
"""
Test RAG System for 2d Chair Legal AI
Demonstrates how Mistral can access legal research documents through RAG pipeline
"""

import sys
import os
sys.path.append('ai-backend')

from src.utils.enhanced_vector_store import LegalRAGPipeline
from src.utils.vector_store import VectorStore
import json

def test_rag_queries():
    """Test various legal queries against the RAG system"""
    
    print("🏛️ Testing 2d Chair Legal RAG System")
    print("=" * 60)
    
    # Initialize RAG pipeline
    print("\n📚 Initializing Legal RAG Pipeline...")
    rag_pipeline = LegalRAGPipeline()
    
    # Check collection statistics
    stats = rag_pipeline.get_collection_stats()
    print("\n📊 Knowledge Base Status:")
    total_docs = 0
    for name, stat in stats.items():
        count = stat['document_count']
        total_docs += count
        print(f"  - {name}: {count} chunks")
    print(f"  📑 Total: {total_docs} document chunks")
    
    # Test queries
    test_queries = [
        {
            "query": "What are the requirements for a probation violation bond hearing in Florida?",
            "collection_types": ["criminal_procedure"],
            "description": "Probation Violation Bond Requirements"
        },
        {
            "query": "Can the odor of marijuana alone justify a vehicle search?",
            "collection_types": ["constitutional_law"],
            "description": "Fourth Amendment - Odor as Probable Cause"
        },
        {
            "query": "What constitutes entrapment as a defense in Florida criminal cases?",
            "collection_types": ["defense_strategies"],
            "description": "Entrapment Defense Elements"
        },
        {
            "query": "What are the pretrial detention standards under Florida law?",
            "collection_types": ["criminal_procedure"],
            "description": "Pretrial Detention Standards"
        },
        {
            "query": "What is required for civil asset forfeiture proceedings?",
            "collection_types": ["civil_procedure"],
            "description": "Asset Forfeiture Requirements"
        }
    ]
    
    print("\n🔍 Testing Legal Queries:\n")
    
    for i, test_case in enumerate(test_queries, 1):
        print(f"{i}. {test_case['description']}")
        print(f"   Query: {test_case['query']}")
        
        try:
            # Perform similarity search
            results = rag_pipeline.legal_similarity_search(
                query=test_case['query'],
                collection_types=test_case['collection_types'],
                k=3
            )
            
            print(f"   ✅ Found {len(results)} relevant documents")
            
            if results:
                # Display first result preview
                first_doc = results[0]
                content_preview = first_doc.page_content[:200].replace('\n', ' ')
                print(f"   📄 Top Result Preview: {content_preview}...")
                
                # Show metadata
                metadata = first_doc.metadata
                print(f"   📋 Source: {metadata.get('filename', 'Unknown')}")
                print(f"   🏷️ Type: {metadata.get('doc_type', 'Unknown')}")
                print(f"   ⚖️ Category: {metadata.get('category', 'Unknown')}")
                
        except Exception as e:
            print(f"   ❌ Error: {str(e)}")
        
        print()
    
    # Test specialized search functions
    print("\n🎯 Testing Specialized Search Functions:\n")
    
    # Find legal precedents
    print("1. Finding Legal Precedents on Probation Violations:")
    try:
        precedents = rag_pipeline.find_legal_precedents(
            issue="probation violation bond hearing requirements",
            jurisdiction="FL",
            k=3
        )
        print(f"   ✅ Found {len(precedents)} relevant precedents")
        if precedents:
            print(f"   📄 Example: {precedents[0].page_content[:150]}...")
    except Exception as e:
        print(f"   ❌ Error: {str(e)}")
    
    print("\n2. Finding Relevant Statutes on Pretrial Detention:")
    try:
        statutes = rag_pipeline.find_relevant_statutes(
            legal_issue="pretrial detention bail requirements",
            jurisdiction="FL",
            k=3
        )
        print(f"   ✅ Found {len(statutes)} relevant statutes")
        if statutes:
            print(f"   📄 Example: {statutes[0].page_content[:150]}...")
    except Exception as e:
        print(f"   ❌ Error: {str(e)}")
    
    print("\n3. Finding Motion Templates for Bond Hearings:")
    try:
        templates = rag_pipeline.find_motion_templates(
            motion_type="motion for bond reduction probation violation",
            k=2
        )
        print(f"   ✅ Found {len(templates)} relevant templates")
        if templates:
            print(f"   📄 Example: {templates[0].page_content[:150]}...")
    except Exception as e:
        print(f"   ❌ Error: {str(e)}")
    
    print("\n" + "=" * 60)
    print("✅ RAG System Test Complete")
    
    # Return sample results for integration with Mistral
    if total_docs > 0:
        print("\n💡 Integration with Mistral:")
        print("The RAG system can now provide these retrieved documents")
        print("as context to Mistral for answering legal questions.")
        print("\nExample Mistral prompt with RAG context:")
        print("---")
        print("Context: [Retrieved legal documents inserted here]")
        print("Question: What are the requirements for a probation violation bond hearing?")
        print("Answer: Based on the provided legal documents...")
        return True
    else:
        print("\n⚠️ No documents found in knowledge base.")
        print("Please run the ingestion pipeline first.")
        return False

if __name__ == "__main__":
    test_rag_queries()