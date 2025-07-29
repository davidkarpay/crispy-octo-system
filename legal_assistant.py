#!/usr/bin/env python3
"""
Legal Assistant using SaulLM
A simple integration example for using SaulLM legal language model with Ollama
"""

import requests
import json
import sys
from typing import Dict, List, Optional
from datetime import datetime

class SaulLMLegalAssistant:
    """
    Legal Assistant powered by SaulLM-7B via Ollama
    Specialized for legal text analysis and document generation
    """
    
    def __init__(self, base_url: str = "http://localhost:11434"):
        self.base_url = base_url
        self.model = "initium/law_model"
        
    def is_ollama_running(self) -> bool:
        """Check if Ollama service is running"""
        try:
            response = requests.get(f"{self.base_url}/api/tags")
            return response.status_code == 200
        except requests.ConnectionError:
            return False
    
    def generate_response(self, prompt: str, context: str = "") -> Dict:
        """Generate response using SaulLM model"""
        if not self.is_ollama_running():
            return {"error": "Ollama service is not running. Please start it with 'ollama serve'"}
        
        full_prompt = f"Context: {context}\n\nQuestion: {prompt}" if context else prompt
        
        payload = {
            "model": self.model,
            "prompt": full_prompt,
            "stream": False,
            "options": {
                "temperature": 0.7,
                "num_ctx": 32768  # Use full 32K context window
            }
        }
        
        try:
            response = requests.post(f"{self.base_url}/api/generate", json=payload)
            response.raise_for_status()
            return response.json()
        except requests.RequestException as e:
            return {"error": f"Request failed: {str(e)}"}
    
    def analyze_contract(self, contract_text: str) -> Dict:
        """Analyze a legal contract for key terms and potential issues"""
        prompt = """
        Please analyze the following contract and provide:
        1. Key terms and obligations for each party
        2. Potential legal risks or issues
        3. Missing clauses that should be considered
        4. Overall assessment of the contract's completeness
        
        Contract text:
        """
        
        result = self.generate_response(prompt, contract_text)
        return result
    
    def draft_legal_memo(self, topic: str, facts: str) -> Dict:
        """Draft a legal memorandum on a given topic"""
        prompt = f"""
        Please draft a legal memorandum addressing the following:
        
        Topic: {topic}
        
        Facts: {facts}
        
        Please structure the memo with:
        1. Issue Statement
        2. Brief Answer
        3. Facts
        4. Analysis
        5. Conclusion
        
        Use proper legal memo format and cite relevant legal principles.
        """
        
        result = self.generate_response(prompt)
        return result
    
    def summarize_case_law(self, case_text: str) -> Dict:
        """Summarize key legal case for research purposes"""
        prompt = """
        Please provide a comprehensive summary of this legal case including:
        1. Case name and citation
        2. Key facts
        3. Legal issues presented
        4. Court's holding
        5. Legal reasoning
        6. Significance/precedential value
        
        Case text:
        """
        
        result = self.generate_response(prompt, case_text)
        return result
    
    def check_legal_compliance(self, regulation_area: str, business_activity: str) -> Dict:
        """Check compliance requirements for business activities"""
        prompt = f"""
        Please analyze the legal compliance requirements for:
        
        Regulation Area: {regulation_area}
        Business Activity: {business_activity}
        
        Provide:
        1. Key applicable laws and regulations
        2. Compliance requirements
        3. Potential penalties for non-compliance
        4. Recommended compliance steps
        """
        
        result = self.generate_response(prompt)
        return result

def main():
    """Main function to demonstrate SaulLM legal assistant capabilities"""
    assistant = SaulLMLegalAssistant()
    
    print("🏛️  SaulLM Legal Assistant")
    print("=" * 50)
    
    # Check if Ollama is running
    if not assistant.is_ollama_running():
        print("❌ Error: Ollama service is not running.")
        print("Please start Ollama with: ollama serve")
        sys.exit(1)
    
    print("✅ Connected to Ollama")
    print(f"📚 Using model: {assistant.model}")
    print()
    
    # Interactive mode
    while True:
        print("\nAvailable functions:")
        print("1. Analyze Contract")
        print("2. Draft Legal Memo")
        print("3. Summarize Case Law")
        print("4. Check Legal Compliance")
        print("5. General Legal Question")
        print("6. Exit")
        
        choice = input("\nSelect an option (1-6): ").strip()
        
        if choice == "1":
            print("\n📄 Contract Analysis")
            contract = input("Enter contract text (or file path): ").strip()
            if contract.startswith("/") and contract.endswith(".txt"):
                try:
                    with open(contract, 'r') as f:
                        contract = f.read()
                except FileNotFoundError:
                    print("File not found.")
                    continue
            
            print("🔄 Analyzing contract...")
            result = assistant.analyze_contract(contract)
            
        elif choice == "2":
            print("\n📝 Legal Memo Drafting")
            topic = input("Enter memo topic: ").strip()
            facts = input("Enter relevant facts: ").strip()
            
            print("🔄 Drafting memo...")
            result = assistant.draft_legal_memo(topic, facts)
            
        elif choice == "3":
            print("\n⚖️  Case Law Summary")
            case_text = input("Enter case text: ").strip()
            
            print("🔄 Summarizing case...")
            result = assistant.summarize_case_law(case_text)
            
        elif choice == "4":
            print("\n✅ Legal Compliance Check")
            regulation = input("Enter regulation area (e.g., GDPR, HIPAA): ").strip()
            activity = input("Enter business activity: ").strip()
            
            print("🔄 Checking compliance...")
            result = assistant.check_legal_compliance(regulation, activity)
            
        elif choice == "5":
            print("\n❓ General Legal Question")
            question = input("Enter your legal question: ").strip()
            
            print("🔄 Generating response...")
            result = assistant.generate_response(question)
            
        elif choice == "6":
            print("👋 Goodbye!")
            break
            
        else:
            print("Invalid choice. Please select 1-6.")
            continue
        
        # Display result
        print("\n" + "=" * 60)
        if "error" in result:
            print(f"❌ Error: {result['error']}")
        else:
            print("📋 Response:")
            print(result.get('response', 'No response generated'))
        print("=" * 60)

if __name__ == "__main__":
    main()