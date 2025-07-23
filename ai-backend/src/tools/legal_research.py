import requests
import os
from typing import List, Dict, Any
from bs4 import BeautifulSoup

class LegalResearchTool:
    """Tool for searching legal databases and statutes"""
    
    def __init__(self):
        self.florida_statutes_base = "http://www.leg.state.fl.us/statutes/"
        self.case_law_sources = {
            'florida_supreme_court': 'https://www.floridasupremecourt.org',
            'florida_appeals': 'https://www.1dca.org'  # Example - would need actual APIs
        }
        
    def search(self, query: str, jurisdiction: str = "FL", search_type: str = "statutes") -> List[Dict]:
        """Search legal databases for relevant information"""
        if search_type == "statutes":
            return self._search_statutes(query, jurisdiction)
        elif search_type == "case_law":
            return self._search_case_law(query, jurisdiction)
        elif search_type == "rules":
            return self._search_court_rules(query, jurisdiction)
        else:
            return self._general_search(query, jurisdiction)
    
    def _search_statutes(self, query: str, jurisdiction: str) -> List[Dict]:
        """Search Florida Statutes"""
        try:
            if jurisdiction.upper() != "FL":
                return [{"error": f"Jurisdiction {jurisdiction} not yet supported"}]
            
            # This is a simplified example - would need actual API integration
            results = []
            
            # Common criminal law statutes for public defenders
            statute_suggestions = self._get_relevant_statutes(query)
            
            for statute in statute_suggestions:
                results.append({
                    'title': statute['title'],
                    'statute_number': statute['number'],
                    'text': statute['text'][:500] + "...",
                    'url': f"{self.florida_statutes_base}{statute['number']}",
                    'relevance_score': statute['score'],
                    'type': 'statute'
                })
            
            return results[:10]  # Return top 10 results
            
        except Exception as e:
            return [{"error": f"Statute search failed: {str(e)}"}]
    
    def _search_case_law(self, query: str, jurisdiction: str) -> List[Dict]:
        """Search case law databases"""
        try:
            # This would integrate with Westlaw, Lexis, or free case law APIs
            # For now, return mock data with common criminal law cases
            
            mock_cases = [
                {
                    'case_name': 'State v. Smith',
                    'citation': '123 So.3d 456 (Fla. 2020)',
                    'court': 'Florida Supreme Court',
                    'summary': 'Key ruling on search and seizure in vehicle stops...',
                    'relevance_score': 0.85,
                    'type': 'case_law'
                },
                {
                    'case_name': 'Johnson v. State',
                    'citation': '234 So.3d 567 (Fla. 1st DCA 2021)',
                    'court': 'First District Court of Appeal',
                    'summary': 'Significant decision on Miranda rights application...',
                    'relevance_score': 0.78,
                    'type': 'case_law'
                }
            ]
            
            # Filter based on query relevance
            filtered_cases = [
                case for case in mock_cases 
                if self._calculate_relevance(query, case) > 0.3
            ]
            
            return filtered_cases
            
        except Exception as e:
            return [{"error": f"Case law search failed: {str(e)}"}]
    
    def _search_court_rules(self, query: str, jurisdiction: str) -> List[Dict]:
        """Search court rules and procedures"""
        try:
            # Florida Rules of Criminal Procedure
            rules = [
                {
                    'rule_number': 'Rule 3.111',
                    'title': 'Providing Counsel to Indigents',
                    'text': 'Rule governing appointment of counsel for indigent defendants...',
                    'category': 'Criminal Procedure',
                    'relevance_score': 0.9,
                    'type': 'court_rule'
                },
                {
                    'rule_number': 'Rule 3.220',
                    'title': 'Discovery',
                    'text': 'Rules governing discovery in criminal cases...',
                    'category': 'Criminal Procedure',
                    'relevance_score': 0.85,
                    'type': 'court_rule'
                }
            ]
            
            return [rule for rule in rules if self._calculate_relevance(query, rule) > 0.3]
            
        except Exception as e:
            return [{"error": f"Court rules search failed: {str(e)}"}]
    
    def _general_search(self, query: str, jurisdiction: str) -> List[Dict]:
        """Perform general legal research across all sources"""
        results = []
        
        # Combine results from all search types
        results.extend(self._search_statutes(query, jurisdiction))
        results.extend(self._search_case_law(query, jurisdiction))
        results.extend(self._search_court_rules(query, jurisdiction))
        
        # Sort by relevance score
        results.sort(key=lambda x: x.get('relevance_score', 0), reverse=True)
        
        return results[:15]  # Return top 15 results
    
    def _get_relevant_statutes(self, query: str) -> List[Dict]:
        """Get statutes relevant to the query"""
        # Common criminal law statutes for public defenders
        statutes_db = [
            {
                'number': '775.021',
                'title': 'Rules of construction',
                'text': 'The provisions of this code and of all criminal laws of this state shall be construed according to the fair import of their terms...',
                'keywords': ['construction', 'interpretation', 'criminal law'],
                'score': 0.5
            },
            {
                'number': '777.011',
                'title': 'Principal in first degree',
                'text': 'Whoever commits any criminal offense against the state, whether felony or misdemeanor, or aids, abets, counsels, hires, or otherwise procures such offense to be committed...',
                'keywords': ['principal', 'aiding', 'abetting', 'accomplice'],
                'score': 0.6
            },
            {
                'number': '812.014',
                'title': 'Theft',
                'text': 'A person commits theft if he or she knowingly obtains or uses, or endeavors to obtain or to use, the property of another...',
                'keywords': ['theft', 'stealing', 'property', 'larceny'],
                'score': 0.7
            },
            {
                'number': '810.02',
                'title': 'Burglary',
                'text': 'For the purposes of this section, "burglary" means entering or remaining in a dwelling, a structure, or a conveyance with the intent to commit an offense therein...',
                'keywords': ['burglary', 'breaking', 'entering', 'dwelling'],
                'score': 0.8
            }
        ]
        
        # Calculate relevance based on query keywords
        query_lower = query.lower()
        for statute in statutes_db:
            score = 0
            for keyword in statute['keywords']:
                if keyword.lower() in query_lower:
                    score += 0.2
            statute['score'] = min(1.0, statute['score'] + score)
        
        return [s for s in statutes_db if s['score'] > 0.3]
    
    def _calculate_relevance(self, query: str, item: Dict) -> float:
        """Calculate relevance score between query and item"""
        query_words = set(query.lower().split())
        
        # Check title/name
        title_words = set(item.get('title', '').lower().split())
        title_overlap = len(query_words.intersection(title_words))
        
        # Check text content
        text_words = set(item.get('text', '').lower().split())
        text_overlap = len(query_words.intersection(text_words))
        
        # Calculate weighted score
        title_score = title_overlap * 0.6
        text_score = text_overlap * 0.4
        
        return min(1.0, (title_score + text_score) / len(query_words))
    
    def is_available(self) -> bool:
        """Check if legal research services are available"""
        try:
            # Test connection to Florida Statutes
            response = requests.get(self.florida_statutes_base, timeout=5)
            return response.status_code == 200
        except:
            return False
    
    def get_statute_text(self, statute_number: str, jurisdiction: str = "FL") -> Dict:
        """Get full text of a specific statute"""
        try:
            if jurisdiction.upper() != "FL":
                return {"error": f"Jurisdiction {jurisdiction} not supported"}
            
            # This would fetch the actual statute text
            return {
                'statute_number': statute_number,
                'title': f'Florida Statute {statute_number}',
                'full_text': 'Full statute text would be retrieved here...',
                'effective_date': '2023-07-01',
                'amendments': []
            }
            
        except Exception as e:
            return {"error": f"Failed to retrieve statute: {str(e)}"}
    
    def search_local_ordinances(self, query: str, county: str, city: str = None) -> List[Dict]:
        """Search local ordinances and municipal codes"""
        # This would integrate with local government databases
        return [{
            'error': 'Local ordinance search not yet implemented',
            'suggestion': 'Check county and city websites directly'
        }]