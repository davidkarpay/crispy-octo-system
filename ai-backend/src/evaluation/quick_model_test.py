#!/usr/bin/env python3
"""
Quick model test to identify available models and run basic evaluation
"""

import requests
import json
import time
from datetime import datetime

def get_ollama_models():
    """Get available Ollama models"""
    try:
        response = requests.get("http://localhost:11434/api/tags", timeout=10)
        if response.status_code == 200:
            models_data = response.json()
            return [model['name'] for model in models_data.get('models', [])]
        else:
            print(f"Failed to get models: {response.status_code}")
            return []
    except Exception as e:
        print(f"Error connecting to Ollama: {e}")
        return []

def test_model(model_name, question):
    """Test a single model with a basic question"""
    start_time = time.time()
    
    try:
        payload = {
            "model": model_name,
            "prompt": question,
            "stream": False,
            "options": {
                "temperature": 0.1,
                "num_predict": 300  # Shorter response for quick test
            }
        }
        
        response = requests.post(
            "http://localhost:11434/api/generate",
            json=payload,
            timeout=30  # Shorter timeout for quick test
        )
        
        end_time = time.time()
        response_time = end_time - start_time
        
        if response.status_code == 200:
            data = response.json()
            return {
                "success": True,
                "response": data.get('response', ''),
                "response_time": response_time,
                "error": None
            }
        else:
            return {
                "success": False,
                "response": "",
                "response_time": response_time,
                "error": f"HTTP {response.status_code}"
            }
    except Exception as e:
        return {
            "success": False,
            "response": "",
            "response_time": time.time() - start_time,
            "error": str(e)
        }

def evaluate_response_quality(response_text, expected_elements):
    """Quick evaluation of response quality"""
    if not response_text:
        return 0.0
    
    response_lower = response_text.lower()
    found_elements = 0
    
    for element in expected_elements:
        if element.lower() in response_lower:
            found_elements += 1
    
    return found_elements / len(expected_elements) if expected_elements else 0.0

def main():
    print("🔍 Quick Ollama Model Test for 2d Chair")
    print("=" * 50)
    
    # Get available models
    models = get_ollama_models()
    
    if not models:
        print("❌ No models found or Ollama not accessible")
        return
    
    print(f"📋 Found {len(models)} models:")
    for model in models:
        print(f"   • {model}")
    
    # Test question with expected elements
    test_question = "What are the key elements required for a valid search warrant under the Fourth Amendment?"
    expected_elements = ["probable cause", "oath", "magistrate", "particularity", "fourth amendment"]
    
    print(f"\n🧪 Testing with question: {test_question[:60]}...")
    print(f"Expected elements: {', '.join(expected_elements)}")
    
    results = []
    
    for model_name in models:
        print(f"\n🤖 Testing {model_name}...")
        
        result = test_model(model_name, test_question)
        
        if result["success"]:
            quality_score = evaluate_response_quality(result["response"], expected_elements)
            response_preview = result["response"][:150] + "..." if len(result["response"]) > 150 else result["response"]
            
            results.append({
                "model": model_name,
                "quality_score": quality_score,
                "response_time": result["response_time"],
                "response_length": len(result["response"]),
                "response_preview": response_preview
            })
            
            print(f"   ✅ Success | Score: {quality_score:.2f} | Time: {result['response_time']:.1f}s")
            print(f"   📝 Preview: {response_preview}")
        else:
            print(f"   ❌ Failed: {result['error']}")
            results.append({
                "model": model_name,
                "quality_score": 0.0,
                "response_time": result["response_time"],
                "response_length": 0,
                "error": result["error"]
            })
    
    # Sort results by quality score
    results.sort(key=lambda x: x["quality_score"], reverse=True)
    
    print(f"\n🏆 RANKING RESULTS")
    print("=" * 50)
    
    for rank, result in enumerate(results, 1):
        if "error" not in result:
            print(f"{rank}. {result['model']:<25} Score: {result['quality_score']:.2f} | Time: {result['response_time']:.1f}s | Length: {result['response_length']} chars")
        else:
            print(f"{rank}. {result['model']:<25} FAILED: {result['error']}")
    
    if results and results[0]["quality_score"] > 0:
        best_model = results[0]
        print(f"\n💡 RECOMMENDATION:")
        print(f"   🥇 Best performing model: {best_model['model']}")
        print(f"   📊 Quality score: {best_model['quality_score']:.2f} ({best_model['quality_score']/len(expected_elements)*100:.0f}% of expected elements)")
        print(f"   ⏱️  Response time: {best_model['response_time']:.1f} seconds")
        
        if best_model['response_time'] > 10:
            print(f"   ⚠️  Note: Response time is relatively slow")
        
        # Additional insights
        fast_models = [r for r in results if r.get("response_time", 999) < 5 and r["quality_score"] > 0]
        if fast_models and fast_models[0]["model"] != best_model["model"]:
            fastest = fast_models[0]
            print(f"   🚀 Fastest good model: {fastest['model']} (Score: {fastest['quality_score']:.2f}, Time: {fastest['response_time']:.1f}s)")
    
    # Save results
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    results_file = f"quick_model_test_{timestamp}.json"
    
    with open(results_file, 'w') as f:
        json.dump({
            "timestamp": datetime.now().isoformat(),
            "test_question": test_question,
            "expected_elements": expected_elements,
            "results": results
        }, f, indent=2)
    
    print(f"\n📁 Results saved to: {results_file}")

if __name__ == "__main__":
    main()