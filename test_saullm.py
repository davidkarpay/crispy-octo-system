#!/usr/bin/env python3
"""
Test SaulLM Legal Model - Simple Examples
"""

import requests
import json

def test_saullm(prompt):
    """Send a prompt to SaulLM and return the response"""
    
    # Ollama API endpoint
    url = "http://localhost:11434/api/generate"
    
    # Request payload
    payload = {
        "model": "initium/law_model",  # SaulLM model name
        "prompt": prompt,
        "stream": False,  # Get complete response at once
        "options": {
            "temperature": 0.7,
            "num_ctx": 32768  # Use full context window
        }
    }
    
    try:
        # Make the request
        response = requests.post(url, json=payload)
        response.raise_for_status()
        
        # Parse response
        result = response.json()
        return result.get('response', 'No response')
        
    except requests.exceptions.ConnectionError:
        return "Error: Cannot connect to Ollama. Make sure it's running with 'ollama serve'"
    except Exception as e:
        return f"Error: {str(e)}"

# Example legal questions
print("🏛️  Testing SaulLM Legal Model")
print("=" * 60)

# Test 1: Basic legal concept
print("\n📚 Test 1: Basic Legal Concept")
print("Question: What is the difference between common law and civil law systems?")
print("\nSaulLM Response:")
response = test_saullm("What is the difference between common law and civil law systems?")
print(response[:500] + "..." if len(response) > 500 else response)

# Test 2: Contract analysis
print("\n\n📄 Test 2: Contract Clause Analysis")
contract_prompt = """Analyze this contract clause:

"The Employee agrees that for a period of two (2) years following termination of employment, 
they shall not directly or indirectly engage in any business that competes with the Company 
within a radius of 50 miles from any Company location."

Is this non-compete clause likely to be enforceable?"""

print("Question:", contract_prompt)
print("\nSaulLM Response:")
response = test_saullm(contract_prompt)
print(response[:500] + "..." if len(response) > 500 else response)

# Test 3: Legal procedure
print("\n\n⚖️  Test 3: Legal Procedure")
print("Question: What are the basic steps in filing a civil lawsuit?")
print("\nSaulLM Response:")
response = test_saullm("What are the basic steps in filing a civil lawsuit?")
print(response[:500] + "..." if len(response) > 500 else response)

print("\n" + "=" * 60)
print("✅ Tests complete!")