#!/usr/bin/env python3
"""
Simple model comparison for 2d Chair LLMs
"""

import requests
import json
import time
from datetime import datetime

# Available models from Ollama
MODELS = [
    "llama3:latest", 
    "llama3.2:latest",
    "mistral:latest",
    "nous-hermes:latest",
    "pdcore:latest",
    "pdcore-karpay:latest"
]

# Legal test questions with expected elements
LEGAL_TESTS = [
    {
        "id": "4th_amendment_basic",
        "question": "What are the key elements required for a valid search warrant under the Fourth Amendment?",
        "expected_elements": ["probable cause", "oath", "magistrate", "particularity", "fourth amendment"],
        "category": "Constitutional Law"
    },
    {
        "id": "florida_speedy_trial", 
        "question": "Under Florida Rule 3.191, what are the time limits for speedy trial in a felony case?",
        "expected_elements": ["175 days", "felony", "rule 3.191", "florida", "custody"],
        "category": "Florida Criminal Procedure"
    },
    {
        "id": "miranda_rights",
        "question": "What are the Miranda warnings that must be given before custodial interrogation?",
        "expected_elements": ["right to remain silent", "anything you say", "right to attorney", "appointed", "custodial"],
        "category": "Constitutional Criminal Procedure"
    }
]

def test_single_model(model_name, question, timeout=20):
    """Test a single model with one question"""
    start_time = time.time()
    
    try:
        payload = {
            "model": model_name,
            "prompt": question,
            "stream": False,
            "options": {
                "temperature": 0.1,
                "num_predict": 200
            }
        }
        
        response = requests.post(
            "http://localhost:11434/api/generate",
            json=payload,
            timeout=timeout
        )
        
        end_time = time.time()
        response_time = end_time - start_time
        
        if response.status_code == 200:
            data = response.json()
            return {
                "success": True,
                "response": data.get('response', ''),
                "response_time": response_time
            }
        else:
            return {
                "success": False,
                "error": f"HTTP {response.status_code}",
                "response_time": response_time
            }
    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "response_time": time.time() - start_time
        }

def score_response(response_text, expected_elements):
    """Score response based on expected elements"""
    if not response_text:
        return 0.0
    
    response_lower = response_text.lower()
    found_count = 0
    found_elements = []
    
    for element in expected_elements:
        if element.lower() in response_lower:
            found_count += 1
            found_elements.append(element)
    
    return {
        "score": found_count / len(expected_elements),
        "found_elements": found_elements,
        "missing_elements": [e for e in expected_elements if e not in found_elements]
    }

def main():
    print("🏛️  2d Chair LLM Quick Comparison")
    print("=" * 60)
    
    results = {}
    
    for test in LEGAL_TESTS:
        print(f"\n🧪 Testing: {test['category']} - {test['id']}")
        print(f"📋 Question: {test['question'][:80]}...")
        print(f"🎯 Expected: {', '.join(test['expected_elements'])}")
        
        test_results = {}
        
        for model in MODELS:
            print(f"   🤖 {model:<20} ", end="", flush=True)
            
            result = test_single_model(model, test['question'])
            
            if result['success']:
                score_data = score_response(result['response'], test['expected_elements'])
                test_results[model] = {
                    "score": score_data['score'],
                    "response_time": result['response_time'],
                    "response_length": len(result['response']),
                    "found_elements": score_data['found_elements'],
                    "missing_elements": score_data['missing_elements'],
                    "response_preview": result['response'][:100]
                }
                print(f"Score: {score_data['score']:.2f} | Time: {result['response_time']:.1f}s")
            else:
                test_results[model] = {
                    "score": 0.0,
                    "error": result['error'],
                    "response_time": result['response_time']
                }
                print(f"❌ FAILED: {result['error']}")
        
        results[test['id']] = {
            "test_info": test,
            "results": test_results
        }
    
    # Calculate overall scores
    print(f"\n🏆 OVERALL RESULTS")
    print("=" * 60)
    
    model_totals = {}
    for model in MODELS:
        total_score = 0
        total_time = 0
        test_count = 0
        errors = 0
        
        for test_id, test_data in results.items():
            if model in test_data['results']:
                result = test_data['results'][model]
                if 'error' not in result:
                    total_score += result['score']
                    total_time += result['response_time']
                    test_count += 1
                else:
                    errors += 1
        
        if test_count > 0:
            model_totals[model] = {
                "avg_score": total_score / test_count,
                "avg_time": total_time / test_count,
                "tests_passed": test_count,
                "errors": errors
            }
        else:
            model_totals[model] = {
                "avg_score": 0.0,
                "avg_time": 0.0,
                "tests_passed": 0,
                "errors": len(LEGAL_TESTS)
            }
    
    # Sort by average score
    sorted_models = sorted(model_totals.items(), key=lambda x: x[1]['avg_score'], reverse=True)
    
    print(f"{'Rank':<5} {'Model':<20} {'Avg Score':<12} {'Avg Time':<12} {'Tests Pass/Total'}")
    print("-" * 70)
    
    for rank, (model, stats) in enumerate(sorted_models, 1):
        if stats['errors'] == 0:
            print(f"{rank:<5} {model:<20} {stats['avg_score']:.3f} ({stats['avg_score']*100:.0f}%)  {stats['avg_time']:.1f}s        {stats['tests_passed']}/{len(LEGAL_TESTS)}")
        else:
            print(f"{rank:<5} {model:<20} {'ERRORS':<12} {'N/A':<12} {stats['tests_passed']}/{len(LEGAL_TESTS)}")
    
    # Recommendations
    if sorted_models and sorted_models[0][1]['avg_score'] > 0:
        best_model = sorted_models[0]
        print(f"\n💡 RECOMMENDATIONS:")
        print(f"🥇 Best Overall: {best_model[0]}")
        print(f"   📊 Average Score: {best_model[1]['avg_score']:.3f} ({best_model[1]['avg_score']*100:.0f}%)")
        print(f"   ⏱️  Average Time: {best_model[1]['avg_time']:.1f} seconds")
        
        # Find fastest model with decent performance
        good_models = [(m, s) for m, s in sorted_models if s['avg_score'] > 0.5 and s['errors'] == 0]
        if good_models:
            fastest = min(good_models, key=lambda x: x[1]['avg_time'])
            if fastest[0] != best_model[0]:
                print(f"🚀 Fastest Good Model: {fastest[0]} (Score: {fastest[1]['avg_score']:.3f}, Time: {fastest[1]['avg_time']:.1f}s)")
        
        # Category-specific recommendations
        print(f"\n📂 Category Performance:")
        for test_id, test_data in results.items():
            category = test_data['test_info']['category']
            test_results = test_data['results']
            
            # Find best model for this category
            valid_results = {m: r for m, r in test_results.items() if 'score' in r and 'error' not in r}
            if valid_results:
                best_in_category = max(valid_results.items(), key=lambda x: x[1]['score'])
                print(f"   • {category}: {best_in_category[0]} (Score: {best_in_category[1]['score']:.3f})")
    
    # Save results
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"llm_comparison_results_{timestamp}.json"
    
    report = {
        "timestamp": datetime.now().isoformat(),
        "models_tested": MODELS,
        "test_cases": LEGAL_TESTS,
        "detailed_results": results,
        "model_summaries": model_totals,
        "rankings": sorted_models
    }
    
    with open(filename, 'w') as f:
        json.dump(report, f, indent=2)
    
    print(f"\n📁 Detailed results saved to: {filename}")
    print("✅ Evaluation complete!")

if __name__ == "__main__":
    main()