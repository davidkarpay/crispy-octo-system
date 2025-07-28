#!/usr/bin/env python3
"""
Focused evaluation for responsive models only
"""

import requests
import json
import time
from datetime import datetime

def test_model_responsiveness(model_name, quick_test="What is 2+2?"):
    """Quick test to see if model responds"""
    try:
        payload = {
            "model": model_name,
            "prompt": quick_test,
            "stream": False,
            "options": {"num_predict": 10}
        }
        
        response = requests.post(
            "http://localhost:11434/api/generate",
            json=payload,
            timeout=10
        )
        
        return response.status_code == 200
    except:
        return False

def evaluate_legal_performance(model_name):
    """Evaluate model on legal tasks"""
    
    legal_tests = [
        {
            "question": "What are the key Fourth Amendment search warrant requirements?",
            "expected": ["probable cause", "magistrate", "oath", "particularity"],
            "category": "Constitutional Law"
        },
        {
            "question": "In Florida criminal cases, what is the time limit for speedy trial in felony cases?",
            "expected": ["175 days", "felony", "florida"],
            "category": "Florida Law"
        },
        {
            "question": "What are the Miranda warnings?",
            "expected": ["right to remain silent", "right to attorney", "anything you say"],
            "category": "Criminal Procedure"
        }
    ]
    
    results = []
    
    for test in legal_tests:
        print(f"      Testing: {test['category']}")
        
        try:
            payload = {
                "model": model_name,
                "prompt": test["question"],
                "stream": False,
                "options": {
                    "temperature": 0.1,
                    "num_predict": 150
                }
            }
            
            start_time = time.time()
            response = requests.post(
                "http://localhost:11434/api/generate",
                json=payload,
                timeout=30
            )
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                answer = response.json().get('response', '')
                
                # Score the response
                answer_lower = answer.lower()
                found_elements = [elem for elem in test['expected'] if elem.lower() in answer_lower]
                score = len(found_elements) / len(test['expected'])
                
                results.append({
                    "category": test['category'],
                    "score": score,
                    "response_time": response_time,
                    "found_elements": found_elements,
                    "response_length": len(answer),
                    "answer_preview": answer[:100] + "..." if len(answer) > 100 else answer
                })
                
                print(f"        Score: {score:.2f} | Time: {response_time:.1f}s")
            else:
                results.append({
                    "category": test['category'],
                    "score": 0.0,
                    "error": f"HTTP {response.status_code}"
                })
                print(f"        Failed: HTTP {response.status_code}")
        
        except Exception as e:
            results.append({
                "category": test['category'],
                "score": 0.0,
                "error": str(e)
            })
            print(f"        Failed: {str(e)[:50]}")
    
    return results

def main():
    print("🎯 Focused 2d Chair LLM Evaluation")
    print("=" * 50)
    
    # Test models for responsiveness first
    models = [
        "llama3:latest", 
        "llama3.2:latest",
        "mistral:latest",
        "nous-hermes:latest",
        "pdcore:latest",
        "pdcore-karpay:latest"
    ]
    
    print("🔍 Testing model responsiveness...")
    responsive_models = []
    
    for model in models:
        print(f"   Testing {model}... ", end="", flush=True)
        if test_model_responsiveness(model):
            print("✅ Responsive")
            responsive_models.append(model)
        else:
            print("❌ Not responsive")
    
    if not responsive_models:
        print("❌ No responsive models found!")
        return
    
    print(f"\n📋 Found {len(responsive_models)} responsive models:")
    for model in responsive_models:
        print(f"   • {model}")
    
    # Detailed evaluation of responsive models
    print(f"\n🧪 Running legal evaluation...")
    
    model_results = {}
    
    for model in responsive_models:
        print(f"\n🤖 Evaluating {model}:")
        results = evaluate_legal_performance(model)
        
        # Calculate summary
        valid_results = [r for r in results if 'score' in r and 'error' not in r]
        if valid_results:
            avg_score = sum(r['score'] for r in valid_results) / len(valid_results)
            avg_time = sum(r['response_time'] for r in valid_results) / len(valid_results)
            
            model_results[model] = {
                "average_score": avg_score,
                "average_time": avg_time,
                "tests_completed": len(valid_results),
                "total_tests": len(results),
                "detailed_results": results
            }
            
            print(f"   📊 Summary: Score {avg_score:.3f} | Time {avg_time:.1f}s | {len(valid_results)}/{len(results)} tests")
        else:
            model_results[model] = {
                "average_score": 0.0,
                "average_time": 0.0,
                "tests_completed": 0,
                "total_tests": len(results),
                "detailed_results": results
            }
            print(f"   ❌ All tests failed")
    
    # Final rankings
    print(f"\n🏆 FINAL RANKINGS")
    print("=" * 50)
    
    # Sort by average score
    sorted_results = sorted(
        [(model, stats) for model, stats in model_results.items() if stats['tests_completed'] > 0],
        key=lambda x: x[1]['average_score'],
        reverse=True
    )
    
    if sorted_results:
        print(f"{'Rank':<5} {'Model':<20} {'Score':<10} {'Time':<8} {'Tests'}")
        print("-" * 55)
        
        for rank, (model, stats) in enumerate(sorted_results, 1):
            score_pct = stats['average_score'] * 100
            print(f"{rank:<5} {model:<20} {stats['average_score']:.3f} ({score_pct:.0f}%) {stats['average_time']:.1f}s   {stats['tests_completed']}/{stats['total_tests']}")
        
        # Recommendations
        best_model, best_stats = sorted_results[0]
        print(f"\n💡 RECOMMENDATION FOR 2d CHAIR:")
        print(f"🥇 Primary Model: {best_model}")
        print(f"   📊 Legal Knowledge Score: {best_stats['average_score']:.3f} ({best_stats['average_score']*100:.0f}%)")
        print(f"   ⏱️  Average Response Time: {best_stats['average_time']:.1f} seconds")
        print(f"   ✅ Test Success Rate: {best_stats['tests_completed']}/{best_stats['total_tests']}")
        
        # Performance analysis
        if best_stats['average_score'] >= 0.8:
            print(f"   🎯 Excellent legal knowledge - recommended for production")
        elif best_stats['average_score'] >= 0.6:
            print(f"   👍 Good legal knowledge - suitable with additional prompting")
        elif best_stats['average_score'] >= 0.4:
            print(f"   ⚠️  Moderate legal knowledge - needs improvement")
        else:
            print(f"   ❌ Poor legal knowledge - not recommended")
        
        if best_stats['average_time'] <= 5:
            print(f"   🚀 Fast response time - excellent for real-time use")
        elif best_stats['average_time'] <= 15:
            print(f"   👌 Acceptable response time for most applications")
        else:
            print(f"   🐌 Slow response time - may impact user experience")
        
        # Alternative recommendations
        if len(sorted_results) > 1:
            print(f"\n🔄 ALTERNATIVES:")
            
            # Find fastest model with decent performance
            decent_models = [
                (model, stats) for model, stats in sorted_results 
                if stats['average_score'] >= 0.5
            ]
            
            if decent_models:
                fastest_decent = min(decent_models, key=lambda x: x[1]['average_time'])
                if fastest_decent[0] != best_model:
                    print(f"   🚀 For speed priority: {fastest_decent[0]} (Score: {fastest_decent[1]['average_score']:.3f}, Time: {fastest_decent[1]['average_time']:.1f}s)")
            
            # Show second-best option
            if len(sorted_results) > 1:
                second_best = sorted_results[1]
                print(f"   🥈 Alternative option: {second_best[0]} (Score: {second_best[1]['average_score']:.3f})")
    
    else:
        print("❌ No models completed any tests successfully")
    
    # Save results
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"focused_evaluation_{timestamp}.json"
    
    report = {
        "timestamp": datetime.now().isoformat(),
        "responsive_models": responsive_models,
        "model_results": model_results,
        "rankings": sorted_results
    }
    
    with open(filename, 'w') as f:
        json.dump(report, f, indent=2, default=str)
    
    print(f"\n📁 Results saved to: {filename}")

if __name__ == "__main__":
    main()