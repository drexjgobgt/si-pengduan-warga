import React, { lazy, useState, useEffect, useCallback } from "react";
import { Header } from "./components/Layout/Header";
import { Footer } from "./components/Layout/Footer";
import { ComplaintList } from "./components/Complaints/ComplaintList";
import { ComplaintFilters } from "./components/Complaints/ComplaintFilters";
import { HomePage } from "./components/Report/HomePage";
import { DispositionModal } from "./components/Complaints/DispositionModal";
import { ResolveModal } from "./components/Complaints/ResolveModal";
import { LoginForm } from "./components/Auth/LoginForm";
import { RegisterForm } from "./components/Auth/RegisterForm";
import ForgotPasswordForm from "./components/Auth/ForgotPasswordForm";
import ResetPasswordForm from "./components/Auth/ResetPasswordForm";
import { Button } from "./components/Common/Button";
import { CitizenChatWidget } from "./components/Chat/CitizenChatWidget";
import { useAuth } from "./hooks/useAuth";
import { complaintAPI, authAPI, statisticsAPI } from "./services/api";
import { useRoute } from "./utils/routes";
import { titleFrom } from "./utils/promise";
import { ArrowLeft } from "lucide-react";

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

  // Reset Password View
  if (currentView === "reset-password") {
    const token =
      new URLSearchParams(window.location.search).get("token");
    return (
      <div className="min-h-screen bg-[#ff6b1a] flex items-center justify-center p-4">
        <ResetPasswordForm
          token={token}
          onBack={() => {
            navigate("auth");
          }}
          onSuccess={() => {
            navigate("auth");
            setAuthMode("login");
          }}
        />
      </div>
    );
  }

  // Forgot Password View
  if (currentView === "forgot-password") {
    return (
      <div className="min-h-screen bg-[#ff6b1a] flex items-center justify-center p-4">
        <ForgotPasswordForm
          onBack={() => {
            navigate("auth");
            setAuthMode("login");
          }}
          onSuccess={() => {
            navigate("auth");
            setAuthMode("login");
          }}
        />
      </div>
    );
  }

  // Auth View
  if (currentView === "auth") {
    return (
      <div className="min-h-screen bg-[#ff6b1a] flex items-center justify-center p-4">
        <div className="bg-white rounded-[22px] p-6 sm:p-8 w-full max-w-md">
          <h1 className="mb-6 text-3xl leading-tight font-black [font-family:Gabarito,sans-serif] text-slate-900">
            {afterLogin?.[0] === "new" ? "Masuk dulu, laporanmu tetap tersimpan" : "Masuk ke SIPW"}
          </h1>

          <div className="flex gap-2 mb-6 p-1 bg-slate-100 rounded-lg">
            <button
              onClick={() => setAuthMode("login")}
              className={`flex-1 min-h-[44px] rounded-md font-semibold text-sm transition-colors ${
                authMode === "login"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Masuk
            </button>
            <button
              onClick={() => setAuthMode("register")}
              className={`flex-1 min-h-[44px] rounded-md font-semibold text-sm transition-colors ${
                authMode === "register"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Daftar Akun
            </button>
          </div>

          {authMode === "login" ? (
            <LoginForm
              onSubmit={handleAuth}
              loading={loading}
              onForgotPassword={() => navigate("forgot-password")}
            />
          ) : (
            <RegisterForm onSubmit={handleAuth} loading={loading} />
          )}

          <button
            onClick={() => navigate("home")}
            className="w-full mt-4 min-h-[44px] text-slate-600 hover:text-slate-800 text-sm flex items-center justify-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke beranda
          </button>
        </div>
        {toast}
      </div>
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
      <div className="regu">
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
      <div className="regu">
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
        <Footer />
        {staffModals}
        {toast}
      </div>
    );
  }

  // Operational & SLA Dashboard View (Admin & Supervisor)
  if (currentView === "operational") {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Header onNavigate={navigate} currentView={currentView} />
        <main className="flex-1 civic-container py-6">
          <OperationalDashboard
            key={reportVersion}
            onSelectComplaint={(c) => openReport(c.id)}
            onOpenDisposition={(c) => {
              setActiveComplaintForAction(c);
              setDispositionModalOpen(true);
            }}
          />
        </main>
        <Footer />
        {staffModals}
        {toast}
      </div>
    );
  }

  // Statistics View
  if (currentView === "stats") {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Header onNavigate={navigate} currentView={currentView} />
        <main className="flex-1 civic-container py-6">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Statistik & Analisis Pelayanan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ringkasan data pengaduan masuk, penyelesaian, dan sebaran kategori
              </p>
            </div>
            <Button
              variant="secondary"
              icon={ArrowLeft}
              onClick={() => navigate("home")}
            >
              Kembali
            </Button>
          </div>

          <div className="space-y-6">
            <StatsDashboard stats={stats} />

            {/* Interactive Line / Curve Chart */}
            <InteractiveTrendChart
              role={user?.role || "warga"}
              scope={user?.role === "petugas" ? "my_tasks" : "all"}
              title="Tren Laporan Masuk & Penyelesaian"
              subtitle="Kurva interaktif dinamis data pengaduan masyarakat berbanding kecepatan penanganan instansi."
            />

            {/* Performance Analytics & Department Comparison */}
            <PerformanceMetricsChart />

            {/* Categorical & Status Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <CategoryChart data={stats?.byCategory} />
              <StatusChart data={stats?.byStatus} />
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Heatmap View
  if (currentView === "heatmap") {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Header onNavigate={navigate} currentView={currentView} />
        <main className="flex-1 civic-container py-6">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Peta Persebaran Titik Masalah
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Visualisasi spasial kepadatan laporan warga di wilayah perkotaan
              </p>
            </div>
            <Button
              variant="secondary"
              icon={ArrowLeft}
              onClick={() => navigate("home")}
            >
              Kembali
            </Button>
          </div>
          <ComplaintHeatmap />
        </main>
        <Footer />
      </div>
    );
  }

  const chat = (
    <CitizenChatWidget
      isAuthenticated={isAuthenticated}
      user={user}
      onOpenLogin={() => requireLogin("home")}
    />
  );

  // Beranda warga
  if (currentView === "home" && !isStaff) {
    return (
      <div className="regu">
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
        <Footer />
        {chat}
        {toast}
      </div>
    );
  }

  // Daftar kerja petugas dan "Tugas Saya"
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header onNavigate={navigate} currentView={currentView} />

      <main className="flex-1 civic-container py-6">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              {currentView === "my_tasks" ? "Tugas & Tanggung Jawab Saya" : "Daftar Laporan Pengaduan"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentView === "my_tasks"
                ? `Laporan yang ditugaskan khusus kepada Anda (${complaints.length} laporan)`
                : `Total ${complaints.length} pengaduan dari seluruh masyarakat`}
            </p>
          </div>

          {currentView === "my_tasks" && (
            <button
              onClick={() => navigate("home")}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 self-start sm:self-auto"
            >
              ← Lihat Semua Laporan Publik
            </button>
          )}

          {isOfficer && currentView === "home" && (
            <button
              onClick={() => navigate("my_tasks")}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 self-start sm:self-auto bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg border border-indigo-200 transition-colors"
            >
              Buka Tugas & Tanggung Jawab Saya →
            </button>
          )}
        </div>

        {currentView === "my_tasks" && (
          <div className="mb-6">
            <InteractiveTrendChart
              role="petugas"
              scope="my_tasks"
              title="Grafik Beban Kerja & Penyelesaian Tugas Anda"
              subtitle="Monitoring kurva penugasan laporan baru dan kecepatan penyelesaian tugas operasional Anda."
            />
          </div>
        )}

        <ComplaintFilters filters={filters} onFilterChange={setFilters} isStaff={isStaff} />

        <ComplaintList
          complaints={complaints}
          loading={loading}
          onComplaintClick={(c) => openReport(c.id)}
        />
      </main>

      <Footer />

      {chat}
      {toast}
    </div>
  );
}

export default App;
