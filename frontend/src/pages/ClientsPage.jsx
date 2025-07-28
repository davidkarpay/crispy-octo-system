import { useState, useRef } from 'react'
import { useQuery } from 'react-query'
import { 
  UserGroupIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  EnvelopeIcon,
  PhoneIcon,
  ArrowUpTrayIcon,
  DocumentArrowDownIcon,
  XMarkIcon
} from '@heroicons/react/24/outline'
import api from '../services/api'

function ClientsPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [uploadFile, setUploadFile] = useState(null)
  const [uploadProgress, setUploadProgress] = useState(null)
  const [uploadResults, setUploadResults] = useState(null)
  const fileInputRef = useRef(null)

  // Mock data for now - replace with actual API call
  const clients = [
    {
      id: 1,
      name: 'John Smith',
      email: 'john.smith@email.com',
      phone: '(555) 123-4567',
      activeCases: 2,
      lastContact: '2024-07-20'
    },
    {
      id: 2,
      name: 'Sarah Johnson',
      email: 'sarah.johnson@email.com',
      phone: '(555) 987-6543',
      activeCases: 1,
      lastContact: '2024-07-18'
    }
  ]

  const filteredClients = clients.filter(client =>
    client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.email.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleFileSelect = (e) => {
    const file = e.target.files[0]
    if (file && file.type === 'text/csv') {
      setUploadFile(file)
    } else {
      alert('Please select a CSV file')
    }
  }

  const handleUpload = async () => {
    if (!uploadFile) return

    setUploadProgress('Uploading...')
    setUploadResults(null)

    const formData = new FormData()
    formData.append('file', uploadFile)

    try {
      const response = await api.post('/clients/bulk-upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })

      setUploadResults(response.data)
      setUploadProgress(null)
      
      // Refresh clients list if successful
      if (response.data.successful > 0) {
        // In real app, trigger a refetch of clients
        window.location.reload()
      }
    } catch (error) {
      setUploadProgress(null)
      alert('Upload failed: ' + (error.response?.data?.error || error.message))
    }
  }

  const downloadTemplate = async () => {
    try {
      const response = await api.get('/clients/csv-template', {
        responseType: 'blob'
      })
      
      // Create blob and download
      const blob = new Blob([response.data], { type: 'text/csv' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'client_import_template.csv'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
    } catch (error) {
      alert('Failed to download template: ' + (error.response?.data?.error || error.message))
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900 flex items-center">
            <UserGroupIcon className="h-8 w-8 mr-3 text-primary-600" />
            Clients
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            Manage your client relationships and contact information.
          </p>
        </div>
        <div className="mt-4 sm:mt-0 sm:ml-16 sm:flex-none space-x-3">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setShowUploadModal(true)}
          >
            <ArrowUpTrayIcon className="h-4 w-4 mr-2" />
            Bulk Upload
          </button>
          <button
            type="button"
            className="btn-primary"
          >
            <PlusIcon className="h-4 w-4 mr-2" />
            Add Client
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="mt-6">
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="text"
            className="form-input pl-10"
            placeholder="Search clients..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Clients List */}
      <div className="mt-8 bg-white shadow overflow-hidden sm:rounded-md">
        <ul className="divide-y divide-gray-200">
          {filteredClients.map((client) => (
            <li key={client.id}>
              <div className="px-4 py-4 sm:px-6 hover:bg-gray-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <div className="h-10 w-10 bg-primary-100 rounded-full flex items-center justify-center">
                        <span className="text-primary-600 font-medium text-sm">
                          {client.name.split(' ').map(n => n[0]).join('')}
                        </span>
                      </div>
                    </div>
                    <div className="ml-4">
                      <div className="flex items-center">
                        <div className="text-sm font-medium text-gray-900">
                          {client.name}
                        </div>
                        <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          {client.activeCases} active case{client.activeCases !== 1 ? 's' : ''}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                        <div className="flex items-center">
                          <EnvelopeIcon className="h-4 w-4 mr-1" />
                          {client.email}
                        </div>
                        <div className="flex items-center">
                          <PhoneIcon className="h-4 w-4 mr-1" />
                          {client.phone}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-500">
                      Last contact: {new Date(client.lastContact).toLocaleDateString()}
                    </div>
                    <div className="mt-1">
                      <button className="text-primary-600 hover:text-primary-900 text-sm font-medium">
                        View Details
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {filteredClients.length === 0 && (
          <div className="text-center py-12">
            <UserGroupIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No clients found</h3>
            <p className="mt-1 text-sm text-gray-500">
              {searchTerm ? 'Try adjusting your search terms.' : 'Get started by adding your first client.'}
            </p>
            {!searchTerm && (
              <div className="mt-6">
                <button
                  type="button"
                  className="btn-primary"
                >
                  <PlusIcon className="h-4 w-4 mr-2" />
                  Add Client
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* CSV Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Bulk Upload Clients</h3>
              <button
                onClick={() => {
                  setShowUploadModal(false)
                  setUploadFile(null)
                  setUploadResults(null)
                  setUploadProgress(null)
                }}
                className="text-gray-400 hover:text-gray-500"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            {/* Instructions */}
            <div className="mb-6 bg-blue-50 p-4 rounded-md">
              <h4 className="text-sm font-medium text-blue-900 mb-2">Instructions:</h4>
              <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                <li>Download the CSV template below</li>
                <li>Fill in client information (First Name and Last Name are required)</li>
                <li>Save the file as CSV format</li>
                <li>Upload the file using the form below</li>
              </ol>
              <button
                onClick={downloadTemplate}
                className="mt-3 inline-flex items-center text-sm text-blue-600 hover:text-blue-500"
              >
                <DocumentArrowDownIcon className="h-4 w-4 mr-1" />
                Download CSV Template
              </button>
            </div>

            {/* File Upload */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select CSV File
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="block w-full text-sm text-gray-900 border border-gray-300 rounded-lg cursor-pointer bg-gray-50 focus:outline-none"
              />
              {uploadFile && (
                <p className="mt-2 text-sm text-gray-600">
                  Selected: {uploadFile.name}
                </p>
              )}
            </div>

            {/* Upload Progress */}
            {uploadProgress && (
              <div className="mb-4 text-center">
                <p className="text-sm text-gray-600">{uploadProgress}</p>
              </div>
            )}

            {/* Upload Results */}
            {uploadResults && (
              <div className="mb-6">
                <h4 className="text-sm font-medium text-gray-900 mb-2">Upload Results:</h4>
                <div className="bg-gray-50 p-3 rounded-md space-y-2">
                  <p className="text-sm">
                    <span className="font-medium">Total Records:</span> {uploadResults.total}
                  </p>
                  <p className="text-sm">
                    <span className="font-medium text-green-600">Successful:</span> {uploadResults.successful}
                  </p>
                  <p className="text-sm">
                    <span className="font-medium text-red-600">Failed:</span> {uploadResults.failed}
                  </p>
                </div>

                {uploadResults.errors && uploadResults.errors.length > 0 && (
                  <div className="mt-4">
                    <h5 className="text-sm font-medium text-red-900 mb-2">Errors:</h5>
                    <div className="max-h-40 overflow-y-auto bg-red-50 p-3 rounded-md">
                      {uploadResults.errors.map((error, index) => (
                        <div key={index} className="text-sm text-red-700 mb-1">
                          Row {error.row}: {error.error}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => {
                  setShowUploadModal(false)
                  setUploadFile(null)
                  setUploadResults(null)
                  setUploadProgress(null)
                }}
                className="btn-secondary"
              >
                Close
              </button>
              <button
                onClick={handleUpload}
                disabled={!uploadFile || uploadProgress}
                className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Upload Clients
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ClientsPage
