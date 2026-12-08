import { NavLink, Outlet } from 'react-router-dom'
import { APP_NAME } from '../config'

export function Layout() {
  return (
    <div className="app">
      <header className="header">
        <NavLink to="/" className="title">
          <span className="wheel" aria-hidden>☸</span> {APP_NAME}
        </NavLink>
      </header>
      <main className="main">
        <Outlet />
      </main>
      <nav className="tabs">
        <NavLink to="/" end>
          <span aria-hidden>🐉</span>ボス
        </NavLink>
        <NavLink to="/ranking">
          <span aria-hidden>👑</span>ランキング
        </NavLink>
        <NavLink to="/me">
          <span aria-hidden>📜</span>マイページ
        </NavLink>
        <NavLink to="/rewards">
          <span aria-hidden>🎁</span>報酬
        </NavLink>
      </nav>
    </div>
  )
}

export function StaffLayout() {
  return (
    <div className="app staff">
      <header className="header">
        <NavLink to="/staff" className="title">
          スタッフ画面
        </NavLink>
        <NavLink to="/" className="header-link">
          お客さん画面へ
        </NavLink>
      </header>
      <nav className="staff-nav">
        <NavLink to="/staff" end>ダメージ入力</NavLink>
        <NavLink to="/staff/records">記録の修正</NavLink>
        <NavLink to="/staff/bosses">ボス設定</NavLink>
        <NavLink to="/staff/players">プレイヤー</NavLink>
      </nav>
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
