import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout, StaffLayout } from './components/Layout'
import { Top } from './pages/Top'
import { Ranking } from './pages/Ranking'
import { Me } from './pages/Me'
import { Rewards } from './pages/Rewards'
import { StaffGuard } from './pages/staff/StaffGuard'
import { DamageInput } from './pages/staff/DamageInput'
import { Records } from './pages/staff/Records'
import { Bosses } from './pages/staff/Bosses'
import { Players } from './pages/staff/Players'
import { isConfigured } from './lib/supabase'

export default function App() {
  if (!isConfigured)
    return (
      <div className="app">
        <main className="main">
          <section className="card">
            <h2>設定が必要です</h2>
            <p>
              <code>.env</code> に <code>VITE_SUPABASE_URL</code> と <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> を設定してください。
            </p>
          </section>
        </main>
      </div>
    )

  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Top />} />
          <Route path="ranking" element={<Ranking />} />
          <Route path="me" element={<Me />} />
          <Route path="rewards" element={<Rewards />} />
        </Route>
        <Route path="staff" element={<StaffLayout />}>
          <Route element={<StaffGuard />}>
            <Route index element={<DamageInput />} />
            <Route path="records" element={<Records />} />
            <Route path="bosses" element={<Bosses />} />
            <Route path="players" element={<Players />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  )
}
