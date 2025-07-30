#!/usr/bin/env python3
"""
Demo Inference Script for SaulLM Criminal Defense Model
Test the trained model with sample criminal defense prompts.
"""

import torch
from transformers import AutoTokenizer, AutoModelForCausalLM
from pathlib import Path
import argparse
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class SaulLMCriminalDefenseDemo:
    """Demo class for testing the trained model"""
    
    def __init__(self, model_path: str):
        self.model_path = model_path
        self.tokenizer = None
        self.model = None
        self.load_model()
    
    def load_model(self):
        """Load the trained model and tokenizer"""
        logger.info(f"Loading model from {self.model_path}")
        
        self.tokenizer = AutoTokenizer.from_pretrained(self.model_path)
        self.model = AutoModelForCausalLM.from_pretrained(
            self.model_path,
            torch_dtype=torch.bfloat16,
            device_map="auto"
        )
        
        if self.tokenizer.pad_token is None:
            self.tokenizer.pad_token = self.tokenizer.eos_token
        
        logger.info("Model loaded successfully")
    
    def format_prompt(self, prompt: str) -> str:
        """Format prompt with legal system message"""
        system_prompt = """You are SaulLM, a specialized legal AI assistant for criminal defense attorneys. You provide accurate, well-researched legal analysis and draft documents for criminal defense cases in US courts. Always cite relevant case law and statutes when applicable."""
        
        formatted_prompt = f"""<s>[INST] <<SYS>>
{system_prompt}
<</SYS>>

{prompt} [/INST] """
        
        return formatted_prompt
    
    def generate_response(self, prompt: str, max_new_tokens: int = 512) -> str:
        """Generate response from the model"""
        formatted_prompt = self.format_prompt(prompt)
        
        # Tokenize
        inputs = self.tokenizer(
            formatted_prompt,
            return_tensors="pt",
            truncation=True,
            max_length=3584  # Leave room for generation
        ).to(self.model.device)
        
        # Generate
        with torch.no_grad():
            outputs = self.model.generate(
                **inputs,
                max_new_tokens=max_new_tokens,
                temperature=0.7,
                top_p=0.9,
                do_sample=True,
                pad_token_id=self.tokenizer.pad_token_id,
                eos_token_id=self.tokenizer.eos_token_id
            )
        
        # Decode response (remove prompt)
        response = self.tokenizer.decode(
            outputs[0][inputs['input_ids'].shape[1]:], 
            skip_special_tokens=True
        )
        
        return response.strip()
    
    def run_demo(self):
        """Run interactive demo"""
        print("🏛️  SaulLM Criminal Defense Model Demo")
        print("=" * 60)
        print("Enter criminal defense legal prompts. Type 'quit' to exit.")
        print("=" * 60)
        
        # Sample prompts for quick testing
        sample_prompts = {
            "1": "Draft a motion to suppress evidence obtained during a warrantless vehicle search where the officer claimed to smell marijuana.",
            "2": "Write a bond motion for a defendant charged with burglary who has strong community ties but one prior conviction.",
            "3": "Prepare an entrapment defense argument for a drug trafficking case involving prolonged government persuasion.",
            "4": "Draft a motion to suppress statements made during custodial interrogation without Miranda warnings.",
            "5": "Analyze the legal issues in a case where evidence was obtained through an illegal search and seizure."
        }
        
        while True:
            print("\n📋 Options:")
            print("1-5: Use sample prompts")
            print("C: Custom prompt") 
            print("Q: Quit")
            
            choice = input("\nYour choice: ").strip().upper()
            
            if choice == 'Q':
                print("👋 Goodbye!")
                break
            elif choice in ['1', '2', '3', '4', '5']:
                prompt = sample_prompts[choice]
                print(f"\n📝 Sample Prompt {choice}:")
                print(f"'{prompt[:100]}...'")
            elif choice == 'C':
                prompt = input("\nEnter your legal prompt: ").strip()
                if not prompt:
                    continue
            else:
                print("❌ Invalid choice. Please try again.")
                continue
            
            print("\n🔄 Generating response...")
            try:
                response = self.generate_response(prompt)
                
                print("\n💡 SaulLM Response:")
                print("-" * 60)
                print(response)
                print("-" * 60)
                
            except Exception as e:
                print(f"❌ Error generating response: {e}")
            
            input("\n[Press Enter to continue]")

def main():
    parser = argparse.ArgumentParser(description="Demo inference for SaulLM Criminal Defense")
    parser.add_argument("--model_path", type=str, 
                       default="./models/saul_rlhf/final",
                       help="Path to trained model")
    parser.add_argument("--interactive", action="store_true",
                       help="Run interactive demo")
    parser.add_argument("--prompt", type=str,
                       help="Single prompt to test")
    
    args = parser.parse_args()
    
    # Check if model exists
    if not Path(args.model_path).exists():
        print(f"❌ Model not found at {args.model_path}")
        print("Please train the model first or provide correct path.")
        return
    
    # Initialize demo
    demo = SaulLMCriminalDefenseDemo(args.model_path)
    
    if args.interactive:
        demo.run_demo()
    elif args.prompt:
        print(f"📝 Prompt: {args.prompt}")
        print("\n🔄 Generating response...")
        response = demo.generate_response(args.prompt)
        print("\n💡 Response:")
        print("-" * 60)
        print(response)
        print("-" * 60)
    else:
        # Quick test with sample prompt
        sample_prompt = "Draft a motion to suppress evidence obtained during a warrantless search."
        print(f"📝 Testing with sample prompt: {sample_prompt}")
        print("\n🔄 Generating response...")
        response = demo.generate_response(sample_prompt)
        print("\n💡 Response:")
        print("-" * 60)
        print(response)
        print("-" * 60)

if __name__ == "__main__":
    main()