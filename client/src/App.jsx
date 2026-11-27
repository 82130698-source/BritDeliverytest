import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './AppContext.jsx';
import { CustomerShell } from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Home from './pages/Home.jsx';
import Stores from './pages/Stores.jsx';
import Shop from './pages/Shop.jsx';
import Assistant from './pages/Assistant.jsx';
import Cart from './pages/Cart.jsx';
import Orders from './pages/Orders.jsx';
import Driver from './pages/Driver.jsx';
import Admin from './pages/Admin.jsx';
import { homeFor } from './routes.js';

// Only lets the right role in; others are sent to login or their own page.
function Guard({ role, children }) {
  const { user } = useApp();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  return children ?? <Outlet />;
}

export default function App() {
  const location = useLocation();
  return (
    <div className="page-transition" key={location.pathname}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Guard role="customer"><CustomerShell /></Guard>}>
          <Route path="/" element={<Home />} />
          <Route path="/stores" element={<Stores />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/orders" element={<Orders />} />
        </Route>
        <Route path="/driver" element={<Guard role="driver"><Driver /></Guard>} />
        <Route path="/admin" element={<Guard role="admin"><Admin /></Guard>} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </div>
  );
}
