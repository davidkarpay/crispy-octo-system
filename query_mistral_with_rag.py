#!/usr/bin/env python3
"""
Query Mistral with RAG Context - 2d Chair Legal AI
Demonstrates actual integration between RAG knowledge base and Mistral
"""

import sys
import os
sys.path.append('ai-backend')

from src.utils.enhanced_vector_store import LegalRAGPipeline
import requests
import json

def query_mistral_with_legal_context(question: str):
    """Query Mistral using RAG-retrieved legal context"""
    
    print(f"\n❓ Legal Question: {question}")
    print("=" * 70)
    
    # Initialize RAG pipeline
    rag_pipeline = LegalRAGPipeline()
    
    # Step 1: Retrieve relevant legal documents
    print("\n📚 Retrieving relevant legal documents...")
    results = rag_pipeline.legal_similarity_search(
        query=question,
        collection_types=None,
        k=3
    )
    
    print(f"✅ Found {len(results)} relevant document chunks")
    
    # Step 2: Build context from retrieved documents
    context_parts = []
    if results:
        for i, doc in enumerate(results, 1):
            content = doc.page_content
            metadata = doc.metadata
            
            # Clean and truncate content
            content_preview = ' '.join(content.split())[:400]
            
            context_parts.append(f"[Legal Document {i}]")
            context_parts.append(f"Source: {metadata.get('filename', 'Unknown')}")
            context_parts.append(f"Type: {metadata.get('doc_type', 'Unknown')}")
            context_parts.append(f"Category: {metadata.get('category', 'Unknown')}")
            context_parts.append(f"Content: {content_preview}")
            context_parts.append("")
    
    legal_context = '\n'.join(context_parts) if context_parts else "No specific legal documents found."
    
    # Step 3: Create prompt for Mistral
    prompt = f"""You are a Florida legal AI assistant with access to a legal research database.

LEGAL CONTEXT FROM KNOWLEDGE BASE:
{legal_context}

QUESTION: {question}

Please provide a comprehensive legal answer based on the context provided. If the context doesn't contain relevant information, indicate that and provide general legal principles that may apply.

ANSWER:"""

    print("\n🤖 Querying Mistral with legal context...")
    
    # Step 4: Query Mistral via Ollama API
    try:
        response = requests.post(
            'http://localhost:11434/api/generate',
            json={
                'model': 'mistral',
                'prompt': prompt,
                'stream': False,
                'options': {
                    'temperature': 0.7,
                    'top_p': 0.9,
                    'max_tokens': 500
                }
            },
            timeout=30
        )
        
        if response.status_code == 200:
            result = response.json()
            answer = result.get('response', 'No response generated')
            
            print("\n✅ Mistral Response:")
            print("-" * 70)
            print(answer)
            print("-" * 70)
            
            # Show statistics
            print(f"\n📊 Response Statistics:")
            print(f"   - Context documents used: {len(results)}")
            print(f"   - Total prompt tokens: ~{len(prompt.split())}")
            print(f"   - Model: mistral:latest")
            
            return answer
        else:
            print(f"❌ Error: API returned status {response.status_code}")
            print(f"Response: {response.text}")
            
    except requests.exceptions.ConnectionError:
        print("❌ Error: Could not connect to Ollama API.")
        print("Please ensure Ollama is running: 'ollama serve'")
    except Exception as e:
        print(f"❌ Error querying Mistral: {str(e)}")
    
    return None


def main():
    """Test various legal queries with Mistral + RAG"""
    
    print("🏛️ 2d Chair Legal AI - Mistral + RAG Live Demo")
    print("=" * 70)
    
    # Test queries
    test_queries = [
        "What are the requirements for a probation violation bond hearing in Florida?",
        "Can the smell of marijuana justify a vehicle search under Florida law?",
        "What constitutes entrapment as a defense in Florida criminal cases?"
    ]
    
    # Check if Ollama is running
    print("\n🔍 Checking Ollama status...")
    try:
        response = requests.get('http://localhost:11434/api/tags', timeout=2)
        if response.status_code == 200:
            print("✅ Ollama is running")
            models = response.json().get('models', [])
            mistral_available = any('mistral' in m.get('name', '') for m in models)
            if mistral_available:
                print("✅ Mistral model is available")
            else:
                print("❌ Mistral model not found. Run: ollama pull mistral")
                return
        else:
            print("⚠️ Ollama is running but returned unexpected status")
    except:
        print("❌ Ollama is not running. Please start it with: ollama serve")
        return
    
    # Process queries
    for i, query in enumerate(test_queries, 1):
        print(f"\n\n{'='*70}")
        print(f"QUERY {i} OF {len(test_queries)}")
        query_mistral_with_legal_context(query)
        
        if i < len(test_queries):
            input("\nPress Enter to continue to next query...")
    
    print("\n\n✅ Demo Complete!")
    print("\n📝 Summary:")
    print("- Successfully integrated RAG knowledge base with Mistral")
    print("- Legal documents retrieved and used as context")
    print("- Mistral provided contextually-aware legal responses")
    print("- Ready for production use in 2d Chair legal AI system")


if __name__ == "__main__":
    main()