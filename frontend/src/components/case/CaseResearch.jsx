import { useState, useEffect } from 'react'
import { MagnifyingGlassIcon, BookOpenIcon, DocumentTextIcon, PlusIcon, SparklesIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import aiService from '../../services/aiService'

function CaseResearch({ caseId }) {
  const [research, setResearch] = useState([
    {
      id: 1,
      title: 'Florida v. Jardines (2013)',
      type: 'Case Law',
      description: 'Supreme Court ruling on Fourth Amendment protections regarding drug-sniffing dogs',
      relevance: 'high',
      notes: 'Applies to search and seizure issues in our case',
      dateAdded: '2024-07-20',
      tags: ['fourth amendment', 'search', 'dogs', 'supreme court']
    },
    {
      id: 2,
      title: 'Florida Statute § 316.193',
      type: 'Statute',
      description: 'Driving Under the Influence statute',
      relevance: 'high',
      notes: 'Primary statute for DUI charges',
      dateAdded: '2024-07-20',
      tags: ['dui', 'statute', 'florida', 'driving']
    },
    {
      id: 3,
      title: 'Florida Rules of Criminal Procedure 3.190',
      type: 'Court Rule',
      description: 'Motion to dismiss procedures',
      relevance: 'medium',
      notes: 'Backup strategy if motion to suppress fails',
      dateAdded: '2024-07-21',
      tags: ['motion', 'dismiss', 'procedure', 'rules']
    }
  ])

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedType, setSelectedType] = useState('all')
  const [showAddResearch, setShowAddResearch] = useState(false)
  const [showAIResearch, setShowAIResearch] = useState(false)
  const [aiEnabled, setAiEnabled] = useState(false)
  const [isResearching, setIsResearching] = useState(false)
  const [aiQuery, setAiQuery] = useState('')
  const [jurisdiction, setJurisdiction] = useState('FL')
  const [researchType, setResearchType] = useState('statutes')
  const [newResearch, setNewResearch] = useState({
    title: '',
    type: 'Case Law',
    description: '',
    relevance: 'medium',
    notes: '',
    tags: ''
  })

  useEffect(() => {
    checkAIStatus()
  }, [])

  const checkAIStatus = async () => {
    const healthy = await aiService.checkHealth()
    setAiEnabled(healthy)
  }

  const types = [
    { id: 'all', name: 'All Research', count: research.length },
    { id: 'Case Law', name: 'Case Law', count: research.filter(r => r.type === 'Case Law').length },
    { id: 'Statute', name: 'Statutes', count: research.filter(r => r.type === 'Statute').length },
    { id: 'Court Rule', name: 'Court Rules', count: research.filter(r => r.type === 'Court Rule').length },
    { id: 'Article', name: 'Articles', count: research.filter(r => r.type === 'Article').length }
  ]

  const filteredResearch = research.filter(item => {
    const matchesSearch = searchTerm === '' || 
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()))
    
    const matchesType = selectedType === 'all' || item.type === selectedType
    
    return matchesSearch && matchesType
  })

  const getRelevanceColor = (relevance) => {
    switch (relevance) {
      case 'high':
        return 'bg-red-100 text-red-800'
      case 'medium':
        return 'bg-yellow-100 text-yellow-800'
      case 'low':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-blue-100 text-blue-800'
    }
  }

  const getTypeIcon = (type) => {
    switch (type) {
      case 'Case Law':
        return <DocumentTextIcon className="h-5 w-5 text-blue-500" />
      case 'Statute':
        return <BookOpenIcon className="h-5 w-5 text-green-500" />
      case 'Court Rule':
        return <DocumentTextIcon className="h-5 w-5 text-purple-500" />
      default:
        return <DocumentTextIcon className="h-5 w-5 text-gray-500" />
    }
  }

  const handleAddResearch = (e) => {
    e.preventDefault()
    if (!newResearch.title.trim()) return

    const item = {
      id: research.length + 1,
      ...newResearch,
      dateAdded: new Date().toISOString().split('T')[0],
      tags: newResearch.tags.split(',').map(tag => tag.trim()).filter(tag => tag)
    }

    setResearch([...research, item])
    setNewResearch({
      title: '',
      type: 'Case Law',
      description: '',
      relevance: 'medium',
      notes: '',
      tags: ''
    })
    setShowAddResearch(false)
  }

  const handleAIResearch = async (e) => {
    e.preventDefault()
    if (!aiQuery.trim() || isResearching) return

    setIsResearching(true)
    
    try {
      const results = await aiService.performLegalResearch(
        aiQuery,
        jurisdiction,
        researchType
      )

      // Add AI research results to the research list
      if (results.results && results.results.length > 0) {
        const aiResearchItems = results.results.map((result, index) => ({
          id: research.length + index + 1,
          title: result.title || result.citation || 'AI Research Result',
          type: researchType === 'statutes' ? 'Statute' : 
                researchType === 'cases' ? 'Case Law' : 'Court Rule',
          description: result.summary || result.text || 'AI-generated research result',
          relevance: result.relevance || 'medium',
          notes: `AI Research Query: "${aiQuery}" | Jurisdiction: ${jurisdiction}`,
          dateAdded: new Date().toISOString().split('T')[0],
          tags: [
            'ai-research',
            jurisdiction.toLowerCase(),
            researchType,
            ...aiQuery.toLowerCase().split(' ').slice(0, 3)
          ],
          aiGenerated: true,
          source: result.source || 'Legal Database'
        }))

        setResearch(prev => [...prev, ...aiResearchItems])
      }

      setAiQuery('')
      setShowAIResearch(false)
    } catch (error) {
      console.error('AI Research Error:', error)
      // Could add error handling/notification here
    } finally {
      setIsResearching(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Add Research Buttons */}
      {!showAddResearch && !showAIResearch && (
        <div className="flex justify-end space-x-3">
          {aiEnabled && (
            <button
              onClick={() => setShowAIResearch(true)}
              className="btn-secondary flex items-center"
            >
              <SparklesIcon className="h-4 w-4 mr-2" />
              AI Research
            </button>
          )}
          <button
            onClick={() => setShowAddResearch(true)}
            className="btn-primary flex items-center"
          >
            <PlusIcon className="h-4 w-4 mr-2" />
            Add Research
          </button>
        </div>
      )}

      {/* Add Research Form */}
      {showAddResearch && (
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Add Research Item</h3>
          <form onSubmit={handleAddResearch} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Title</label>
              <input
                type="text"
                className="form-input mt-1"
                value={newResearch.title}
                onChange={(e) => setNewResearch({ ...newResearch, title: e.target.value })}
                placeholder="Enter case name, statute, or article title"
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Type</label>
                <select
                  className="form-input mt-1"
                  value={newResearch.type}
                  onChange={(e) => setNewResearch({ ...newResearch, type: e.target.value })}
                >
                  <option value="Case Law">Case Law</option>
                  <option value="Statute">Statute</option>
                  <option value="Court Rule">Court Rule</option>
                  <option value="Article">Article</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Relevance</label>
                <select
                  className="form-input mt-1"
                  value={newResearch.relevance}
                  onChange={(e) => setNewResearch({ ...newResearch, relevance: e.target.value })}
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Description</label>
              <textarea
                className="form-input mt-1"
                rows={3}
                value={newResearch.description}
                onChange={(e) => setNewResearch({ ...newResearch, description: e.target.value })}
                placeholder="Brief description of the legal authority"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Notes</label>
              <textarea
                className="form-input mt-1"
                rows={2}
                value={newResearch.notes}
                onChange={(e) => setNewResearch({ ...newResearch, notes: e.target.value })}
                placeholder="How this applies to your case"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Tags</label>
              <input
                type="text"
                className="form-input mt-1"
                value={newResearch.tags}
                onChange={(e) => setNewResearch({ ...newResearch, tags: e.target.value })}
                placeholder="Enter tags separated by commas"
              />
            </div>
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setShowAddResearch(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Add Research
              </button>
            </div>
          </form>
        </div>
      )}

      {/* AI Research Form */}
      {showAIResearch && (
        <div className="bg-white shadow rounded-lg p-6 border-l-4 border-purple-400">
          <div className="flex items-center mb-4">
            <SparklesIcon className="h-5 w-5 text-purple-600 mr-2" />
            <h3 className="text-lg font-medium text-gray-900">AI-Powered Legal Research</h3>
            {!aiEnabled && (
              <ExclamationTriangleIcon className="h-4 w-4 text-yellow-500 ml-2" />
            )}
          </div>
          <form onSubmit={handleAIResearch} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Research Query</label>
              <textarea
                className="form-input mt-1"
                rows={3}
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder="e.g., 'Fourth Amendment search and seizure precedents for traffic stops in Florida'"
                required
                disabled={isResearching}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Jurisdiction</label>
                <select
                  className="form-input mt-1"
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  disabled={isResearching}
                >
                  <option value="FL">Florida</option>
                  <option value="US">Federal</option>
                  <option value="CA">California</option>
                  <option value="NY">New York</option>
                  <option value="TX">Texas</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Research Type</label>
                <select
                  className="form-input mt-1"
                  value={researchType}
                  onChange={(e) => setResearchType(e.target.value)}
                  disabled={isResearching}
                >
                  <option value="statutes">Statutes</option>
                  <option value="cases">Case Law</option>
                  <option value="rules">Court Rules</option>
                  <option value="all">All Sources</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setShowAIResearch(false)}
                className="btn-secondary"
                disabled={isResearching}
              >
                Cancel
              </button>
              <button 
                type="submit" 
                className="btn-primary flex items-center"
                disabled={isResearching || !aiQuery.trim()}
              >
                {isResearching ? (
                  <>
                    <SparklesIcon className="h-4 w-4 mr-2 animate-pulse" />
                    Researching...
                  </>
                ) : (
                  <>
                    <SparklesIcon className="h-4 w-4 mr-2" />
                    Research
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar with types */}
        <div className="lg:col-span-1">
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Research Types</h3>
            <nav className="space-y-2">
              {types.map((type) => (
                <button
                  key={type.id}
                  onClick={() => setSelectedType(type.id)}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    selectedType === type.id
                      ? 'bg-primary-100 text-primary-700'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span>{type.name}</span>
                    <span className="text-xs text-gray-500">{type.count}</span>
                  </div>
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Main content */}
        <div className="lg:col-span-3">
          {/* Search Bar */}
          <div className="mb-6">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
              </div>
              <input
                type="text"
                className="form-input pl-10"
                placeholder="Search research..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {/* Research Items */}
          <div className="space-y-4">
            {filteredResearch.map((item) => (
              <div key={item.id} className="bg-white shadow rounded-lg p-6 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center mb-2">
                      {getTypeIcon(item.type)}
                      <h3 className="ml-2 text-lg font-medium text-gray-900">{item.title}</h3>
                      {item.aiGenerated && (
                        <SparklesIcon className="h-4 w-4 ml-2 text-purple-500" />
                      )}
                      <span className={`ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRelevanceColor(item.relevance)}`}>
                        {item.relevance} relevance
                      </span>
                    </div>
                    <div className="mb-2">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                        {item.type}
                      </span>
                      {item.aiGenerated && (
                        <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                          AI Generated
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mb-3">{item.description}</p>
                    {item.notes && (
                      <div className="mb-3 p-3 bg-blue-50 border-l-4 border-blue-200">
                        <p className="text-sm text-blue-800">{item.notes}</p>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <div className="flex flex-wrap gap-1">
                        {item.tags.map((tag, index) => (
                          <span
                            key={index}
                            className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                      <div className="text-xs text-gray-500">
                        Added {new Date(item.dateAdded).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {filteredResearch.length === 0 && (
              <div className="text-center py-12">
                <BookOpenIcon className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">No research found</h3>
                <p className="mt-1 text-sm text-gray-500">
                  {searchTerm ? 'Try different search terms.' : 'Start building your case research library.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default CaseResearch
