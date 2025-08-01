import { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import api from '../../services/api';

const TranscriptSearch = ({ onViewTranscript }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    caseId: '',
    startDate: '',
    endDate: '',
    status: ''
  });
  const [cases, setCases] = useState([]);
  const [searchHistory, setSearchHistory] = useState([]);

  useEffect(() => {
    loadCases();
    loadSearchHistory();
  }, []);

  const loadCases = async () => {
    try {
      const response = await api.get('/cases');
      setCases(response.data);
    } catch (error) {
      console.error('Error loading cases:', error);
    }
  };

  const loadSearchHistory = () => {
    const history = JSON.parse(localStorage.getItem('transcript_search_history') || '[]');
    setSearchHistory(history.slice(0, 5)); // Keep only last 5 searches
  };

  const saveSearchToHistory = (query) => {
    if (!query.trim()) return;
    
    const history = JSON.parse(localStorage.getItem('transcript_search_history') || '[]');
    const newHistory = [
      query,
      ...history.filter(h => h !== query)
    ].slice(0, 10); // Keep only last 10 searches
    
    localStorage.setItem('transcript_search_history', JSON.stringify(newHistory));
    setSearchHistory(newHistory.slice(0, 5));
  };

  const performSearch = async (query = searchQuery) => {
    if (!query.trim()) {
      toast.error('Please enter a search query');
      return;
    }

    try {
      setLoading(true);
      
      const params = new URLSearchParams();
      params.append('q', query);
      
      if (filters.caseId) params.append('caseId', filters.caseId);
      if (filters.startDate) params.append('startDate', filters.startDate);
      if (filters.endDate) params.append('endDate', filters.endDate);
      if (filters.status) params.append('status', filters.status);
      
      const response = await api.get(`/court-reporter/search?${params.toString()}`);
      setSearchResults(response.data);
      
      saveSearchToHistory(query);
      
      if (response.data.length === 0) {
        toast.info('No transcripts found matching your search');
      }
    } catch (error) {
      console.error('Error searching transcripts:', error);
      toast.error('Failed to search transcripts');
    } finally {
      setLoading(false);
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    setSearchResults([]);
    setFilters({
      caseId: '',
      startDate: '',
      endDate: '',
      status: ''
    });
  };

  const highlightText = (text, query) => {
    if (!query || !text) return text;
    
    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return text.replace(regex, '<mark class="bg-yellow-200">$1</mark>');
  };

  const getStatusColor = (status) => {
    const colors = {
      'in_progress': 'bg-yellow-100 text-yellow-800',
      'completed': 'bg-blue-100 text-blue-800',
      'reviewed': 'bg-green-100 text-green-800',
      'final': 'bg-gray-100 text-gray-800'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Search Header */}
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">
          Search Transcripts
        </h2>
        
        {/* Main Search */}
        <div className="flex space-x-4 mb-6">
          <div className="flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search transcript content, case numbers, or speaker names..."
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-lg"
              onKeyPress={(e) => e.key === 'Enter' && performSearch()}
            />
          </div>
          <button
            onClick={() => performSearch()}
            disabled={loading}
            className="bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed flex items-center"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Searching...
              </>
            ) : (
              <>
                🔍 Search
              </>
            )}
          </button>
          {(searchQuery || searchResults.length > 0) && (
            <button
              onClick={clearSearch}
              className="bg-gray-600 text-white px-6 py-3 rounded-lg hover:bg-gray-700"
            >
              Clear
            </button>
          )}
        </div>
        
        {/* Search History */}
        {searchHistory.length > 0 && !searchQuery && (
          <div className="mb-6">
            <h3 className="text-sm font-medium text-gray-700 mb-2">Recent Searches</h3>
            <div className="flex flex-wrap gap-2">
              {searchHistory.map((query, index) => (
                <button
                  key={index}
                  onClick={() => {
                    setSearchQuery(query);
                    performSearch(query);
                  }}
                  className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm hover:bg-gray-200 transition-colors"
                >
                  {query}
                </button>
              ))}
            </div>
          </div>
        )}
        
        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Case
            </label>
            <select
              value={filters.caseId}
              onChange={(e) => setFilters(prev => ({ ...prev, caseId: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Cases</option>
              {cases.map(case_ => (
                <option key={case_.id} value={case_.id}>
                  {case_.case_number}
                </option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              value={filters.status}
              onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Status</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="reviewed">Reviewed</option>
              <option value="final">Final</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              From Date
            </label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters(prev => ({ ...prev, startDate: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              To Date
            </label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters(prev => ({ ...prev, endDate: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>
      
      {/* Search Results */}
      {searchResults.length > 0 && (
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4">
            Search Results ({searchResults.length})
          </h3>
          
          <div className="space-y-4">
            {searchResults.map((result) => (
              <div
                key={result.id}
                className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h4 className="font-semibold text-lg text-gray-900">
                        Case {result.case_number}
                      </h4>
                      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(result.transcript_status)}`}>
                        {result.transcript_status?.replace('_', ' ').toUpperCase()}
                      </span>
                    </div>
                    
                    <div className="text-sm text-gray-600 mb-3">
                      {new Date(result.created_at).toLocaleDateString()} • Hearing ID: {result.hearing_id || 'N/A'}
                    </div>
                    
                    {result.excerpt && (
                      <div className="bg-gray-50 rounded-lg p-3 mb-3">
                        <p className="text-sm leading-relaxed">
                          <span 
                            dangerouslySetInnerHTML={{ 
                              __html: highlightText(result.excerpt, searchQuery) 
                            }}
                          />
                        </p>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex space-x-2 ml-4">
                    <button
                      onClick={() => onViewTranscript(result)}
                      className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm"
                    >
                      View Transcript
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      
      {/* No Results */}
      {!loading && searchQuery && searchResults.length === 0 && (
        <div className="bg-white shadow rounded-lg p-12 text-center">
          <div className="text-4xl mb-4">🔍</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            No results found
          </h3>
          <p className="text-gray-600 mb-6">
            No transcripts match your search criteria. Try adjusting your search terms or filters.
          </p>
          
          <div className="space-y-2 text-left max-w-md mx-auto">
            <p className="text-sm text-gray-600 font-medium">Search tips:</p>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>• Try different keywords or phrases</li>
              <li>• Use broader date ranges</li>
              <li>• Check spelling and try synonyms</li>
              <li>• Remove some filters to broaden results</li>
            </ul>
          </div>
        </div>
      )}
      
      {/* Welcome State */}
      {!loading && !searchQuery && searchResults.length === 0 && (
        <div className="bg-white shadow rounded-lg p-12 text-center">
          <div className="text-4xl mb-4">📝</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Search Court Transcripts
          </h3>
          <p className="text-gray-600 mb-6">
            Search through all your court transcripts by content, case number, dates, and more.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-2xl mx-auto">
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="text-2xl mb-2">💬</div>
              <h4 className="font-medium mb-1">Content Search</h4>
              <p className="text-sm text-gray-600">
                Search for specific words or phrases within transcripts
              </p>
            </div>
            
            <div className="bg-green-50 rounded-lg p-4">
              <div className="text-2xl mb-2">📅</div>
              <h4 className="font-medium mb-1">Date Filtering</h4>
              <p className="text-sm text-gray-600">
                Filter results by specific date ranges
              </p>
            </div>
            
            <div className="bg-purple-50 rounded-lg p-4">
              <div className="text-2xl mb-2">⚖️</div>
              <h4 className="font-medium mb-1">Case Filtering</h4>
              <p className="text-sm text-gray-600">
                Search within specific cases or hearings
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TranscriptSearch;