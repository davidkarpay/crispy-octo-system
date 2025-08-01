import React, { useState, useEffect } from 'react'
import { 
  Search, 
  Download, 
  ExternalLink, 
  Calendar, 
  MapPin, 
  User, 
  FileText, 
  Gavel, 
  AlertCircle,
  CheckCircle,
  Plus,
  Filter,
  RefreshCw
} from 'lucide-react'
import courtListenerService from '../services/courtListenerService'

function CourtListenerPage() {
  const [activeTab, setActiveTab] = useState('search')
  const [loading, setLoading] = useState(false)
  const [apiStatus, setApiStatus] = useState(null)
  const [courts, setCourts] = useState([])
  const [searchParams, setSearchParams] = useState({
    q: '',
    court: '',
    dateAfter: '',
    dateBefore: '',
    includeOpinions: true,
    includeDockets: true,
    includeAudio: false,
    limit: 10
  })
  const [searchResults, setSearchResults] = useState(null)
  const [selectedItem, setSelectedItem] = useState(null)
  const [importedCases, setImportedCases] = useState([])

  useEffect(() => {
    checkApiStatus()
    loadCourts()
    loadImportedCases()
  }, [])

  const checkApiStatus = async () => {
    try {
      const status = await courtListenerService.getStatus()
      setApiStatus(status)
    } catch (error) {
      console.error('Failed to check API status:', error)
      setApiStatus({ authenticated: false, error: error.message })
    }
  }

  const loadCourts = async () => {
    try {
      const courtData = await courtListenerService.getCourts()
      setCourts(courtData.results || [])
    } catch (error) {
      console.error('Failed to load courts:', error)
    }
  }

  const loadImportedCases = async () => {
    try {
      const cases = await courtListenerService.getImportedCases()
      setImportedCases(cases.results || [])
    } catch (error) {
      console.error('Failed to load imported cases:', error)
    }
  }

  const handleSearch = async () => {
    if (!searchParams.q.trim()) return

    setLoading(true)
    try {
      const results = await courtListenerService.comprehensiveSearch(searchParams)
      setSearchResults(results)
    } catch (error) {
      console.error('Search failed:', error)
      alert(`Search failed: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const handleImportCase = async (type, id) => {
    try {
      await courtListenerService.importCase(type, id)
      alert('Case imported successfully!')
      loadImportedCases()
    } catch (error) {
      console.error('Import failed:', error)
      alert(`Import failed: ${error.message}`)
    }
  }

  const handleViewDetails = async (type, id) => {
    setLoading(true)
    try {
      let details
      if (type === 'opinion') {
        details = await courtListenerService.getOpinion(id)
      } else {
        details = await courtListenerService.getDocket(id)
      }
      setSelectedItem({ type, data: details })
    } catch (error) {
      console.error('Failed to load details:', error)
      alert(`Failed to load details: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A'
    return new Date(dateString).toLocaleDateString()
  }

  const getStatusColor = (authenticated) => {
    return authenticated ? 'text-green-600' : 'text-yellow-600'
  }

  const getStatusIcon = (authenticated) => {
    return authenticated ? CheckCircle : AlertCircle
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">CourtListener Integration</h1>
          <p className="text-gray-600">Search and import legal cases, opinions, and documents</p>
        </div>
        <div className="flex items-center space-x-2">
          {apiStatus && (
            <div className={`flex items-center space-x-2 ${getStatusColor(apiStatus.authenticated)}`}>
              {React.createElement(getStatusIcon(apiStatus.authenticated), { className: "h-5 w-5" })}
              <span className="text-sm font-medium">
                {apiStatus.authenticated ? 'Authenticated' : 'Limited Access'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* API Status Banner */}
      {apiStatus && !apiStatus.authenticated && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-yellow-800">Limited API Access</h3>
              <p className="text-sm text-yellow-700 mt-1">
                You're using the free tier with limited requests. Add your CourtListener API token 
                to the backend environment variables for full access.
              </p>
              {apiStatus.rateLimits && (
                <p className="text-xs text-yellow-600 mt-2">
                  Rate Limits: {apiStatus.rateLimits.anonymous || 'Unknown'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {['search', 'imported'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === tab
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab === 'search' ? 'Search' : 'Imported Cases'}
            </button>
          ))}
        </nav>
      </div>

      {/* Search Tab */}
      {activeTab === 'search' && (
        <div className="space-y-6">
          {/* Search Form */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Search CourtListener</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="md:col-span-2 lg:col-span-3">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Search Query
                </label>
                <input
                  type="text"
                  value={searchParams.q}
                  onChange={(e) => setSearchParams({ ...searchParams, q: e.target.value })}
                  placeholder="Enter search terms..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Court
                </label>
                <select
                  value={searchParams.court}
                  onChange={(e) => setSearchParams({ ...searchParams, court: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Courts</option>
                  {courts.map(court => (
                    <option key={court.id} value={court.id}>
                      {court.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date After
                </label>
                <input
                  type="date"
                  value={searchParams.dateAfter}
                  onChange={(e) => setSearchParams({ ...searchParams, dateAfter: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date Before
                </label>
                <input
                  type="date"
                  value={searchParams.dateBefore}
                  onChange={(e) => setSearchParams({ ...searchParams, dateBefore: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            
            {/* Search Options */}
            <div className="mt-4 flex flex-wrap gap-4">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={searchParams.includeOpinions}
                  onChange={(e) => setSearchParams({ ...searchParams, includeOpinions: e.target.checked })}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="ml-2 text-sm text-gray-700">Include Opinions</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={searchParams.includeDockets}
                  onChange={(e) => setSearchParams({ ...searchParams, includeDockets: e.target.checked })}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="ml-2 text-sm text-gray-700">Include Dockets</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={searchParams.includeAudio}
                  onChange={(e) => setSearchParams({ ...searchParams, includeAudio: e.target.checked })}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="ml-2 text-sm text-gray-700">Include Audio</span>
              </label>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={handleSearch}
                disabled={loading || !searchParams.q.trim()}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                <Search className="h-4 w-4" />
                <span>{loading ? 'Searching...' : 'Search'}</span>
              </button>
            </div>
          </div>

          {/* Search Results */}
          {searchResults && (
            <div className="bg-white rounded-lg shadow">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold">
                  Search Results ({searchResults.summary.totalResults} total)
                </h2>
                <div className="flex space-x-4 text-sm text-gray-600 mt-1">
                  {searchResults.summary.opinionCount > 0 && (
                    <span>{searchResults.summary.opinionCount} opinions</span>
                  )}
                  {searchResults.summary.docketCount > 0 && (
                    <span>{searchResults.summary.docketCount} dockets</span>
                  )}
                  {searchResults.summary.audioCount > 0 && (
                    <span>{searchResults.summary.audioCount} audio</span>
                  )}
                </div>
              </div>

              <div className="divide-y divide-gray-200">
                {/* Opinions */}
                {searchResults.opinions.map(opinion => (
                  <div key={`opinion-${opinion.id}`} className="p-6">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-2">
                          <FileText className="h-5 w-5 text-blue-600" />
                          <span className="text-xs font-medium text-blue-600 uppercase">Opinion</span>
                          {opinion.precedentialStatus && (
                            <span className="text-xs px-2 py-1 bg-gray-100 text-gray-800 rounded">
                              {opinion.precedentialStatus}
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">
                          {opinion.title}
                        </h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600 mb-3">
                          <div className="flex items-center space-x-1">
                            <MapPin className="h-4 w-4" />
                            <span>{opinion.court || 'Unknown Court'}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <Calendar className="h-4 w-4" />
                            <span>{formatDate(opinion.dateDecision)}</span>
                          </div>
                          {opinion.judge && (
                            <div className="flex items-center space-x-1">
                              <User className="h-4 w-4" />
                              <span>{opinion.judge}</span>
                            </div>
                          )}
                          {opinion.citation && (
                            <div className="flex items-center space-x-1">
                              <Gavel className="h-4 w-4" />
                              <span>{opinion.citation}</span>
                            </div>
                          )}
                        </div>
                        {opinion.summary && (
                          <p className="text-gray-700 text-sm line-clamp-3">
                            {opinion.summary}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col space-y-2 ml-4">
                        <button
                          onClick={() => handleViewDetails('opinion', opinion.id)}
                          className="text-blue-600 hover:text-blue-800 text-sm"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleImportCase('opinion', opinion.id)}
                          className="text-green-600 hover:text-green-800 text-sm"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Dockets */}
                {searchResults.dockets.map(docket => (
                  <div key={`docket-${docket.id}`} className="p-6">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-2">
                          <FileText className="h-5 w-5 text-purple-600" />
                          <span className="text-xs font-medium text-purple-600 uppercase">Docket</span>
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">
                          {docket.caseName}
                        </h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600 mb-3">
                          <div className="flex items-center space-x-1">
                            <span className="font-medium">Case #:</span>
                            <span>{docket.caseNumber}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <MapPin className="h-4 w-4" />
                            <span>{docket.court || 'Unknown Court'}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <Calendar className="h-4 w-4" />
                            <span>{formatDate(docket.dateFiled)}</span>
                          </div>
                          {docket.assignedJudge && (
                            <div className="flex items-center space-x-1">
                              <User className="h-4 w-4" />
                              <span>{docket.assignedJudge}</span>
                            </div>
                          )}
                        </div>
                        {docket.cause && (
                          <p className="text-gray-700 text-sm">
                            <span className="font-medium">Cause:</span> {docket.cause}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col space-y-2 ml-4">
                        <button
                          onClick={() => handleViewDetails('docket', docket.id)}
                          className="text-blue-600 hover:text-blue-800 text-sm"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleImportCase('docket', docket.id)}
                          className="text-green-600 hover:text-green-800 text-sm"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {searchResults.summary.totalResults === 0 && (
                  <div className="p-8 text-center text-gray-500">
                    No results found. Try adjusting your search criteria.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Imported Cases Tab */}
      {activeTab === 'imported' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Imported Cases from CourtListener</h2>
            <button
              onClick={loadImportedCases}
              className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Refresh</span>
            </button>
          </div>

          <div className="bg-white rounded-lg shadow">
            <div className="divide-y divide-gray-200">
              {importedCases.map(case_ => (
                <div key={case_.id} className="p-6">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">
                        {case_.title}
                      </h3>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600 mb-3">
                        <div>
                          <span className="font-medium">Case #:</span> {case_.caseNumber}
                        </div>
                        <div>
                          <span className="font-medium">Court:</span> {case_.court}
                        </div>
                        <div>
                          <span className="font-medium">Status:</span> {case_.status}
                        </div>
                        <div>
                          <span className="font-medium">Imported:</span> {formatDate(case_.createdAt)}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs px-2 py-1 bg-blue-100 text-blue-800 rounded">
                          {case_.sourceType}
                        </span>
                        <span className="text-xs px-2 py-1 bg-gray-100 text-gray-800 rounded">
                          CourtListener
                        </span>
                      </div>
                    </div>
                    <div className="flex space-x-2 ml-4">
                      <button className="text-blue-600 hover:text-blue-800 text-sm">
                        View
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {importedCases.length === 0 && (
                <div className="p-8 text-center text-gray-500">
                  No imported cases found. Use the search tab to find and import cases.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-auto">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-lg font-semibold">
                {selectedItem.data.title || selectedItem.data.caseName}
              </h2>
              <button
                onClick={() => setSelectedItem(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                ×
              </button>
            </div>
            <div className="p-6">
              <div className="space-y-6">
                {/* Basic Info */}
                <div>
                  <h3 className="text-md font-semibold mb-3">Basic Information</h3>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="font-medium">Court:</span> {selectedItem.data.court}
                    </div>
                    <div>
                      <span className="font-medium">Date:</span> 
                      {formatDate(selectedItem.data.dateDecision || selectedItem.data.dateFiled)}
                    </div>
                    {selectedItem.data.caseNumber && (
                      <div>
                        <span className="font-medium">Case Number:</span> {selectedItem.data.caseNumber}
                      </div>
                    )}
                    {selectedItem.data.judge && (
                      <div>
                        <span className="font-medium">Judge:</span> {selectedItem.data.judge}
                      </div>
                    )}
                  </div>
                </div>

                {/* Summary */}
                {selectedItem.data.summary && (
                  <div>
                    <h3 className="text-md font-semibold mb-3">Summary</h3>
                    <p className="text-sm text-gray-700">{selectedItem.data.summary}</p>
                  </div>
                )}

                {/* Plain Text Preview */}
                {selectedItem.data.plainText && (
                  <div>
                    <h3 className="text-md font-semibold mb-3">Document Preview</h3>
                    <div className="bg-gray-50 p-4 rounded text-sm max-h-64 overflow-y-auto">
                      {selectedItem.data.plainText.substring(0, 2000)}
                      {selectedItem.data.plainText.length > 2000 && '...'}
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex justify-between">
                  <button
                    onClick={() => handleImportCase(selectedItem.type, selectedItem.data.id)}
                    className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                  >
                    Import to Case Database
                  </button>
                  {selectedItem.data.downloadUrl && (
                    <a
                      href={selectedItem.data.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                    >
                      <Download className="h-4 w-4" />
                      <span>Download</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default CourtListenerPage