#!/usr/bin/env python3
"""
Ultra-quick evaluation for 2d Chair models
"""

import requests
import json
import time

def quick_test(model_name):
    """Quick test with minimal timeout"""
    try:
        payload = {
            "model": model_name,
            "prompt": "What are the Miranda rights?",
            "stream": False,
            "options": {"num_predict": 50}
        }
        
        start = time.time()
        response = requests.post(
            "http://localhost:11434/api/generate",
            json=payload,
            timeout=15
        )
        elapsed = time.time() - start
        
        if response.status_code == 200:
            answer = response.json().get('response', '')
            # Simple scoring
            score = 0
            if 'right to remain silent' in answer.lower(): score += 1
            if 'attorney' in answer.lower(): score += 1
            if 'anything you say' in answer.lower(): score += 1
            
            return {
                "success": True,
                "score": score / 3,
                "time": elapsed,
                "answer": answer[:100]
            }
        else:
            return {"success": False, "error": f"HTTP {response.status_code}"}
    except Exception as e:
        return {"success": False, "error": str(e)[:50]}

def main():
    print("⚡ Ultra-Quick 2d Chair Model Test")
    print("=" * 40)
    
    models = ["llama3:latest", "llama3.2:latest", "mistral:latest"]
    results = []
    
    for model in models:
        print(f"Testing {model}... ", end="", flush=True)
        result = quick_test(model)
        
        if result["success"]:
            print(f"Score: {result['score']:.2f} | {result['time']:.1f}s")
            results.append((model, result['score'], result['time']))
        else:
            print(f"FAILED: {result['error']}")
    
    if results:
        # Sort by score
        results.sort(key=lambda x: x[1], reverse=True)
        
        print(f"\n🏆 RANKINGS:")
        for i, (model, score, time_taken) in enumerate(results, 1):
            print(f"{i}. {model}: {score:.2f} ({time_taken:.1f}s)")
        
        best = results[0]
        print(f"\n💡 RECOMMENDATION: {best[0]}")
        print(f"Score: {best[1]:.2f}/1.00 | Time: {best[2]:.1f}s")
    else:
        print("❌ No models working")

if __name__ == "__main__":
    main()