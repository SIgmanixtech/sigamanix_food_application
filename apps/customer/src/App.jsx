import React from 'react';
import { Routes, Route, Navigate, useParams } from 'react-router-dom';
import { PLACES } from '@foodhub/data';
import { useToast } from '@foodhub/ui';
import { useStore } from './store.jsx';
import { useLive } from '@foodhub/api';
import { SiteHeader, SiteFooter } from './components.jsx';
import Splash from './pages/Splash.jsx';
import Login from './pages/Login.jsx';
import Home from './pages/Home.jsx';
import Dish from './pages/Dish.jsx';
import Cart from './pages/Cart.jsx';
import Track from './pages/Track.jsx';
import Orders from './pages/Orders.jsx';
import Group from './pages/Group.jsx';
import JoinGroup from './pages/JoinGroup.jsx';
import Meeting from './pages/Meeting.jsx';
import Rewards from './pages/Rewards.jsx';
import Profile from './pages/Profile.jsx';
import Invoice from './pages/Invoice.jsx';
import Help from './pages/Help.jsx';
import Plans from './pages/Plans.jsx';

// /q/:place is what the printed QR stickers open: it remembers the place, then shows the menu.
function QrEntry() {
  const { place } = useParams();
  const { setPlace } = useStore();
  const toast = useToast();
  const p = PLACES.find(x => x.id === place);
  React.useEffect(() => {
    if (p) { setPlace(p); toast(`Ordering for ${p.label} · ${p.where}`); }
    else toast('That QR sticker is not recognised. Pick your place in Profile.', 'bad');
  }, [place]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Navigate to="/home" replace />;
}

export default function App() {
  useLive(); // menu, prices, stock and settings follow the kitchen and the admin portal
  return (
    <div className="phone">
      <SiteHeader />
      <main className="site-main">
      <Routes>
        <Route path="/" element={<Splash />} />
        <Route path="/login" element={<Login />} />
        <Route path="/home" element={<Home />} />
        <Route path="/dish/:id" element={<Dish />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/track/:id" element={<Track />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/invoice/:id" element={<Invoice />} />
        <Route path="/help" element={<Help />} />
        <Route path="/group" element={<Group />} />
        <Route path="/g/:code" element={<JoinGroup />} />
        <Route path="/meeting" element={<Meeting />} />
        <Route path="/rewards" element={<Rewards />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/plans" element={<Plans />} />
        <Route path="/q/:place" element={<QrEntry />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
      </main>
      <SiteFooter />
    </div>
  );
}
