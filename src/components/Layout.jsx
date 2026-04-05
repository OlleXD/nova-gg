import { Outlet } from 'react-router-dom'
import useStore from '../store/useStore'
import Topbar from './Topbar'
import Sidebar from './Sidebar'

export default function Layout() {
  const sandboxMode = useStore((s) => s.sandboxMode)

  return (
    <div className={`layout-root${sandboxMode ? ' layout-root--sandbox' : ''}`}>
      <Topbar />
      {sandboxMode && (
        <div className="sandbox-banner" role="status">
          ⚠ Sandbox mode active — progress is not saved
        </div>
      )}
      <div className="body-wrap">
        <Sidebar />
        <div className="main">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
