/**
 * Composant racine de l'application
 * Définit toutes les routes (joueur et administrateur)
 */

import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Register from './pages/Register';
import Game from './pages/Game';
import Result from './pages/Result';
import Ranking from './pages/Ranking';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import AdminSessions from './pages/AdminSessions';
import AdminLevels from './pages/AdminLevels';
import AdminResults from './pages/AdminResults';

function App() {
  return (
    <div className="app">
      <Routes>
        {/* Routes joueur */}
        <Route path="/" element={<Home />} />
        <Route path="/inscription" element={<Register />} />
        <Route path="/jeu" element={<Game />} />
        <Route path="/resultat" element={<Result />} />
        <Route path="/classement" element={<Ranking />} />

        {/* Routes administrateur */}
        <Route path="/admin" element={<AdminLogin />} />
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/sessions" element={<AdminSessions />} />
        <Route path="/admin/niveaux/:sessionId" element={<AdminLevels />} />
        <Route path="/admin/resultats/:sessionId" element={<AdminResults />} />
      </Routes>
    </div>
  );
}

export default App;
