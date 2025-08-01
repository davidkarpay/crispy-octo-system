import { useState } from 'react'
import { DocumentTextIcon, CloudArrowUpIcon, SparklesIcon, ExclamationTriangleIcon, CheckCircleIcon } from '@heroicons/react/24/outline'
import aiService from '../../services/aiService'

function DocumentAnalyzer({ caseId }) {
  const [selectedFile, setSelectedFile] = useState(null)
  const [docType, setDocType] = useState('general')
  const [isProcessing, setIsProcessing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState(null)
  const [error, setError] = useState(null)

  const docTypes = [
    { value: 'general', label: 'General Document' },
    { value: 'police_report', label: 'Police Report' },
    { value: 'witness_statement', label: 'Witness Statement' },
    { value: 'medical_record', label: 'Medical Record' },
    { value: 'contract', label: 'Contract/Agreement' },
    { value: 'evidence', label: 'Evidence Document' },
    { value: 'court_filing', label: 'Court Filing' }
  ]

  const handleFileSelect = (event) => {
    const file = event.target.files[0]
    if (file) {
      // Check file type
      const allowedTypes = ['application/pdf', 'text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
      if (!allowedTypes.includes(file.type)) {
        setError('Please select a PDF, TXT, or DOCX file')
        return
      }

      // Check file size (10MB limit)
      if (file.size > 10 * 1024 * 1024) {
        setError('File size must be less than 10MB')
        return
      }

      setSelectedFile(file)
      setError(null)
      setAnalysisResult(null)
    }
  }

  const handleAnalyze = async () => {
    if (!selectedFile || !caseId) return

    setIsProcessing(true)
    setError(null)

    try {
      const result = await aiService.processDocument(selectedFile, caseId, docType)
      
      if (result.success) {
        setAnalysisResult({
          filename: selectedFile.name,
          docType,
          content: result.content,
          summary: result.summary,
          keyPoints: result.key_points || [],
          legalIssues: result.legal_issues || [],
          recommendations: result.recommendations || [],
          confidence: result.confidence || 0.8,
          processedAt: new Date().toISOString()
        })
      } else {
        setError(result.error || 'Failed to process document')
      }
    } catch (err) {
      setError('Failed to analyze document. Please check your connection and try again.')
      console.error('Document analysis error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleReset = () => {
    setSelectedFile(null)
    setAnalysisResult(null)
    setError(null)
    setDocType('general')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium flex items-center text-gray-900">
          <DocumentTextIcon className="h-5 w-5 mr-2 text-primary-600" />
          AI Document Analyzer
          <SparklesIcon className="h-4 w-4 ml-2 text-purple-500" />
        </h3>
        <p className="mt-1 text-sm text-gray-500">
          Upload legal documents for AI-powered analysis and key insights extraction.
        </p>
      </div>

      {/* Upload Section */}
      {!analysisResult && (
        <div className="bg-white shadow rounded-lg p-6">
          <div className="space-y-4">
            {/* File Upload */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Document
              </label>
              <div className="flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-md hover:border-gray-400 transition-colors">
                <div className="space-y-1 text-center">
                  <CloudArrowUpIcon className="mx-auto h-12 w-12 text-gray-400" />
                  <div className="flex text-sm text-gray-600">
                    <label className="relative cursor-pointer bg-white rounded-md font-medium text-primary-600 hover:text-primary-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-primary-500">
                      <span>Upload a file</span>
                      <input
                        type="file"
                        className="sr-only"
                        accept=".pdf,.txt,.docx"
                        onChange={handleFileSelect}
                      />
                    </label>
                    <p className="pl-1">or drag and drop</p>
                  </div>
                  <p className="text-xs text-gray-500">PDF, TXT, DOCX up to 10MB</p>
                </div>
              </div>
            </div>

            {/* Selected File Info */}
            {selectedFile && (
              <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
                <div className="flex items-center">
                  <DocumentTextIcon className="h-5 w-5 text-blue-500 mr-2" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-blue-900">{selectedFile.name}</p>
                    <p className="text-xs text-blue-700">
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedFile(null)}
                    className="text-blue-600 hover:text-blue-800"
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}

            {/* Document Type Selection */}
            {selectedFile && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Document Type
                </label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="form-input"
                  disabled={isProcessing}
                >
                  {docTypes.map(type => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Error Display */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-4">
                <div className="flex items-center">
                  <ExclamationTriangleIcon className="h-5 w-5 text-red-500 mr-2" />
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              </div>
            )}

            {/* Analyze Button */}
            {selectedFile && (
              <div className="flex justify-end">
                <button
                  onClick={handleAnalyze}
                  disabled={isProcessing}
                  className="btn-primary flex items-center"
                >
                  {isProcessing ? (
                    <>
                      <SparklesIcon className="h-4 w-4 mr-2 animate-pulse" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <SparklesIcon className="h-4 w-4 mr-2" />
                      Analyze Document
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Analysis Results */}
      {analysisResult && (
        <div className="space-y-4">
          {/* Success Header */}
          <div className="bg-green-50 border border-green-200 rounded-md p-4">
            <div className="flex items-center">
              <CheckCircleIcon className="h-5 w-5 text-green-500 mr-2" />
              <div className="flex-1">
                <p className="text-sm font-medium text-green-900">
                  Analysis Complete: {analysisResult.filename}
                </p>
                <p className="text-xs text-green-700">
                  Processed as {docTypes.find(t => t.value === analysisResult.docType)?.label}
                  • Confidence: {Math.round(analysisResult.confidence * 100)}%
                </p>
              </div>
              <button
                onClick={handleReset}
                className="text-green-600 hover:text-green-800 text-sm"
              >
                Analyze Another
              </button>
            </div>
          </div>

          {/* Document Summary */}
          {analysisResult.summary && (
            <div className="bg-white shadow rounded-lg p-6">
              <h4 className="text-lg font-medium text-gray-900 mb-3">Document Summary</h4>
              <p className="text-sm text-gray-700">{analysisResult.summary}</p>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Key Points */}
            {analysisResult.keyPoints.length > 0 && (
              <div className="bg-white shadow rounded-lg p-6">
                <h4 className="text-lg font-medium text-gray-900 mb-3">Key Points</h4>
                <ul className="space-y-2">
                  {analysisResult.keyPoints.map((point, index) => (
                    <li key={index} className="flex items-start">
                      <span className="flex-shrink-0 w-2 h-2 bg-blue-500 rounded-full mt-2 mr-3"></span>
                      <span className="text-sm text-gray-700">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Legal Issues */}
            {analysisResult.legalIssues.length > 0 && (
              <div className="bg-white shadow rounded-lg p-6">
                <h4 className="text-lg font-medium text-gray-900 mb-3">Legal Issues Identified</h4>
                <ul className="space-y-2">
                  {analysisResult.legalIssues.map((issue, index) => (
                    <li key={index} className="flex items-start">
                      <span className="flex-shrink-0 w-2 h-2 bg-red-500 rounded-full mt-2 mr-3"></span>
                      <span className="text-sm text-gray-700">{issue}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Recommendations */}
          {analysisResult.recommendations.length > 0 && (
            <div className="bg-white shadow rounded-lg p-6">
              <h4 className="text-lg font-medium text-gray-900 mb-3">Recommendations</h4>
              <ul className="space-y-3">
                {analysisResult.recommendations.map((rec, index) => (
                  <li key={index} className="flex items-start">
                    <span className="flex-shrink-0 w-2 h-2 bg-green-500 rounded-full mt-2 mr-3"></span>
                    <span className="text-sm text-gray-700">{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default DocumentAnalyzer