import { useState } from 'react'
import { 
  FolderIcon, 
  DocumentTextIcon, 
  PhotoIcon, 
  VideoCameraIcon,
  ArrowUpTrayIcon,
  MagnifyingGlassIcon
} from '@heroicons/react/24/outline'

function CaseFiles({ caseId }) {
  const [files, setFiles] = useState([
    {
      id: 1,
      name: 'Police_Report_Initial.pdf',
      type: 'pdf',
      size: '2.4 MB',
      category: 'Police Reports',
      uploadDate: '2024-07-20',
      uploadedBy: 'You'
    },
    {
      id: 2,
      name: 'Arrest_Photos.zip',
      type: 'zip',
      size: '15.7 MB',
      category: 'Evidence',
      uploadDate: '2024-07-20',
      uploadedBy: 'Paralegal'
    },
    {
      id: 3,
      name: 'Client_Interview_Notes.docx',
      type: 'docx',
      size: '127 KB',
      category: 'Client Documents',
      uploadDate: '2024-07-21',
      uploadedBy: 'You'
    },
    {
      id: 4,
      name: 'Body_Camera_Footage.mp4',
      type: 'mp4',
      size: '234 MB',
      category: 'Evidence',
      uploadDate: '2024-07-22',
      uploadedBy: 'Paralegal'
    }
  ])

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [dragOver, setDragOver] = useState(false)

  const categories = [
    { id: 'all', name: 'All Files', count: files.length },
    { id: 'Police Reports', name: 'Police Reports', count: files.filter(f => f.category === 'Police Reports').length },
    { id: 'Evidence', name: 'Evidence', count: files.filter(f => f.category === 'Evidence').length },
    { id: 'Client Documents', name: 'Client Documents', count: files.filter(f => f.category === 'Client Documents').length },
    { id: 'Court Filings', name: 'Court Filings', count: files.filter(f => f.category === 'Court Filings').length }
  ]

  const filteredFiles = files.filter(file => {
    const matchesSearch = searchTerm === '' || 
      file.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      file.category.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesCategory = selectedCategory === 'all' || file.category === selectedCategory
    
    return matchesSearch && matchesCategory
  })

  const getFileIcon = (type) => {
    switch (type.toLowerCase()) {
      case 'pdf':
        return <DocumentTextIcon className="h-8 w-8 text-red-500" />
      case 'docx':
      case 'doc':
        return <DocumentTextIcon className="h-8 w-8 text-blue-500" />
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'gif':
        return <PhotoIcon className="h-8 w-8 text-green-500" />
      case 'mp4':
      case 'avi':
      case 'mov':
        return <VideoCameraIcon className="h-8 w-8 text-purple-500" />
      default:
        return <DocumentTextIcon className="h-8 w-8 text-gray-500" />
    }
  }

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setDragOver(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setDragOver(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    // Handle file drop logic here
    console.log('Files dropped:', e.dataTransfer.files)
  }

  const handleFileUpload = (e) => {
    // Handle file upload logic here
    console.log('Files selected:', e.target.files)
  }

  return (
    <div className="space-y-6">
      {/* File Upload Area */}
      <div 
        className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
          dragOver ? 'border-primary-500 bg-primary-50' : 'border-gray-300'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <ArrowUpTrayIcon className="mx-auto h-12 w-12 text-gray-400" />
        <p className="mt-2 text-sm text-gray-600">
          Drag and drop files here, or{' '}
          <label className="text-primary-600 hover:text-primary-700 cursor-pointer">
            browse
            <input
              type="file"
              className="hidden"
              multiple
              onChange={handleFileUpload}
            />
          </label>
        </p>
        <p className="text-xs text-gray-500">
          PDF, DOC, JPG, PNG, MP4 up to 100MB
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar with categories */}
        <div className="lg:col-span-1">
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Categories</h3>
            <nav className="space-y-2">
              {categories.map((category) => (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    selectedCategory === category.id
                      ? 'bg-primary-100 text-primary-700'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span>{category.name}</span>
                    <span className="text-xs text-gray-500">{category.count}</span>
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
                placeholder="Search files..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {/* Files Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredFiles.map((file) => (
              <div key={file.id} className="bg-white shadow rounded-lg p-4 hover:shadow-md transition-shadow">
                <div className="flex items-center space-x-3">
                  <div className="flex-shrink-0">
                    {getFileIcon(file.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {file.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {file.size}
                    </p>
                  </div>
                </div>
                
                <div className="mt-3">
                  <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800">
                    {file.category}
                  </span>
                </div>
                
                <div className="mt-3 text-xs text-gray-500">
                  <p>Uploaded {new Date(file.uploadDate).toLocaleDateString()}</p>
                  <p>by {file.uploadedBy}</p>
                </div>
                
                <div className="mt-3 flex space-x-2">
                  <button className="text-xs text-primary-600 hover:text-primary-700">
                    View
                  </button>
                  <button className="text-xs text-primary-600 hover:text-primary-700">
                    Download
                  </button>
                  <button className="text-xs text-red-600 hover:text-red-700">
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          {filteredFiles.length === 0 && (
            <div className="text-center py-12">
              <FolderIcon className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">No files found</h3>
              <p className="mt-1 text-sm text-gray-500">
                {searchTerm ? 'Try different search terms.' : 'Upload your first file to get started.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default CaseFiles
