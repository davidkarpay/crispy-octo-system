import { useState, useEffect } from 'react'
import { LightBulbIcon, SparklesIcon, ExclamationTriangleIcon, DocumentTextIcon, ShieldCheckIcon } from '@heroicons/react/24/outline'
import aiService from '../../services/aiService'

function CaseStrategyAssistant({ caseId, caseDetails }) {
  const [aiEnabled, setAiEnabled] = useState(false)
  const [analysisType, setAnalysisType] = useState('overview')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysis, setAnalysis] = useState(null)
  const [error, setError] = useState(null)

  const analysisTypes = [
    { value: 'overview', label: 'Case Overview', description: 'Comprehensive case analysis and summary' },
    { value: 'defense_strategy', label: 'Defense Strategy', description: 'Potential defense approaches and tactics' },
    { value: 'motion_analysis', label: 'Motion Analysis', description: 'Recommended motions to file' },
    { value: 'plea_negotiation', label: 'Plea Negotiation', description: 'Plea bargaining strategies and considerations' },
    { value: 'risk_assessment', label: 'Risk Assessment', description: 'Case strengths, weaknesses, and risk factors' },
    { value: 'evidence_review', label: 'Evidence Review', description: 'Analysis of available evidence and gaps' }
  ]

  useEffect(() => {
    checkAIStatus()
  }, [])

  const checkAIStatus = async () => {
    const healthy = await aiService.checkHealth()
    setAiEnabled(healthy)
  }

  const handleAnalyze = async () => {
    if (!caseId || !aiEnabled) return

    setIsAnalyzing(true)
    setError(null)

    try {
      const result = await aiService.analyzeCase(caseId, analysisType)
      setAnalysis({
        type: analysisType,
        ...result,
        generatedAt: new Date().toISOString()
      })
    } catch (err) {
      setError('Failed to generate case analysis. Please check your connection and try again.')
      console.error('Case analysis error:', err)
    } finally {
      setIsAnalyzing(false)
    }
  }

  const getAnalysisIcon = (type) => {
    switch (type) {
      case 'defense_strategy':
        return <ShieldCheckIcon className="h-5 w-5 text-blue-500" />
      case 'motion_analysis':
        return <DocumentTextIcon className="h-5 w-5 text-green-500" />
      case 'risk_assessment':
        return <ExclamationTriangleIcon className="h-5 w-5 text-yellow-500" />
      default:
        return <LightBulbIcon className="h-5 w-5 text-purple-500" />
    }
  }

  const formatAnalysisSection = (title, content) => {
    if (!content) return null
    
    return (
      <div className="mb-6">
        <h4 className="text-md font-medium text-gray-900 mb-3">{title}</h4>
        {Array.isArray(content) ? (
          <ul className="space-y-2">
            {content.map((item, index) => (
              <li key={index} className="flex items-start">
                <span className="flex-shrink-0 w-2 h-2 bg-blue-500 rounded-full mt-2 mr-3"></span>
                <span className="text-sm text-gray-700">{item}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-700 whitespace-pre-wrap">{content}</p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-medium flex items-center text-gray-900">
              <LightBulbIcon className="h-5 w-5 mr-2 text-primary-600" />
              Case Strategy Assistant
              {aiEnabled && <SparklesIcon className="h-4 w-4 ml-2 text-purple-500" />}
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              {aiEnabled 
                ? 'AI-powered strategic analysis and recommendations for your case.'
                : 'Strategic analysis tools for case planning and review.'
              }
            </p>
          </div>
          <div className="flex items-center space-x-2">
            {!aiEnabled && (
              <div className="flex items-center text-yellow-600">
                <ExclamationTriangleIcon className="h-4 w-4 mr-1" />
                <span className="text-sm">AI Offline</span>
              </div>
            )}
            {aiEnabled && (
              <div className="flex items-center text-green-600">
                <SparklesIcon className="h-4 w-4 mr-1" />
                <span className="text-sm">AI Ready</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Analysis Type Selection */}
      <div className="bg-white shadow rounded-lg p-6">
        <h4 className="text-md font-medium text-gray-900 mb-4">Select Analysis Type</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {analysisTypes.map((type) => (
            <button
              key={type.value}
              onClick={() => setAnalysisType(type.value)}
              disabled={!aiEnabled || isAnalyzing}
              className={`p-4 rounded-lg border-2 text-left transition-all ${
                analysisType === type.value
                  ? 'border-primary-500 bg-primary-50'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              } ${(!aiEnabled || isAnalyzing) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <div className="flex items-center mb-2">
                {getAnalysisIcon(type.value)}
                <h5 className="ml-2 font-medium text-gray-900">{type.label}</h5>
              </div>
              <p className="text-xs text-gray-600">{type.description}</p>
            </button>
          ))}
        </div>

        {/* Analyze Button */}
        <div className="mt-6 flex justify-end">
          <button
            onClick={handleAnalyze}
            disabled={!aiEnabled || isAnalyzing}
            className="btn-primary flex items-center"
          >
            {isAnalyzing ? (
              <>
                <SparklesIcon className="h-4 w-4 mr-2 animate-pulse" />
                Analyzing...
              </>
            ) : (
              <>
                <SparklesIcon className="h-4 w-4 mr-2" />
                Generate Analysis
              </>
            )}
          </button>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex items-center">
            <ExclamationTriangleIcon className="h-5 w-5 text-red-500 mr-2" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        </div>
      )}

      {/* Analysis Results */}
      {analysis && (
        <div className="bg-white shadow rounded-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center">
              {getAnalysisIcon(analysis.type)}
              <h4 className="ml-2 text-lg font-medium text-gray-900">
                {analysisTypes.find(t => t.value === analysis.type)?.label} Analysis
              </h4>
            </div>
            <div className="text-xs text-gray-500">
              Generated {new Date(analysis.generatedAt).toLocaleString()}
            </div>
          </div>

          <div className="space-y-6">
            {/* Summary */}
            {formatAnalysisSection('Summary', analysis.summary)}

            {/* Key Findings */}
            {formatAnalysisSection('Key Findings', analysis.key_findings)}

            {/* Recommendations */}
            {formatAnalysisSection('Recommendations', analysis.recommendations)}

            {/* Strengths */}
            {analysis.strengths && (
              <div className="mb-6">
                <h4 className="text-md font-medium text-gray-900 mb-3">Case Strengths</h4>
                <div className="bg-green-50 border-l-4 border-green-400 p-4">
                  <ul className="space-y-2">
                    {analysis.strengths.map((strength, index) => (
                      <li key={index} className="flex items-start">
                        <span className="flex-shrink-0 w-2 h-2 bg-green-500 rounded-full mt-2 mr-3"></span>
                        <span className="text-sm text-green-800">{strength}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Weaknesses */}
            {analysis.weaknesses && (
              <div className="mb-6">
                <h4 className="text-md font-medium text-gray-900 mb-3">Case Weaknesses</h4>
                <div className="bg-red-50 border-l-4 border-red-400 p-4">
                  <ul className="space-y-2">
                    {analysis.weaknesses.map((weakness, index) => (
                      <li key={index} className="flex items-start">
                        <span className="flex-shrink-0 w-2 h-2 bg-red-500 rounded-full mt-2 mr-3"></span>
                        <span className="text-sm text-red-800">{weakness}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Risks */}
            {analysis.risks && (
              <div className="mb-6">
                <h4 className="text-md font-medium text-gray-900 mb-3">Risk Factors</h4>
                <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4">
                  <ul className="space-y-2">
                    {analysis.risks.map((risk, index) => (
                      <li key={index} className="flex items-start">
                        <span className="flex-shrink-0 w-2 h-2 bg-yellow-500 rounded-full mt-2 mr-3"></span>
                        <span className="text-sm text-yellow-800">{risk}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Next Steps */}
            {formatAnalysisSection('Next Steps', analysis.next_steps)}

            {/* Confidence Score */}
            {analysis.confidence && (
              <div className="mt-6 pt-6 border-t border-gray-200">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Analysis Confidence</span>
                  <span className="text-sm text-gray-600">
                    {Math.round(analysis.confidence * 100)}%
                  </span>
                </div>
                <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-primary-600 h-2 rounded-full" 
                    style={{ width: `${analysis.confidence * 100}%` }}
                  ></div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Getting Started Message */}
      {!analysis && !isAnalyzing && (
        <div className="text-center py-12">
          <LightBulbIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">No analysis generated yet</h3>
          <p className="mt-1 text-sm text-gray-500">
            {aiEnabled 
              ? 'Select an analysis type and click "Generate Analysis" to get AI-powered insights.'
              : 'AI backend is offline. Please ensure the AI service is running.'
            }
          </p>
        </div>
      )}
    </div>
  )
}

export default CaseStrategyAssistant