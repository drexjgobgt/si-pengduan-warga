import React, { lazy, useState, useEffect, useCallback } from "react";
import { Header } from "./components/Layout/Header";
import { Footer } from "./components/Layout/Footer";
import { ComplaintFilters } from "./components/Complaints/ComplaintFilters";
import { HomePage } from "./components/Report/HomePage";
import { ReportTable } from "./components/Report/ReportTable";
import { DispositionModal } from "./components/Complaints/DispositionModal";
import { ResolveModal } from "./components/Complaints/ResolveModal";
import { LoginForm } from "./components/Auth/LoginForm";
import { RegisterForm } from "./components/Auth/RegisterForm";
import ForgotPasswordForm from "./components/Auth/ForgotPasswordForm";
import ResetPasswordForm from "./components/Auth/ResetPasswordForm";
import { CitizenChatWidget } from "./components/Chat/CitizenChatWidget";
import { useAuth } from "./hooks/useAuth";
import { complaintAPI, authAPI, statisticsAPI } from "./services/api";
import { useRoute } from "./utils/routes";
import { titleFrom } from "./utils/promise";

// Peta dan grafik berat, jadi dimuat saat halamannya dibuka
const ReportPage = lazy(() => import("./components/Report/ReportPage"));
const ReportFlow = lazy(() => import("./components/Report/ReportFlow"));
const OperationalDashboard = lazy(() => import("./components/Complaints/OperationalDashboard"));
const StatsDashboard = lazy(() => import("./components/Statistics/StatsDashboard"));
const CategoryChart = lazy(() => import("./components/Statistics/CategoryChart"));
const StatusChart = lazy(() => import("./components/Statistics/StatusChart"));
const InteractiveTrendChart = lazy(() => import("./components/Statistics/InteractiveTrendChart"));
const PerformanceMetricsChart = lazy(() => import("./components/Statistics/PerformanceMetricsChart"));
const ComplaintHeatmap = lazy(() => import("./components/Maps/ComplaintHeatmap"));

const PageHead = ({ title, note, children }) => (
  <div className="page-head">
    <div>
      <h1>{title}</h1>
      {note && <p className="hint">{note}</p>}
    </div>
    {children}
  </div>
);

const EMPTY_DRAFT = { text: "", point: null, address: "", anonymous: false, file: null, step: 1 };

function App() {
  const { login, logout, isAuthenticated, user } = useAuth();
  const { view: currentView, id: reportId, navigate } = useRoute();
  const [authMode, setAuthMode] = useState("login");

  // Data states
  const [complaints, setComplaints] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({});
  const [reportVersion, setReportVersion] = useState(0); // naik setelah modal petugas menyimpan

  // Laporan yang sedang ditulis bertahan selama warga masuk atau melihat laporan lain
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const updateDraft = useCallback((patch) => setDraft((d) => ({ ...d, ...patch })), []);
  const [sendError, setSendError] = useState("");
  const [afterLogin, setAfterLogin] = useState(null); // [view, id]

  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Disposition & Resolve modal states
  const [dispositionModalOpen, setDispositionModalOpen] = useState(false);
  const [resolveModalOpen, setResolveModalOpen] = useState(false);
  const [activeComplaintForAction, setActiveComplaintForAction] = useState(null);

  const isStaff = isAuthenticated && ["admin", "supervisor", "petugas"].includes(user?.role);
  const isOfficer = isAuthenticated && user?.role === "petugas";

  const fetchComplaints = useCallback(async () => {
    try {
      setLoading(true);
      const params = { ...filters };
      if (currentView === "my_tasks") {
        params.my_tasks = "true";
      }
      const response = await complaintAPI.getAll(params);
      setComplaints(response.data.data || []);
    } catch (error) {
      console.error("Error fetching complaints:", error);
    } finally {
      setLoading(false);
    }
  }, [filters, currentView]);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const response = await statisticsAPI.get();
      setStats(response.data.data);
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentView === "my_tasks" || (currentView === "home" && isStaff)) {
      fetchComplaints();
    } else if (currentView === "stats") {
      fetchStats();
    }
  }, [currentView, fetchComplaints, isStaff]);

  const openReport = (id) => navigate("report", id);

  const requireLogin = (...target) => {
    setAfterLogin(target);
    setAuthMode("login");
    navigate("auth");
  };

  const handleAuth = async (formData) => {
    try {
      setLoading(true);
      const response =
        authMode === "login"
          ? await authAPI.login(formData)
          : await authAPI.register(formData);

      login(response.data.token, response.data.user);
      navigate(...(afterLogin || ["home"]));
      setAfterLogin(null);
    } catch (error) {
      setNotice(error.response?.data?.error || "Terjadi kesalahan saat autentikasi");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateComplaint = async () => {
    if (!isAuthenticated) return requireLogin("new");
    setSendError("");
    setLoading(true);
    try {
      const { data } = await complaintAPI.create({
        title: titleFrom(draft.text),
        description: draft.text.trim(),
        location_address: draft.address.trim() || null,
        location_lat: draft.point?.lat ?? null,
        location_lng: draft.point?.lng ?? null,
        is_anonymous: draft.anonymous,
      });
      const { id } = data.data;
      let photoFailed = false;
      if (draft.file) {
        const form = new FormData();
        form.append("image", draft.file);
        // Laporan sudah tersimpan; foto yang gagal tidak boleh membuat warga mengirim dua kali
        photoFailed = await complaintAPI.uploadImage(id, form).then(() => false, () => true);
      }
      setDraft(EMPTY_DRAFT);
      setNotice(`Laporan terkirim. Nomornya ${id}.${photoFailed ? " Fotonya belum terunggah." : ""}`);
      openReport(id);
    } catch (error) {
      if ([401, 403].includes(error.response?.status)) {
        logout();
        return requireLogin("new");
      }
      setSendError(error.response?.data?.error || "Laporan belum terkirim. Periksa koneksi, lalu coba lagi.");
    } finally {
      setLoading(false);
    }
    return undefined;
  };

  const toast = (
    <div className={`toast ${notice ? "on" : ""}`} role="status">{notice}</div>
  );

  // Halaman tanpa menu: masuk, daftar, dan pemulihan kata sandi
  const entry = (content) => (
    <div className="entry">
      <main className="entry-form">
        <button type="button" onClick={() => navigate("home")} aria-label="SIPW, ke beranda" className="flex items-center gap-3 min-h-[44px]">
          <span className="plate text-[17px]">SIPW</span>
          <span className="text-[15px] font-semibold">Pengaduan Warga</span>
        </button>
        {content}
      </main>
      <img className="entry-photo" src="/foto/jalan-kampung.webp" alt="" />
      {toast}
    </div>
  );
  const backToLogin = () => {
    setAuthMode("login");
    navigate("auth");
  };

  if (currentView === "reset-password") {
    const token = new URLSearchParams(window.location.search).get("token");
    return entry(<ResetPasswordForm token={token} onBack={backToLogin} onSuccess={backToLogin} />);
  }
  if (currentView === "forgot-password") {
    return entry(<ForgotPasswordForm onBack={backToLogin} onSuccess={backToLogin} />);
  }
  if (currentView === "auth") {
    return entry(
      <>
        <h1>{afterLogin?.[0] === "new" ? "Masuk untuk mengirim laporan" : "Masuk ke akun Anda"}</h1>
        {afterLogin?.[0] === "new" && <p>Laporan yang sudah Anda tulis tetap tersimpan.</p>}
        <div className="tabs">
          <button type="button" aria-pressed={authMode === "login"} onClick={() => setAuthMode("login")}>Masuk</button>
          <button type="button" aria-pressed={authMode === "register"} onClick={() => setAuthMode("register")}>Daftar</button>
        </div>
        {authMode === "login" ? (
          <LoginForm onSubmit={handleAuth} loading={loading} onForgotPassword={() => navigate("forgot-password")} />
        ) : (
          <RegisterForm onSubmit={handleAuth} loading={loading} />
        )}
      </>
    );
  }

  const staffModals = (
    <>
      {dispositionModalOpen && activeComplaintForAction && (
        <DispositionModal
          isOpen
          onClose={() => {
            setDispositionModalOpen(false);
            setActiveComplaintForAction(null);
          }}
          complaint={activeComplaintForAction}
          onSuccess={() => setReportVersion((v) => v + 1)}
        />
      )}
      {resolveModalOpen && activeComplaintForAction && (
        <ResolveModal
          isOpen
          onClose={() => {
            setResolveModalOpen(false);
            setActiveComplaintForAction(null);
          }}
          complaint={activeComplaintForAction}
          onSuccess={() => setReportVersion((v) => v + 1)}
        />
      )}
    </>
  );

  // Tulis laporan
  if (currentView === "new") {
    return (
      <div className="site">
        <Header onNavigate={navigate} currentView={currentView} />
        <main>
          <ReportFlow
            draft={draft}
            onDraft={updateDraft}
            onSubmit={handleCreateComplaint}
            onOpen={openReport}
            isAuthenticated={isAuthenticated}
            sending={loading}
            sendError={sendError}
          />
        </main>
        {toast}
      </div>
    );
  }

  // Halaman satu laporan, bisa dibagikan lewat /laporan/<nomor>
  if (currentView === "report") {
    return (
      <div className="site">
        <Header onNavigate={navigate} currentView={currentView} />
        <main>
          <ReportPage
            key={reportId}
            id={reportId}
            user={user}
            isStaff={isStaff}
            version={reportVersion}
            notify={setNotice}
            onLogin={() => requireLogin("report", reportId)}
            onHome={() => navigate("home")}
            onDisposition={(c) => {
              setActiveComplaintForAction(c);
              setDispositionModalOpen(true);
            }}
            onResolve={(c) => {
              setActiveComplaintForAction(c);
              setResolveModalOpen(true);
            }}
          />
        </main>
        <Footer onNavigate={navigate} />
        {staffModals}
        {toast}
      </div>
    );
  }

  // Operational & SLA Dashboard View (Admin & Supervisor)
  if (currentView === "operational") {
    return (
      <div className="site">
        <Header onNavigate={navigate} currentView={currentView} />
        <main className="wrap page">
          <OperationalDashboard
            key={reportVersion}
            onSelectComplaint={(c) => openReport(c.id)}
            onOpenDisposition={(c) => {
              setActiveComplaintForAction(c);
              setDispositionModalOpen(true);
            }}
          />
        </main>
        <Footer onNavigate={navigate} />
        {staffModals}
        {toast}
      </div>
    );
  }

  // Statistics View
  if (currentView === "stats") {
    return (
      <div className="site">
        <Header onNavigate={navigate} currentView={currentView} />
        <main className="wrap page">
          <PageHead title="Statistik layanan" note="Jumlah laporan, penyelesaian, dan ketepatan waktu tiap dinas." />

          <StatsDashboard stats={stats} />
          <div className="panels">
            <InteractiveTrendChart
              role={user?.role || "warga"}
              scope={user?.role === "petugas" ? "my_tasks" : "all"}
              title="Laporan masuk dan selesai"
              subtitle={user?.role === "petugas" ? "Hanya laporan yang ditugaskan kepada Anda." : "Jumlah laporan menurut tanggal."}
            />
            <PerformanceMetricsChart />
            <div className="pair">
              <CategoryChart data={stats?.byCategory} />
              <StatusChart data={stats?.byStatus} />
            </div>
          </div>
        </main>
        <Footer onNavigate={navigate} />
      </div>
    );
  }

  // Heatmap View
  if (currentView === "heatmap") {
    return (
      <div className="site">
        <Header onNavigate={navigate} currentView={currentView} />
        <main className="wrap page">
          <PageHead title="Peta sebaran laporan" note="Makin pekat warnanya, makin banyak laporan di sekitar titik itu." />
          <ComplaintHeatmap />
        </main>
        <Footer onNavigate={navigate} />
      </div>
    );
  }

  const chat = (
    <CitizenChatWidget
      onOpenLogin={() => requireLogin("home")}
    />
  );

  // Beranda warga
  if (currentView === "home" && !isStaff) {
    return (
      <div className="site">
        <Header onNavigate={navigate} currentView={currentView} />
        <main>
          <HomePage
            draft={draft}
            onDraft={updateDraft}
            onStart={() => {
              updateDraft({ step: draft.text.trim().length >= 10 ? 2 : 1 });
              navigate("new");
            }}
            onOpen={openReport}
          />
        </main>
        <Footer onNavigate={navigate} />
        {chat}
        {toast}
      </div>
    );
  }

  // Daftar kerja petugas dan "Tugas Saya"
  return (
    <div className="site">
      <Header onNavigate={navigate} currentView={currentView} />

      <main className="wrap page">
        <PageHead
          title={currentView === "my_tasks" ? "Tugas saya" : "Semua laporan"}
          note={
            currentView === "my_tasks"
              ? `${complaints.length} laporan ditugaskan kepada Anda.`
              : `${complaints.length} laporan ditampilkan.`
          }
        >
          {isOfficer && currentView === "home" && (
            <button type="button" onClick={() => navigate("my_tasks")} className="btn alt">Lihat tugas saya</button>
          )}
        </PageHead>

        <ComplaintFilters filters={filters} onFilterChange={setFilters} isStaff={isStaff} />

        {complaints.length > 0 ? (
          <ReportTable staff items={complaints} onOpen={openReport} busy={loading} />
        ) : (
          <div className="empty"><p>{loading ? "Memuat laporan..." : "Tidak ada laporan yang cocok dengan saringan ini."}</p></div>
        )}

        {currentView === "my_tasks" && (
          <div className="panels">
            <InteractiveTrendChart
              role="petugas"
              scope="my_tasks"
              title="Beban kerja Anda"
              subtitle="Tugas yang masuk dan yang sudah Anda selesaikan."
            />
          </div>
        )}
      </main>

      <Footer onNavigate={navigate} />

      {chat}
      {toast}
    </div>
  );
}

export default App;
