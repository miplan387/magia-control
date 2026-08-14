import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginForm from './components/LoginForm';
import Dashboard from './Dashboard';

function App() {
  const handleLoginSuccess = (token: string) => {
    console.log('¡Login exitoso! Token recibido:', token);
    window.location.href = '/dashboard';
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LoginForm onSuccess={handleLoginSuccess} />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;