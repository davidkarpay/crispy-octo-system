import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './stores/authStore'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import Dashboard from './pages/Dashboard'
import CasePage from './pages/CasePage'
import ClientsPage from './pages/ClientsPage'
import HearingsPage from './pages/HearingsPage'
import ResearchPage from './pages/ResearchPage'
import TasksPage from './pages/TasksPage'
import SettingsPage from './pages/SettingsPage'

function App() {
  console.log('App component rendering')
  const { isAuthenticated } = useAuthStore()
  console.log('isAuthenticated:', isAuthenticated)

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/cases/:id" element={<CasePage />} />
        <Route path="/clients" element={<ClientsPage />} />
        <Route path="/hearings" element={<HearingsPage />} />
        <Route path="/research" element={<ResearchPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}

export default App