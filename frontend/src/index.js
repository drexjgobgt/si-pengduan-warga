import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import "./site.css";
import "leaflet/dist/leaflet.css";
import App from "./App";
import { AuthProvider } from "./context/authContext";

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <AuthProvider>
      <Suspense fallback={<p role="status" style={{ padding: 24 }}>Memuat...</p>}>
        <App />
      </Suspense>
    </AuthProvider>
  </React.StrictMode>
);
