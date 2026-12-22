import { useCallback, useEffect, useState } from "react";

const PATHS = {
  home: "/",
  new: "/lapor",
  my_tasks: "/tugas",
  operational: "/operasional",
  stats: "/statistik",
  heatmap: "/peta",
  auth: "/masuk",
  "forgot-password": "/lupa-sandi",
  "reset-password": "/reset-password", // dipakai tautan di email reset
};

const read = () => {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const report = path.match(/^\/laporan\/(\d+)$/);
  if (report) return { view: "report", id: report[1] };
  const view = Object.keys(PATHS).find((key) => PATHS[key] === path);
  return { view: view || "home", id: null };
};

export const reportPath = (id) => `/laporan/${id}`;

export const useRoute = () => {
  const [route, setRoute] = useState(read);

  useEffect(() => {
    const sync = () => setRoute(read());
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const navigate = useCallback((view, id) => {
    const path = view === "report" ? reportPath(id) : PATHS[view];
    if (path !== window.location.pathname) window.history.pushState(null, "", path);
    setRoute(read());
    window.scrollTo(0, 0);
  }, []);

  return { ...route, navigate };
};
