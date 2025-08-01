import { useState, useEffect } from 'react'
import { Upload, Search, Download, RefreshCw, Calendar, FileText, AlertCircle } from 'lucide-react'
import api from '../services/api'

function CaseScraperPage() {
  const [scrapedCases, setScrapedCases] = useState([])
  const [loading, setLoading] = useState(false)
  const [searchParams, setSearchParams] = useState({
    caseNumber: '',
    dateFrom: '',
    dateTo: '',
    county: ''
  })
  const [uploadFile, setUploadFile] = useState(null)
  const [scrapingStatus, setScrapingStatus] = useState(null)

  useEffect(() => {
    fetchScrapedCases()
  }, [])

  const fetchScrapedCases = async () => {
    try {
      const response = await api.get('/case-scraper/scraped-cases')
      setScrapedCases(response.data)
    } catch (error) {
      console.error('Error fetching scraped cases:', error)
    }
  }

  const handleScrape = async () => {
    setLoading(true)
    setScrapingStatus('Scraping cases...')
    try {
      const response = await api.post('/case-scraper/scrape', searchParams)
      setScrapingStatus(`Successfully scraped ${response.data.count} cases`)
      await fetchScrapedCases()
    } catch (error) {
      setScrapingStatus('Error scraping cases')
      console.error('Error scraping cases:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleBulkUpload = async () => {
    if (!uploadFile) return

    const formData = new FormData()
    formData.append('file', uploadFile)

    setLoading(true)
    try {
      const response = await api.post('/case-scraper/bulk-upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setScrapingStatus(`Successfully uploaded ${response.data.count} cases`)
      await fetchScrapedCases()
      setUploadFile(null)
    } catch (error) {
      setScrapingStatus('Error uploading cases')
      console.error('Error uploading cases:', error)
    } finally {
      setLoading(false)
    }
  }

  const exportCases = async () => {
    try {
      const response = await api.get('/case-scraper/export', {
        responseType: 'blob'
      })
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `scraped_cases_${new Date().toISOString().split('T')[0]}.csv`)
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (error) {
      console.error('Error exporting cases:', error)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Case Scraper</h1>
        <button
          onClick={exportCases}
          className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
        >
          <Download className="h-4 w-4" />
          <span>Export Cases</span>
        </button>
      </div>

      {/* Search Parameters */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Search Parameters</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Case Number
            </label>
            <input
              type="text"
              value={searchParams.caseNumber}
              onChange={(e) => setSearchParams({ ...searchParams, caseNumber: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g., 2024-CF-001234"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              From Date
            </label>
            <input
              type="date"
              value={searchParams.dateFrom}
              onChange={(e) => setSearchParams({ ...searchParams, dateFrom: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              To Date
            </label>
            <input
              type="date"
              value={searchParams.dateTo}
              onChange={(e) => setSearchParams({ ...searchParams, dateTo: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              County
            </label>
            <select
              value={searchParams.county}
              onChange={(e) => setSearchParams({ ...searchParams, county: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Counties</option>
              <option value="Miami-Dade">Miami-Dade</option>
              <option value="Broward">Broward</option>
              <option value="Palm Beach">Palm Beach</option>
              <option value="Monroe">Monroe</option>
            </select>
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            onClick={handleScrape}
            disabled={loading}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            <span>{loading ? 'Scraping...' : 'Scrape Cases'}</span>
          </button>
        </div>
      </div>

      {/* Bulk Upload */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Bulk Upload</h2>
        <div className="flex items-center space-x-4">
          <input
            type="file"
            accept=".csv"
            onChange={(e) => setUploadFile(e.target.files[0])}
            className="flex-1"
          />
          <button
            onClick={handleBulkUpload}
            disabled={!uploadFile || loading}
            className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            <span>Upload CSV</span>
          </button>
        </div>
        <p className="text-sm text-gray-500 mt-2">
          Upload a CSV file with case numbers to scrape multiple cases at once
        </p>
      </div>

      {/* Status Message */}
      {scrapingStatus && (
        <div className={`flex items-center space-x-2 p-4 rounded-md ${
          scrapingStatus.includes('Error') ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
        }`}>
          <AlertCircle className="h-5 w-5" />
          <span>{scrapingStatus}</span>
        </div>
      )}

      {/* Scraped Cases Table */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Scraped Cases</h2>
            <button
              onClick={fetchScrapedCases}
              className="flex items-center space-x-2 px-3 py-1 text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Case Number
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Defendant
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Charges
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Next Hearing
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Scraped At
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {scrapedCases.map((case_) => (
                <tr key={case_.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {case_.caseNumber}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {case_.defendant}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {case_.charges}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                      case_.status === 'Active' ? 'bg-green-100 text-green-800' :
                      case_.status === 'Closed' ? 'bg-gray-100 text-gray-800' :
                      'bg-yellow-100 text-yellow-800'
                    }`}>
                      {case_.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {case_.nextHearing ? new Date(case_.nextHearing).toLocaleDateString() : '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(case_.scrapedAt).toLocaleString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <button className="text-blue-600 hover:text-blue-900">
                      <FileText className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {scrapedCases.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No scraped cases found. Start by searching or uploading a CSV file.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default CaseScraperPage