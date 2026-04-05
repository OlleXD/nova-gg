import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { useEffect } from 'react'
import useStore from './store/useStore'
import Layout from './components/Layout'
import AuthModal from './components/AuthModal'
import GameAuthGate from './components/GameAuthGate'
import Lobby from './pages/Lobby'
import Profile from './pages/Profile'
import Vip from './pages/Vip'
import Streak from './pages/Streak'
import Workshop from './pages/Workshop'
import Missions from './pages/Missions'
import Leaderboard from './pages/Leaderboard'
import Events from './pages/Events'
import PvpPlaceholder from './pages/PvpPlaceholder'
import Raffle from './pages/games/Raffle'
import Roulette from './pages/games/Roulette'
import Upgrader from './pages/games/Upgrader'
import Crash from './pages/games/Crash'
import Mines from './pages/games/Mines'
import Dice from './pages/games/Dice'
import Blackjack from './pages/games/Blackjack'
import Plinko from './pages/games/Plinko'
import Baccarat from './pages/games/Baccarat'
import PrincesGamble from './pages/games/PrincesGamble'
import ToastContainer from './components/ui/ToastContainer'

export default function App() {
  const isLoggedIn = useStore((s) => s.isLoggedIn)
  const initializeDailyState = useStore((s) => s.initializeDailyState)

  useEffect(() => {
    if (!isLoggedIn) return
    initializeDailyState()
  }, [isLoggedIn, initializeDailyState])

  return (
    <>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Lobby />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/vip" element={<Vip />} />
            <Route path="/streak" element={<Streak />} />
            <Route path="/workshop" element={<Workshop />} />
            <Route path="/missions" element={<Missions />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/events" element={<Events />} />
            <Route
              path="/pvp/raffle"
              element={
                <GameAuthGate>
                  <Raffle />
                </GameAuthGate>
              }
            />
            <Route path="/pvp/case-battle" element={<PvpPlaceholder />} />
            <Route
              path="/game/roulette"
              element={
                <GameAuthGate>
                  <Roulette />
                </GameAuthGate>
              }
            />
            <Route
              path="/game/upgrader"
              element={
                <GameAuthGate>
                  <Upgrader />
                </GameAuthGate>
              }
            />
            <Route
              path="/game/crash"
              element={
                <GameAuthGate>
                  <Crash />
                </GameAuthGate>
              }
            />
            <Route
              path="/game/mines"
              element={
                <GameAuthGate>
                  <Mines />
                </GameAuthGate>
              }
            />
            <Route
              path="/game/dice"
              element={
                <GameAuthGate>
                  <Dice />
                </GameAuthGate>
              }
            />
            <Route
              path="/game/blackjack"
              element={
                <GameAuthGate>
                  <Blackjack />
                </GameAuthGate>
              }
            />
            <Route
              path="/game/plinko"
              element={
                <GameAuthGate>
                  <Plinko />
                </GameAuthGate>
              }
            />
            <Route
              path="/game/baccarat"
              element={
                <GameAuthGate>
                  <Baccarat />
                </GameAuthGate>
              }
            />
            <Route
              path="/fun/princes-gamble"
              element={
                <GameAuthGate>
                  <PrincesGamble />
                </GameAuthGate>
              }
            />
          </Route>
        </Routes>
        <AuthModal />
      </BrowserRouter>
      <ToastContainer />
    </>
  )
}
