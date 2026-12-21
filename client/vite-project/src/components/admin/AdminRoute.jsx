import { Navigate } from "react-router-dom";

function AdminRoute({ children }) {
  const token =
    localStorage.getItem("token") || localStorage.getItem("adminToken");
  let user = null;

  try {
    const raw =
      localStorage.getItem("user") || localStorage.getItem("admin");
    if (raw) user = JSON.parse(raw);
  } catch {
    user = null;
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default AdminRoute;
