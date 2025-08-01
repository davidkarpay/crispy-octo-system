import { useState, useEffect } from 'react'
import { Calendar, Clock, User, MapPin, Phone, Search, Plus, Filter } from 'lucide-react'
import api from '../services/api'

function JailVisitsPage() {
  const [visits, setVisits] = useState([])
  const [inmates, setInmates] = useState([])
  const [loading, setLoading] = useState(false)
  const [showAddVisit, setShowAddVisit] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [newVisit, setNewVisit] = useState({
    inmateId: '',
    visitDate: '',
    visitTime: '',
    visitors: '',
    notes: '',
    facility: ''
  })

  useEffect(() => {
    fetchVisits()
    fetchInmates()
  }, [])

  const fetchVisits = async () => {
    try {
      const response = await api.get('/jail-visits')
      setVisits(response.data)
    } catch (error) {
      console.error('Error fetching visits:', error)
    }
  }

  const fetchInmates = async () => {
    try {
      const response = await api.get('/jail-visits/inmates')
      setInmates(response.data)
    } catch (error) {
      console.error('Error fetching inmates:', error)
    }
  }

  const handleAddVisit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/jail-visits', newVisit)
      await fetchVisits()
      setShowAddVisit(false)
      setNewVisit({
        inmateId: '',
        visitDate: '',
        visitTime: '',
        visitors: '',
        notes: '',
        facility: ''
      })
    } catch (error) {
      console.error('Error adding visit:', error)
    } finally {
      setLoading(false)
    }
  }

  const cancelVisit = async (visitId) => {
    if (!window.confirm('Are you sure you want to cancel this visit?')) return

    try {
      await api.put(`/jail-visits/${visitId}/cancel`)
      await fetchVisits()
    } catch (error) {
      console.error('Error canceling visit:', error)
    }
  }

  const filteredVisits = visits
    .filter(visit => {
      if (filterStatus !== 'all' && visit.status !== filterStatus) return false
      if (!searchTerm) return true
      
      const searchLower = searchTerm.toLowerCase()
      return (
        visit.inmateName?.toLowerCase().includes(searchLower) ||
        visit.bookingNumber?.toLowerCase().includes(searchLower) ||
        visit.visitors?.toLowerCase().includes(searchLower) ||
        visit.facility?.toLowerCase().includes(searchLower)
      )
    })
    .sort((a, b) => new Date(b.visitDate) - new Date(a.visitDate))

  const getStatusColor = (status) => {
    switch (status) {
      case 'scheduled':
        return 'bg-blue-100 text-blue-800'
      case 'completed':
        return 'bg-green-100 text-green-800'
      case 'cancelled':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Jail Visit Logger</h1>
        <button
          onClick={() => setShowAddVisit(true)}
          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>Schedule Visit</span>
        </button>
      </div>

      {/* Search and Filter Bar */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by inmate name, booking number, visitor, or facility..."
              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex items-center space-x-2">
            <Filter className="h-5 w-5 text-gray-400" />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Status</option>
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* Add Visit Modal */}
      {showAddVisit && (
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h2 className="text-lg font-semibold mb-4">Schedule Jail Visit</h2>
            <form onSubmit={handleAddVisit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Inmate
                </label>
                <select
                  value={newVisit.inmateId}
                  onChange={(e) => setNewVisit({ ...newVisit, inmateId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Select Inmate</option>
                  {inmates.map(inmate => (
                    <option key={inmate.id} value={inmate.id}>
                      {inmate.name} - {inmate.bookingNumber}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Visit Date
                </label>
                <input
                  type="date"
                  value={newVisit.visitDate}
                  onChange={(e) => setNewVisit({ ...newVisit, visitDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Visit Time
                </label>
                <input
                  type="time"
                  value={newVisit.visitTime}
                  onChange={(e) => setNewVisit({ ...newVisit, visitTime: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Facility
                </label>
                <select
                  value={newVisit.facility}
                  onChange={(e) => setNewVisit({ ...newVisit, facility: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Select Facility</option>
                  <option value="Metro West Detention Center">Metro West Detention Center</option>
                  <option value="Turner Guilford Knight Correctional Center">Turner Guilford Knight Correctional Center</option>
                  <option value="Pre-Trial Detention Center">Pre-Trial Detention Center</option>
                  <option value="Women's Detention Center">Women's Detention Center</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Visitors
                </label>
                <input
                  type="text"
                  value={newVisit.visitors}
                  onChange={(e) => setNewVisit({ ...newVisit, visitors: e.target.value })}
                  placeholder="Names of visitors (comma separated)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notes
                </label>
                <textarea
                  value={newVisit.notes}
                  onChange={(e) => setNewVisit({ ...newVisit, notes: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Any special instructions or notes..."
                />
              </div>
              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowAddVisit(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  {loading ? 'Scheduling...' : 'Schedule Visit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Visits List */}
      <div className="space-y-4">
        {filteredVisits.map(visit => (
          <div key={visit.id} className="bg-white rounded-lg shadow p-6">
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <div className="flex items-center space-x-4 mb-2">
                  <h3 className="text-lg font-semibold">{visit.inmateName}</h3>
                  <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(visit.status)}`}>
                    {visit.status}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <User className="h-4 w-4" />
                      <span>Booking #: {visit.bookingNumber}</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Calendar className="h-4 w-4" />
                      <span>{new Date(visit.visitDate).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Clock className="h-4 w-4" />
                      <span>{visit.visitTime}</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <MapPin className="h-4 w-4" />
                      <span>{visit.facility}</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <User className="h-4 w-4" />
                      <span>Visitors: {visit.visitors}</span>
                    </div>
                    {visit.phoneNumber && (
                      <div className="flex items-center space-x-2">
                        <Phone className="h-4 w-4" />
                        <span>{visit.phoneNumber}</span>
                      </div>
                    )}
                  </div>
                </div>
                {visit.notes && (
                  <div className="mt-3 p-3 bg-gray-50 rounded text-sm text-gray-700">
                    {visit.notes}
                  </div>
                )}
              </div>
              {visit.status === 'scheduled' && (
                <button
                  onClick={() => cancelVisit(visit.id)}
                  className="ml-4 px-3 py-1 text-sm text-red-600 hover:bg-red-50 rounded transition-colors"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        ))}
        {filteredVisits.length === 0 && (
          <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
            No visits found. Schedule a new visit to get started.
          </div>
        )}
      </div>
    </div>
  )
}

export default JailVisitsPage