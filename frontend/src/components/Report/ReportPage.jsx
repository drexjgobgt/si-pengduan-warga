import React, { useCallback, useEffect, useState } from "react";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import { complaintAPI, imageUrl } from "../../services/api";
import "../../utils/leafletIcon";
import { categoryLabel, STAGE } from "../../utils/promise";
import { reportPath } from "../../utils/routes";
import { formatDateTime } from "../../utils/helpers";
import { ComplaintInteractions } from "../Complaints/ComplaintInteractions";
import { ComplaintTimeline } from "../Complaints/ComplaintTimeline";
import { StatusUpdate } from "../Complaints/StatusUpdate";
import { TriagePanel } from "../Complaints/TriagePanel";
import { PromiseBar } from "./PromiseBar";

const MAX_POLLS = 30;

export const ReportPage = ({ id, user, isStaff, version, notify, onLogin, onHome, onDisposition, onResolve }) => {
  const [report, setReport] = useState(null);
  const [log, setLog] = useState([]);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(""); // "reopen" atau "archive"
  const [reason, setReason] = useState("");
  const [polls, setPolls] = useState(0);

  const load = useCallback(async () => {
    try {
      const [detail, timeline] = await Promise.all([complaintAPI.getById(id), complaintAPI.getTimeline(id)]);
      setReport(detail.data.data);
      setLog(timeline.data.data);
      setFailure("");
    } catch (err) {
      setFailure(err.response?.status === 404 ? "missing" : "network");
    }
  }, [id]);

  useEffect(() => {
    setReport(null);
    setPolls(0);
    setAsking("");
  }, [id]);

  useEffect(() => {
    load();
  }, [load, version, user?.id]);

  // Kategori diisi di latar setelah laporan terkirim
  const sorting = report && !report.category_name && report.needs_review;
  useEffect(() => {
    if (!sorting || polls >= MAX_POLLS) return undefined;
    const timer = setTimeout(async () => {
      await load();
      setPolls((n) => n + 1);
    }, 3000);
    return () => clearTimeout(timer);
  }, [sorting, polls, load]);

  const act = async (request, done) => {
    setBusy(true);
    try {
      await request();
      if (done) notify(done);
      await load();
      return true;
    } catch (err) {
      notify(err.response?.data?.error || "Belum tersimpan. Periksa koneksi, lalu coba lagi.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    const link = window.location.origin + reportPath(id);
    try {
      await navigator.clipboard.writeText(link);
      notify("Tautan disalin.");
    } catch {
      notify(`Salin tautan ini: ${link}`);
    }
  };

  const confirmAsked = async (e) => {
    e.preventDefault();
    if (asking === "archive") {
      const done = await act(async () => {
        await complaintAPI.archive(id);
        onHome();
      }, "Laporan diarsipkan.");
      return done;
    }
    if (await act(() => complaintAPI.reopen(id, { reason: reason.trim() }), "Laporan dibuka lagi.")) {
      setAsking("");
      setReason("");
    }
    return undefined;
  };

  if (failure === "missing")
    return (
      <section className="one">
        <h1>Laporan nomor {id} tidak ada</h1>
        <p>Periksa lagi nomornya. Laporan yang sudah diarsipkan juga tidak bisa dibuka.</p>
        <div className="nav"><button className="btn" onClick={onHome}>Lihat semua laporan</button></div>
      </section>
    );
  if (failure === "network" && !report)
    return (
      <section className="one">
        <h1>Laporan belum bisa dimuat</h1>
        <p>Periksa koneksi internet Anda.</p>
        <div className="nav"><button className="btn" onClick={load}>Coba lagi</button></div>
      </section>
    );
  if (!report) return <section className="one" aria-busy="true"><p>Memuat laporan nomor {id}...</p></section>;

  const supporters = Number(report.up_vote_count) || 0;
  const finished = report.status === "selesai";
  const canReopen = finished && (report.is_owner || ["admin", "supervisor"].includes(user?.role));

  const steps = log.filter((entry) => entry.note);

  return (
    <article className="wrap report">
      <header className="report-head">
        <span className="plate big">No. {report.id}</span>
        <h1>{report.title}</h1>
        <PromiseBar complaint={report} />
      </header>

      <div className="body">
        <section>
          <p className="words">{report.description}</p>
          {report.image_url && <img className="shot" src={imageUrl(report.image_url)} alt="Foto dari pelapor" />}
          <p className="hint">Dilaporkan {report.user_name || "Warga"}, {formatDateTime(report.created_at)}</p>
        </section>

        {finished && (report.resolution_notes || report.resolution_proof_url) && (
          <section className="solved">
            <h2>Hasil penanganan</h2>
            {report.resolution_notes && <p>{report.resolution_notes}</p>}
            {report.resolution_proof_url && (
              <a className="link" href={report.resolution_proof_url} target="_blank" rel="noreferrer">Lihat foto hasil</a>
            )}
          </section>
        )}

        {isStaff ? (
          <section className="staff" aria-label="Tindakan petugas">
            {report.needs_review && (
              <TriagePanel key={`${id}-${report.auto_category_name}`} complaint={report} onDone={load} />
            )}
            <div className="nav">
              <button type="button" className="btn alt" onClick={() => onDisposition(report)}>Alihkan petugas</button>
              {!finished && <button type="button" className="btn" onClick={() => onResolve(report)}>Selesaikan laporan</button>}
            </div>
            <StatusUpdate
              key={report.status}
              currentStatus={report.status}
              loading={busy}
              onUpdate={(data) => act(() => complaintAPI.updateStatus(id, data), "Status diperbarui.")}
            />
            <ComplaintTimeline key={log.length} complaintId={report.id} isAnonymous={report.is_anonymous} />
            {user?.role === "admin" && asking !== "archive" && (
              <button type="button" className="btn alt justify-self-start" onClick={() => setAsking("archive")}>Arsipkan laporan</button>
            )}
          </section>
        ) : (
          steps.length > 0 && (
            <section>
              <h2>Riwayat penanganan</h2>
              <ol className="log">
                {steps.map((entry) => (
                  <li key={entry.id}>
                    <p>{entry.note}</p>
                    {entry.proof_url && <a className="link" href={entry.proof_url} target="_blank" rel="noreferrer">Lihat foto</a>}
                    <small>
                      {entry.action_type === "created"
                        ? "SIPW"
                        : entry.actor_department_name || (entry.actor_role === "warga" ? entry.actor_name : "Petugas")}
                      , {formatDateTime(entry.created_at)}
                    </small>
                  </li>
                ))}
              </ol>
            </section>
          )
        )}

        {canReopen && asking !== "reopen" && (
          <button type="button" className="btn alt" onClick={() => setAsking("reopen")}>Masih bermasalah, buka lagi</button>
        )}
        {asking && (
          <form className="confirm" onSubmit={confirmAsked}>
            {asking === "archive" ? (
              <p>Laporan ini akan hilang dari daftar dan statistik. Riwayat dan bukti tetap tersimpan di database.</p>
            ) : (
              <>
                <label htmlFor="reason">Apa yang masih bermasalah?</label>
                <textarea id="reason" className="field" rows="3" required value={reason} onChange={(e) => setReason(e.target.value)} />
              </>
            )}
            <div className="nav">
              <button type="button" className="btn alt" onClick={() => setAsking("")}>Batal</button>
              <button className="btn" disabled={busy}>{asking === "archive" ? "Arsipkan" : "Buka lagi"}</button>
            </div>
          </form>
        )}

        <ComplaintInteractions complaint={report} onLogin={onLogin} />
      </div>

      <aside className="side" aria-label="Ringkasan laporan">
        <dl className="facts">
          <div><dt>Status</dt><dd><span className={`stage stage-${report.status}`}>{STAGE[report.status]}</span></dd></div>
          <div><dt>Jenis masalah</dt><dd>{categoryLabel(report.category_name)}</dd></div>
          <div><dt>Penanggung jawab</dt><dd>{report.department_name || "Sedang ditentukan"}</dd></div>
          {report.location_address && <div><dt>Lokasi</dt><dd>{report.location_address}</dd></div>}
        </dl>
        {report.location_lat && report.location_lng && (
          <div className="pick">
            <MapContainer
              key={report.id}
              center={[report.location_lat, report.location_lng]}
              zoom={16}
              style={{ height: "100%" }}
              dragging={false}
              touchZoom={false}
              zoomControl={false}
              scrollWheelZoom={false}
              doubleClickZoom={false}
              keyboard={false}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />
              <Marker position={[report.location_lat, report.location_lng]} interactive={false} />
            </MapContainer>
          </div>
        )}
        {!isStaff && !finished && !report.is_owner && (
          <button
            type="button"
            className="btn wide"
            disabled={busy}
            aria-pressed={Boolean(report.supported)}
            onClick={() => (user ? act(() => complaintAPI.vote(id, "up")) : onLogin())}
          >
            {report.supported ? "Anda mendukung laporan ini" : "Saya juga mengalami ini"}
          </button>
        )}
        <button type="button" className="btn alt wide" onClick={copyLink}>Salin tautan</button>
        {supporters > 0 && <p className="hint">{supporters} warga mendukung laporan ini.</p>}
      </aside>
    </article>
  );
};

export default ReportPage;
