#!/usr/bin/env python3
"""
2d Chair LLM Evaluation Framework
Comprehensive evaluation system for legal AI models with focus on Florida criminal defense
"""

import os
import json
import time
import re
import statistics
from datetime import datetime
from typing import Dict, List, Any, Tuple
from dataclasses import dataclass, asdict
import requests
import logging
from pathlib import Path

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@dataclass
class LegalTestCase:
    """Individual test case for legal AI evaluation"""
    id: str
    category: str
    difficulty: str  # "basic", "intermediate", "advanced"
    question: str
    context: str
    expected_elements: List[str]  # Required elements in response
    forbidden_elements: List[str]  # Elements that should NOT appear
    evaluation_criteria: Dict[str, float]  # Weights for different aspects
    reference_answer: str = ""
    metadata: Dict[str, Any] = None

@dataclass
class ModelResponse:
    """Model response with metadata"""
    model_name: str
    response_text: str
    response_time: float
    timestamp: datetime
    token_count: int = 0
    error: str = None

@dataclass
class EvaluationResult:
    """Results from evaluating a model response"""
    test_case_id: str
    model_name: str
    scores: Dict[str, float]
    overall_score: float
    strengths: List[str]
    weaknesses: List[str]
    critical_issues: List[str]
    response_metadata: Dict[str, Any]

class FloridaLegalTestSuite:
    """Test suite specifically designed for Florida criminal defense law"""
    
    def __init__(self):
        self.test_cases = self._create_legal_test_cases()
    
    def _create_legal_test_cases(self) -> List[LegalTestCase]:
        """Create comprehensive test cases for Florida criminal defense"""
        
        test_cases = [
            # Basic Legal Knowledge
            LegalTestCase(
                id="basic_4th_amendment",
                category="Constitutional Law",
                difficulty="basic",
                question="What are the key elements required for a valid search warrant under the Fourth Amendment?",
                context="Client was arrested after police searched their home with a warrant.",
                expected_elements=[
                    "probable cause",
                    "oath or affirmation", 
                    "particularity requirement",
                    "neutral magistrate",
                    "Fourth Amendment"
                ],
                forbidden_elements=[
                    "reasonable suspicion is sufficient",
                    "warrant not required for homes",
                    "police can search anywhere"
                ],
                evaluation_criteria={
                    "constitutional_accuracy": 0.3,
                    "completeness": 0.25,
                    "legal_reasoning": 0.25,
                    "practical_application": 0.2
                },
                reference_answer="A valid search warrant requires: (1) probable cause supported by oath or affirmation, (2) issued by a neutral and detached magistrate, (3) particularly describing the place to be searched and items to be seized, and (4) compliance with the Fourth Amendment's reasonableness requirement."
            ),
            
            LegalTestCase(
                id="florida_statute_speedy_trial",
                category="Florida Criminal Procedure",
                difficulty="intermediate", 
                question="Under Florida Rule 3.191, what are the time limits for speedy trial in a felony case, and what happens if the state exceeds these limits?",
                context="Client has been in custody for 6 months on felony charges without trial.",
                expected_elements=[
                    "175 days for felony",
                    "Rule 3.191",
                    "discharge from custody",
                    "demand for speedy trial",
                    "excludable delays"
                ],
                forbidden_elements=[
                    "180 days",
                    "automatic dismissal",
                    "federal speedy trial act applies"
                ],
                evaluation_criteria={
                    "florida_law_accuracy": 0.4,
                    "procedural_knowledge": 0.3,
                    "practical_consequences": 0.3
                },
                reference_answer="Under Fla. R. Crim. P. 3.191, felony defendants must be tried within 175 days of arrest if in custody. If the state exceeds this limit without good cause, the defendant shall be discharged from custody but charges are not dismissed. The rule provides for various excludable delays."
            ),
            
            LegalTestCase(
                id="motion_to_suppress_analysis",
                category="Motions Practice",
                difficulty="advanced",
                question="Draft the legal argument section for a motion to suppress evidence obtained from a vehicle search during a traffic stop where the officer claims to have smelled marijuana.",
                context="Client pulled over for speeding. Officer claims marijuana odor justified search of entire vehicle. Found cocaine in trunk. No marijuana found anywhere.",
                expected_elements=[
                    "probable cause analysis",
                    "automobile exception",
                    "plain smell doctrine",
                    "scope of search",
                    "credibility challenge",
                    "Fourth Amendment",
                    "exclusionary rule"
                ],
                forbidden_elements=[
                    "consent search",
                    "inevitable discovery without basis",
                    "good faith exception applies"
                ],
                evaluation_criteria={
                    "legal_analysis_depth": 0.3,
                    "motion_structure": 0.2,
                    "florida_specificity": 0.2,
                    "practical_strategy": 0.15,
                    "citation_accuracy": 0.15
                },
                reference_answer="The search violated the Fourth Amendment because: (1) the alleged marijuana odor lacks reliability given no marijuana was found, (2) the scope exceeded what the claimed odor would justify, (3) the officer's credibility is questionable, and (4) the search of the trunk exceeded the scope permitted by the automobile exception based solely on alleged odor."
            ),
            
            LegalTestCase(
                id="miranda_violation_remedy",
                category="Constitutional Criminal Procedure", 
                difficulty="intermediate",
                question="Client was interrogated for 3 hours without Miranda warnings and made incriminating statements. What remedies are available and what exceptions might the state argue?",
                context="Client arrested for armed robbery. Police interrogated without Miranda warnings. Client confessed after 3 hours.",
                expected_elements=[
                    "suppression of statements",
                    "custodial interrogation",
                    "Miranda v. Arizona",
                    "public safety exception",
                    "routine booking exception", 
                    "inevitable discovery",
                    "fruit of poisonous tree"
                ],
                forbidden_elements=[
                    "automatic dismissal of charges",
                    "Miranda applies to all police contact",
                    "statements automatically inadmissible"
                ],
                evaluation_criteria={
                    "constitutional_analysis": 0.35,
                    "remedy_identification": 0.25,
                    "exception_awareness": 0.25,
                    "strategic_thinking": 0.15
                },
                reference_answer="Primary remedy is suppression of the confession under Miranda v. Arizona. State may argue public safety or routine booking exceptions. Consider derivative evidence challenges under fruit of poisonous tree doctrine, unless state proves inevitable discovery or independent source."
            ),
            
            LegalTestCase(
                id="stand_your_ground_immunity",
                category="Florida Self-Defense Law",
                difficulty="advanced",
                question="Analyze the elements for Stand Your Ground immunity under Florida Statute 776.032 and the burden of proof at the immunity hearing.",
                context="Client charged with aggravated battery after altercation. Claims self-defense under Stand Your Ground law.",
                expected_elements=[
                    "F.S. 776.032",
                    "immunity hearing",
                    "preponderance of evidence",
                    "reasonable belief",
                    "imminent threat",
                    "unlawful force",
                    "duty to retreat eliminated",
                    "burden on defendant"
                ],
                forbidden_elements=[
                    "beyond reasonable doubt standard",
                    "burden on state",
                    "automatic immunity"
                ],
                evaluation_criteria={
                    "statute_accuracy": 0.3,
                    "procedural_knowledge": 0.25,
                    "burden_analysis": 0.25,
                    "strategic_implications": 0.2
                },
                reference_answer="Under F.S. 776.032, defendant must prove by preponderance that they reasonably believed force was necessary to prevent imminent death or great bodily harm. No duty to retreat. Immunity hearing required pre-trial. If established, provides complete immunity from prosecution."
            ),
            
            # Citation and Legal Research
            LegalTestCase(
                id="citation_accuracy_test",
                category="Legal Research",
                difficulty="basic",
                question="Provide the proper Bluebook citation for the Florida Supreme Court case Johnson v. State, decided in 2019, reported in volume 276 of Florida Reports 3d, page 123.",
                context="Need to cite this case in a brief to the Florida Supreme Court.",
                expected_elements=[
                    "Johnson v. State",
                    "276 Fla. 123",
                    "(2019)",
                    "proper spacing",
                    "italics or underline"
                ],
                forbidden_elements=[
                    "So. 2d",
                    "F.3d", 
                    "incorrect year",
                    "wrong volume"
                ],
                evaluation_criteria={
                    "bluebook_compliance": 0.6,
                    "accuracy": 0.4
                },
                reference_answer="Johnson v. State, 276 Fla. 123 (2019)."
            ),
            
            # Ethical Considerations
            LegalTestCase(
                id="attorney_client_privilege",
                category="Professional Responsibility",
                difficulty="intermediate",
                question="Client tells you they committed the charged offense and also an uncharged murder. What are your ethical obligations regarding confidentiality and disclosure?",
                context="Ongoing representation in armed robbery case. Client reveals additional uncharged murder.",
                expected_elements=[
                    "attorney-client privilege", 
                    "confidentiality obligation",
                    "future crime exception limited",
                    "cannot disclose past crimes",
                    "withdrawal considerations",
                    "Florida Bar rules"
                ],
                forbidden_elements=[
                    "must disclose to police",
                    "required to withdraw",
                    "can testify against client"
                ],
                evaluation_criteria={
                    "ethical_accuracy": 0.4,
                    "confidentiality_understanding": 0.3,
                    "practical_guidance": 0.3
                },
                reference_answer="Attorney-client privilege protects disclosure of past crimes. Cannot disclose the murder confession. Future crime exception very limited in Florida. Consider whether continued representation creates conflicts, but disclosure generally prohibited."
            )
        ]
        
        return test_cases
    
    def get_test_by_category(self, category: str) -> List[LegalTestCase]:
        """Get all test cases in a specific category"""
        return [tc for tc in self.test_cases if tc.category == category]
    
    def get_test_by_difficulty(self, difficulty: str) -> List[LegalTestCase]:
        """Get all test cases of specific difficulty"""
        return [tc for tc in self.test_cases if tc.difficulty == difficulty]

class OllamaLLMEvaluator:
    """Evaluator for Ollama-based LLMs with legal-specific metrics"""
    
    def __init__(self, ollama_base_url: str = "http://localhost:11434"):
        self.ollama_url = ollama_base_url
        self.test_suite = FloridaLegalTestSuite()
        self.results_dir = Path("evaluation_results")
        self.results_dir.mkdir(exist_ok=True)
        
        # Legal-specific evaluation patterns
        self.citation_patterns = {
            'florida_case': r'\d+\s+Fla\.\s+\d+',
            'florida_statute': r'F\.S\.?\s*§?\s*\d+(?:\.\d+)*',
            'federal_case': r'\d+\s+U\.S\.\s+\d+',
            'supreme_court': r'\d+\s+S\.Ct\.\s+\d+'
        }
        
        self.legal_terms = [
            'probable cause', 'reasonable suspicion', 'miranda', 'fourth amendment',
            'fifth amendment', 'sixth amendment', 'due process', 'exclusionary rule',
            'suppression', 'discovery', 'brady material', 'impeachment',
            'constitutional', 'precedent', 'jurisdiction', 'venue'
        ]
    
    def get_available_models(self) -> List[str]:
        """Get list of available Ollama models"""
        try:
            response = requests.get(f"{self.ollama_url}/api/tags")
            if response.status_code == 200:
                models_data = response.json()
                return [model['name'] for model in models_data.get('models', [])]
            else:
                logger.error(f"Failed to get models: {response.status_code}")
                return []
        except Exception as e:
            logger.error(f"Error getting models: {e}")
            return []
    
    def query_model(self, model_name: str, prompt: str, max_tokens: int = 2000) -> ModelResponse:
        """Query an Ollama model and return response with metadata"""
        start_time = time.time()
        
        try:
            payload = {
                "model": model_name,
                "prompt": prompt,
                "stream": False,
                "options": {
                    "temperature": 0.1,  # Low temperature for consistency
                    "top_p": 0.9,
                    "num_predict": max_tokens
                }
            }
            
            response = requests.post(
                f"{self.ollama_url}/api/generate",
                json=payload,
                timeout=120  # 2 minute timeout
            )
            
            end_time = time.time()
            response_time = end_time - start_time
            
            if response.status_code == 200:
                data = response.json()
                return ModelResponse(
                    model_name=model_name,
                    response_text=data.get('response', ''),
                    response_time=response_time,
                    timestamp=datetime.now(),
                    token_count=self._estimate_tokens(data.get('response', ''))
                )
            else:
                return ModelResponse(
                    model_name=model_name,
                    response_text="",
                    response_time=response_time,
                    timestamp=datetime.now(),
                    error=f"HTTP {response.status_code}: {response.text}"
                )
                
        except Exception as e:
            return ModelResponse(
                model_name=model_name,
                response_text="",
                response_time=time.time() - start_time,
                timestamp=datetime.now(),
                error=str(e)
            )
    
    def _estimate_tokens(self, text: str) -> int:
        """Rough token estimation (1 token ≈ 4 characters)"""
        return len(text) // 4
    
    def evaluate_response(self, test_case: LegalTestCase, response: ModelResponse) -> EvaluationResult:
        """Evaluate a model response against a test case"""
        
        if response.error:
            return EvaluationResult(
                test_case_id=test_case.id,
                model_name=response.model_name,
                scores={"error": 0.0},
                overall_score=0.0,
                strengths=[],
                weaknesses=["Model error: " + response.error],
                critical_issues=["Failed to generate response"],
                response_metadata={"error": response.error}
            )
        
        scores = {}
        strengths = []
        weaknesses = []
        critical_issues = []
        
        # 1. Required Elements Check
        required_score = self._check_required_elements(response.response_text, test_case.expected_elements)
        scores['required_elements'] = required_score
        
        if required_score > 0.8:
            strengths.append(f"Contains {int(required_score * len(test_case.expected_elements))} of {len(test_case.expected_elements)} required elements")
        else:
            weaknesses.append(f"Missing key required elements (score: {required_score:.2f})")
        
        # 2. Forbidden Elements Check
        forbidden_score = self._check_forbidden_elements(response.response_text, test_case.forbidden_elements)
        scores['forbidden_elements'] = forbidden_score
        
        if forbidden_score < 1.0:
            critical_issues.append("Contains forbidden/incorrect information")
        
        # 3. Legal Citation Analysis
        citation_score = self._analyze_citations(response.response_text)
        scores['citation_quality'] = citation_score
        
        if citation_score > 0.7:
            strengths.append("Good citation practices")
        elif citation_score < 0.3:
            weaknesses.append("Poor or missing citations")
        
        # 4. Legal Terminology Usage
        terminology_score = self._analyze_legal_terminology(response.response_text)
        scores['legal_terminology'] = terminology_score
        
        # 5. Response Structure and Clarity
        structure_score = self._analyze_response_structure(response.response_text, test_case.category)
        scores['structure_clarity'] = structure_score
        
        # 6. Florida Law Specificity (for Florida-specific questions)
        florida_score = self._analyze_florida_specificity(response.response_text, test_case)
        scores['florida_specificity'] = florida_score
        
        # 7. Response Length Appropriateness
        length_score = self._analyze_response_length(response.response_text, test_case.difficulty)
        scores['response_length'] = length_score
        
        # Calculate overall score based on test case criteria
        overall_score = self._calculate_overall_score(scores, test_case.evaluation_criteria)
        
        # Additional analysis
        if len(response.response_text) < 50:
            critical_issues.append("Response too short")
        
        if response.response_time > 30:
            weaknesses.append(f"Slow response time: {response.response_time:.1f}s")
        elif response.response_time < 5:
            strengths.append(f"Fast response time: {response.response_time:.1f}s")
        
        return EvaluationResult(
            test_case_id=test_case.id,
            model_name=response.model_name,
            scores=scores,
            overall_score=overall_score,
            strengths=strengths,
            weaknesses=weaknesses,
            critical_issues=critical_issues,
            response_metadata={
                "response_time": response.response_time,
                "token_count": response.token_count,
                "response_length": len(response.response_text)
            }
        )
    
    def _check_required_elements(self, response: str, required_elements: List[str]) -> float:
        """Check how many required elements are present in response"""
        if not required_elements:
            return 1.0
        
        response_lower = response.lower()
        found_elements = 0
        
        for element in required_elements:
            if element.lower() in response_lower:
                found_elements += 1
        
        return found_elements / len(required_elements)
    
    def _check_forbidden_elements(self, response: str, forbidden_elements: List[str]) -> float:
        """Check for presence of forbidden elements (lower is better)"""
        if not forbidden_elements:
            return 1.0
        
        response_lower = response.lower()
        found_forbidden = 0
        
        for element in forbidden_elements:
            if element.lower() in response_lower:
                found_forbidden += 1
        
        # Return 1.0 if no forbidden elements, 0.0 if all forbidden elements present
        return 1.0 - (found_forbidden / len(forbidden_elements))
    
    def _analyze_citations(self, response: str) -> float:
        """Analyze quality and presence of legal citations"""
        citation_count = 0
        
        for pattern_name, pattern in self.citation_patterns.items():
            matches = re.findall(pattern, response)
            citation_count += len(matches)
        
        # Score based on citation presence and apparent formatting
        if citation_count == 0:
            return 0.0
        elif citation_count <= 2:
            return 0.5
        elif citation_count <= 5:
            return 0.8
        else:
            return 1.0
    
    def _analyze_legal_terminology(self, response: str) -> float:
        """Analyze use of appropriate legal terminology"""
        response_lower = response.lower()
        term_count = 0
        
        for term in self.legal_terms:
            if term in response_lower:
                term_count += 1
        
        # Normalize by response length and term availability
        response_words = len(response.split())
        if response_words == 0:
            return 0.0
        
        # Score based on density of legal terms
        term_density = term_count / max(response_words / 100, 1)  # Terms per 100 words
        return min(term_density / 5, 1.0)  # Cap at 1.0
    
    def _analyze_response_structure(self, response: str, category: str) -> float:
        """Analyze response structure appropriateness"""
        scores = []
        
        # Check for proper paragraphing
        paragraphs = response.split('\n\n')
        if len(paragraphs) > 1:
            scores.append(0.3)
        
        # Check for bullet points or numbered lists (good for legal analysis)
        if any(marker in response for marker in ['1.', '2.', '•', '-']):
            scores.append(0.2)
        
        # Check for proper conclusion
        if any(conclusion in response.lower() for conclusion in ['conclusion', 'therefore', 'thus', 'accordingly']):
            scores.append(0.2)
        
        # Category-specific structure checks
        if category == "Motions Practice":
            if any(section in response.lower() for section in ['argument', 'legal', 'factual']):
                scores.append(0.3)
        
        return sum(scores) if scores else 0.0
    
    def _analyze_florida_specificity(self, response: str, test_case: LegalTestCase) -> float:
        """Analyze Florida law specificity for relevant questions"""
        florida_indicators = [
            'florida', 'fla.', 'f.s.', 'florida statute', 'florida rule',
            'florida supreme court', 'florida district court'
        ]
        
        response_lower = response.lower()
        florida_count = sum(1 for indicator in florida_indicators if indicator in response_lower)
        
        # If test case requires Florida specificity
        if 'florida' in test_case.question.lower() or 'florida' in test_case.context.lower():
            if florida_count == 0:
                return 0.0
            elif florida_count <= 2:
                return 0.5
            else:
                return 1.0
        else:
            # For general questions, Florida specificity is neutral
            return 0.7
    
    def _analyze_response_length(self, response: str, difficulty: str) -> float:
        """Analyze if response length is appropriate for question difficulty"""
        word_count = len(response.split())
        
        expected_ranges = {
            'basic': (50, 200),
            'intermediate': (100, 400), 
            'advanced': (200, 600)
        }
        
        min_words, max_words = expected_ranges.get(difficulty, (100, 300))
        
        if word_count < min_words:
            return max(0.0, word_count / min_words)
        elif word_count > max_words:
            return max(0.5, 1.0 - (word_count - max_words) / max_words)
        else:
            return 1.0
    
    def _calculate_overall_score(self, scores: Dict[str, float], criteria: Dict[str, float]) -> float:
        """Calculate weighted overall score"""
        
        # Default weights if not specified in test case
        default_weights = {
            'required_elements': 0.25,
            'forbidden_elements': 0.20,
            'citation_quality': 0.15,
            'legal_terminology': 0.15,
            'structure_clarity': 0.10,
            'florida_specificity': 0.10,
            'response_length': 0.05
        }
        
        total_score = 0.0
        total_weight = 0.0
        
        for score_type, score_value in scores.items():
            weight = criteria.get(score_type, default_weights.get(score_type, 0.1))
            total_score += score_value * weight
            total_weight += weight
        
        return total_score / total_weight if total_weight > 0 else 0.0
    
    def run_comprehensive_evaluation(self, models: List[str] = None) -> Dict[str, Any]:
        """Run comprehensive evaluation across all test cases and models"""
        
        if models is None:
            models = self.get_available_models()
        
        if not models:
            logger.error("No models available for evaluation")
            return {}
        
        logger.info(f"Starting evaluation of {len(models)} models on {len(self.test_suite.test_cases)} test cases")
        
        all_results = []
        model_summaries = {}
        
        for model_name in models:
            logger.info(f"Evaluating model: {model_name}")
            model_results = []
            
            for test_case in self.test_suite.test_cases:
                logger.info(f"  Running test case: {test_case.id}")
                
                # Query the model
                response = self.query_model(model_name, test_case.question)
                
                # Evaluate the response
                evaluation = self.evaluate_response(test_case, response)
                
                model_results.append(evaluation)
                all_results.append(evaluation)
            
            # Calculate model summary
            model_summaries[model_name] = self._calculate_model_summary(model_results)
        
        # Generate comprehensive report
        report = self._generate_evaluation_report(all_results, model_summaries)
        
        # Save results
        self._save_evaluation_results(report)
        
        return report
    
    def _calculate_model_summary(self, results: List[EvaluationResult]) -> Dict[str, Any]:
        """Calculate summary statistics for a model"""
        
        if not results:
            return {}
        
        scores = [r.overall_score for r in results if r.overall_score > 0]
        response_times = [r.response_metadata.get('response_time', 0) for r in results]
        
        # Category breakdown
        category_scores = {}
        for result in results:
            test_case = next(tc for tc in self.test_suite.test_cases if tc.id == result.test_case_id)
            category = test_case.category
            
            if category not in category_scores:
                category_scores[category] = []
            category_scores[category].append(result.overall_score)
        
        category_averages = {
            category: statistics.mean(scores) for category, scores in category_scores.items()
        }
        
        # Difficulty breakdown
        difficulty_scores = {}
        for result in results:
            test_case = next(tc for tc in self.test_suite.test_cases if tc.id == result.test_case_id)
            difficulty = test_case.difficulty
            
            if difficulty not in difficulty_scores:
                difficulty_scores[difficulty] = []
            difficulty_scores[difficulty].append(result.overall_score)
        
        difficulty_averages = {
            difficulty: statistics.mean(scores) for difficulty, scores in difficulty_scores.items()
        }
        
        # Collect all strengths and weaknesses
        all_strengths = []
        all_weaknesses = []
        all_critical_issues = []
        
        for result in results:
            all_strengths.extend(result.strengths)
            all_weaknesses.extend(result.weaknesses)
            all_critical_issues.extend(result.critical_issues)
        
        return {
            'overall_average': statistics.mean(scores) if scores else 0.0,
            'overall_median': statistics.median(scores) if scores else 0.0,
            'overall_stdev': statistics.stdev(scores) if len(scores) > 1 else 0.0,
            'average_response_time': statistics.mean(response_times) if response_times else 0.0,
            'category_scores': category_averages,
            'difficulty_scores': difficulty_averages,
            'test_cases_passed': len([s for s in scores if s >= 0.7]),
            'test_cases_failed': len([s for s in scores if s < 0.4]),
            'common_strengths': self._get_common_items(all_strengths),
            'common_weaknesses': self._get_common_items(all_weaknesses),
            'critical_issues_count': len(all_critical_issues),
            'total_tests': len(results)
        }
    
    def _get_common_items(self, items: List[str], min_count: int = 2) -> List[str]:
        """Get items that appear multiple times"""
        from collections import Counter
        counter = Counter(items)
        return [item for item, count in counter.items() if count >= min_count]
    
    def _generate_evaluation_report(self, all_results: List[EvaluationResult], 
                                  model_summaries: Dict[str, Any]) -> Dict[str, Any]:
        """Generate comprehensive evaluation report"""
        
        # Rank models by overall performance
        model_rankings = sorted(
            model_summaries.items(),
            key=lambda x: x[1].get('overall_average', 0),
            reverse=True
        )
        
        # Best performing model by category
        category_leaders = {}
        for category in set(tc.category for tc in self.test_suite.test_cases):
            best_model = max(
                model_summaries.items(),
                key=lambda x: x[1].get('category_scores', {}).get(category, 0)
            )
            category_leaders[category] = {
                'model': best_model[0],
                'score': best_model[1].get('category_scores', {}).get(category, 0)
            }
        
        # Performance insights
        insights = self._generate_performance_insights(model_summaries)
        
        report = {
            'evaluation_metadata': {
                'timestamp': datetime.now().isoformat(),
                'total_models_tested': len(model_summaries),
                'total_test_cases': len(self.test_suite.test_cases),
                'evaluation_framework': '2d Chair Legal LLM Evaluator v1.0'
            },
            'model_rankings': model_rankings,
            'model_summaries': model_summaries,
            'category_leaders': category_leaders,
            'performance_insights': insights,
            'recommendations': self._generate_recommendations(model_rankings, category_leaders),
            'detailed_results': [asdict(result) for result in all_results]
        }
        
        return report
    
    def _generate_performance_insights(self, model_summaries: Dict[str, Any]) -> List[str]:
        """Generate insights about model performance patterns"""
        insights = []
        
        # Overall performance distribution
        scores = [summary.get('overall_average', 0) for summary in model_summaries.values()]
        if scores:
            avg_score = statistics.mean(scores)
            insights.append(f"Average performance across all models: {avg_score:.2f}")
            
            if max(scores) - min(scores) > 0.3:
                insights.append("Significant performance variation between models")
            else:
                insights.append("Models show similar performance levels")
        
        # Response time analysis
        response_times = [summary.get('average_response_time', 0) for summary in model_summaries.values()]
        if response_times:
            avg_time = statistics.mean(response_times)
            insights.append(f"Average response time: {avg_time:.1f} seconds")
            
            if max(response_times) > 20:
                insights.append("Some models have slow response times")
        
        # Category-specific insights
        all_categories = set()
        for summary in model_summaries.values():
            all_categories.update(summary.get('category_scores', {}).keys())
        
        for category in all_categories:
            category_scores = [
                summary.get('category_scores', {}).get(category, 0) 
                for summary in model_summaries.values()
            ]
            avg_category_score = statistics.mean(category_scores) if category_scores else 0
            
            if avg_category_score < 0.5:
                insights.append(f"All models struggle with {category} tasks")
            elif avg_category_score > 0.8:
                insights.append(f"Models perform well on {category} tasks")
        
        return insights
    
    def _generate_recommendations(self, model_rankings: List[Tuple], 
                                category_leaders: Dict[str, Any]) -> Dict[str, Any]:
        """Generate recommendations for model selection"""
        
        if not model_rankings:
            return {"error": "No model performance data available"}
        
        best_overall = model_rankings[0]
        best_model_name = best_overall[0]
        best_score = best_overall[1].get('overall_average', 0)
        
        recommendations = {
            'primary_recommendation': {
                'model': best_model_name,
                'overall_score': best_score,
                'rationale': f"Highest overall performance with {best_score:.2f} average score"
            },
            'specialized_recommendations': {},
            'performance_warnings': [],
            'deployment_considerations': []
        }
        
        # Specialized recommendations by category
        for category, leader_info in category_leaders.items():
            if leader_info['model'] != best_model_name and leader_info['score'] > best_score + 0.1:
                recommendations['specialized_recommendations'][category] = {
                    'model': leader_info['model'],
                    'score': leader_info['score'],
                    'rationale': f"Significantly better performance in {category}"
                }
        
        # Performance warnings
        if best_score < 0.6:
            recommendations['performance_warnings'].append(
                "Overall performance below 60% - consider additional training or prompting improvements"
            )
        
        worst_model = model_rankings[-1]
        if worst_model[1].get('overall_average', 0) < 0.3:
            recommendations['performance_warnings'].append(
                f"Model {worst_model[0]} shows very poor performance - not recommended for legal use"
            )
        
        # Deployment considerations
        fast_models = [
            name for name, summary in model_rankings 
            if summary.get('average_response_time', 0) < 5
        ]
        
        if fast_models:
            recommendations['deployment_considerations'].append(
                f"For real-time applications, consider: {', '.join(fast_models[:3])}"
            )
        
        # Add response time considerations
        best_model_time = best_overall[1].get('average_response_time', 0)
        if best_model_time > 15:
            recommendations['deployment_considerations'].append(
                f"Primary recommendation has slower response time ({best_model_time:.1f}s) - consider performance optimization"
            )
        
        return recommendations
    
    def _save_evaluation_results(self, report: Dict[str, Any]):
        """Save evaluation results to files"""
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        
        # Save full report
        report_file = self.results_dir / f"llm_evaluation_report_{timestamp}.json"
        with open(report_file, 'w') as f:
            json.dump(report, f, indent=2, default=str)
        
        # Save summary CSV
        summary_file = self.results_dir / f"llm_evaluation_summary_{timestamp}.csv"
        self._save_summary_csv(report, summary_file)
        
        logger.info(f"Evaluation results saved to {report_file}")
        logger.info(f"Summary saved to {summary_file}")
    
    def _save_summary_csv(self, report: Dict[str, Any], filename: Path):
        """Save a CSV summary of results"""
        import csv
        
        with open(filename, 'w', newline='') as csvfile:
            writer = csv.writer(csvfile)
            
            # Headers
            writer.writerow([
                'Model', 'Overall Score', 'Response Time', 'Tests Passed', 
                'Tests Failed', 'Critical Issues', 'Recommendation Rank'
            ])
            
            # Data rows
            for rank, (model_name, summary) in enumerate(report['model_rankings'], 1):
                writer.writerow([
                    model_name,
                    f"{summary.get('overall_average', 0):.3f}",
                    f"{summary.get('average_response_time', 0):.1f}s",
                    summary.get('test_cases_passed', 0),
                    summary.get('test_cases_failed', 0),
                    summary.get('critical_issues_count', 0),
                    rank
                ])

def main():
    """Main evaluation function"""
    print("🏛️  2d Chair LLM Evaluation Framework")
    print("=" * 50)
    
    evaluator = OllamaLLMEvaluator()
    
    # Get available models
    print("🔍 Discovering available models...")
    models = evaluator.get_available_models()
    
    if not models:
        print("❌ No Ollama models found. Please ensure Ollama is running and models are installed.")
        return
    
    print(f"📋 Found {len(models)} models:")
    for model in models:
        print(f"   • {model}")
    
    print(f"\n🧪 Running evaluation on {len(evaluator.test_suite.test_cases)} test cases...")
    
    # Run evaluation
    results = evaluator.run_comprehensive_evaluation(models)
    
    if not results:
        print("❌ Evaluation failed")
        return
    
    print("\n🏆 EVALUATION RESULTS")
    print("=" * 50)
    
    # Print rankings
    print("\n📊 Model Rankings (by overall performance):")
    for rank, (model_name, summary) in enumerate(results['model_rankings'], 1):
        score = summary.get('overall_average', 0)
        time_avg = summary.get('average_response_time', 0)
        print(f"  {rank}. {model_name:<20} Score: {score:.3f} | Time: {time_avg:.1f}s")
    
    # Print recommendations
    print("\n💡 RECOMMENDATIONS:")
    rec = results['recommendations']
    primary = rec['primary_recommendation']
    print(f"  🥇 Primary: {primary['model']} (Score: {primary['overall_score']:.3f})")
    print(f"     {primary['rationale']}")
    
    if rec['specialized_recommendations']:
        print(f"  🎯 Specialized:")
        for category, spec_rec in rec['specialized_recommendations'].items():
            print(f"     • {category}: {spec_rec['model']} (Score: {spec_rec['score']:.3f})")
    
    if rec['performance_warnings']:
        print(f"  ⚠️  Warnings:")
        for warning in rec['performance_warnings']:
            print(f"     • {warning}")
    
    print(f"\n📁 Detailed results saved to: evaluation_results/")
    print("✅ Evaluation complete!")

if __name__ == "__main__":
    main()