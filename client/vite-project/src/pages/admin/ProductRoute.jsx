import { Navigate } from "react-router-dom";

function ProtectedRoute({ children }) {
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

  if (!token || !user || user.role !== "admin") {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}

export default ProtectedRoute;
