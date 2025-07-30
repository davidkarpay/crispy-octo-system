#!/usr/bin/env python3
"""
Interactive SaulLM Demo - Try the Legal AI Model
"""

import requests
import json
import sys
from datetime import datetime

class SaulLMDemo:
    def __init__(self):
        self.base_url = "http://localhost:11434"
        self.model = "initium/law_model"
        
    def check_ollama(self):
        """Check if Ollama is running"""
        try:
            response = requests.get(f"{self.base_url}/api/tags")
            return response.status_code == 200
        except:
            return False
    
    def query_saullm(self, prompt, temperature=0.7):
        """Send query to SaulLM"""
        payload = {
            "model": self.model,
            "prompt": prompt,
            "stream": False,
            "options": {
                "temperature": temperature,
                "num_ctx": 32768
            }
        }
        
        try:
            print("\n🔄 Thinking...\n")
            response = requests.post(f"{self.base_url}/api/generate", json=payload)
            response.raise_for_status()
            
            result = response.json()
            return result.get('response', 'No response generated')
            
        except Exception as e:
            return f"Error: {str(e)}"
    
    def run_demo(self):
        """Run interactive demo"""
        print("🏛️  SaulLM Legal AI Demo")
        print("=" * 60)
        print("This is a specialized legal language model trained on legal texts.")
        print("It can help with contract analysis, legal research, and more.")
        print("=" * 60)
        
        # Check Ollama
        if not self.check_ollama():
            print("\n❌ Ollama is not running!")
            print("Please start it with: ollama serve")
            print("\nThen run this script again.")
            return
        
        print("\n✅ Connected to Ollama")
        print(f"📚 Using model: {self.model}\n")
        
        # Predefined examples
        examples = {
            "1": {
                "name": "Contract Analysis",
                "prompt": """Please analyze this employment contract clause:

'The Company shall pay Employee a base salary of $100,000 per year, payable in accordance 
with the Company's standard payroll practices. In addition, Employee shall be eligible for 
an annual performance bonus of up to 25% of base salary, based on achievement of performance 
goals to be established by the Board of Directors.'

What are the key compensation terms and what should the employee be aware of?"""
            },
            "2": {
                "name": "Legal Term Definition",
                "prompt": "Explain the legal concept of 'consideration' in contract law with examples."
            },
            "3": {
                "name": "Compliance Question",
                "prompt": "What are the main requirements for GDPR compliance for a small business?"
            },
            "4": {
                "name": "Legal Procedure",
                "prompt": "What is the discovery process in civil litigation and what are the main types of discovery?"
            },
            "5": {
                "name": "Legal Document Drafting",
                "prompt": "Draft a basic non-disclosure agreement (NDA) template for a business consulting relationship."
            }
        }
        
        while True:
            print("\n📋 Choose an option:")
            print("1-5: Run predefined examples")
            print("C: Custom question")
            print("Q: Quit")
            
            choice = input("\nYour choice: ").strip().upper()
            
            if choice == 'Q':
                print("\n👋 Goodbye!")
                break
                
            elif choice in ['1', '2', '3', '4', '5']:
                example = examples[choice]
                print(f"\n🔍 Example: {example['name']}")
                print(f"📝 Prompt: {example['prompt'][:100]}...")
                
                response = self.query_saullm(example['prompt'])
                
                print("\n💡 SaulLM Response:")
                print("-" * 60)
                print(response)
                print("-" * 60)
                
            elif choice == 'C':
                print("\n✏️  Enter your legal question (or 'back' to return):")
                custom_prompt = input("\n> ").strip()
                
                if custom_prompt.lower() == 'back':
                    continue
                    
                response = self.query_saullm(custom_prompt)
                
                print("\n💡 SaulLM Response:")
                print("-" * 60)
                print(response)
                print("-" * 60)
                
            else:
                print("❌ Invalid choice. Please try again.")
            
            input("\n[Press Enter to continue]")

if __name__ == "__main__":
    demo = SaulLMDemo()
    demo.run_demo()