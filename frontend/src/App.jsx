import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import TicketsPage from './pages/TicketsPage';
import CreateTicketPage from './pages/CreateTicketPage';
import TicketDetailsPage from './pages/TicketDetailsPage';
import AiAssistantPage from './pages/AiAssistantPage';
import UsersManagementPage from './pages/UsersManagementPage';
import KnowledgeBasePage from './pages/KnowledgeBasePage';

function ProtectedPage({ allowedRoles, children }) {
  return (
    <ProtectedRoute allowedRoles={allowedRoles}>
      <Layout>{children}</Layout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedPage>
                <DashboardPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/tickets"
            element={
              <ProtectedPage>
                <TicketsPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/tickets/new"
            element={
              <ProtectedPage>
                <CreateTicketPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/tickets/:id"
            element={
              <ProtectedPage>
                <TicketDetailsPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/ai-assistant"
            element={
              <ProtectedPage>
                <AiAssistantPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedPage allowedRoles={['admin']}>
                <UsersManagementPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/admin/knowledge-base"
            element={
              <ProtectedPage allowedRoles={['admin']}>
                <KnowledgeBasePage />
              </ProtectedPage>
            }
          />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
