import { Navigate, Route, Routes } from 'react-router-dom';
import Login from './components/Login.jsx';
import Inbox from './components/Inbox.jsx';
import { useAuth } from './context/AuthContext.jsx';

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen">Opening your team inbox…</div>;
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/*" element={user ? <Inbox /> : <Navigate to="/login" replace />} />
    </Routes>
  );
}
