import React, { useEffect, useRef, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import "../../utils/leafletIcon";
import { ImageUpload } from "../Common/ImageUpload";
import { NearbyReports } from "../Complaints/NearbyReports";

const DEFAULT_CENTER = { lat: -6.1751, lng: 106.865 };
const QUESTIONS = ["Ada masalah apa?", "Di mana tempatnya?", "Sudah benar begini?"];

const Picker = ({ point, onPick }) => {
  const map = useMap();
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  useEffect(() => {
    if (point) map.setView(point, Math.max(map.getZoom(), 16));
  }, [map, point]);
  return point ? <Marker position={point} /> : null;
};

export const ReportFlow = ({ draft, onDraft, onSubmit, onOpen, isAuthenticated, sending, sendError }) => {
  const { text, point, address, anonymous, file, step } = draft;
  const [error, setError] = useState("");
  const [locating, setLocating] = useState(false);
  const heading = useRef(null);

  useEffect(() => heading.current?.focus(), [step]);

  const go = (next) => {
    setError("");
    onDraft({ step: next });
  };

  const next = () => {
    if (step === 1 && text.trim().length < 10)
      return setError("Ceritakan sedikit lebih lengkap, minimal 10 huruf.");
    if (step === 2 && !point && address.trim().length < 5)
      return setError("Ketuk peta atau tulis patokannya, supaya petugas tahu harus ke mana.");
    return step === 3 ? onSubmit() : go(step + 1);
  };

  const locate = () => {
    if (!navigator.geolocation) return setError("Perangkat ini tidak bisa membaca lokasi. Ketuk peta saja.");
    setLocating(true);
    setError("");
    return navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        onDraft({ point: { lat: coords.latitude, lng: coords.longitude } });
      },
      () => {
        setLocating(false);
        setError("Lokasi tidak terbaca. Ketuk peta atau tulis patokannya.");
      },
      { timeout: 10000 }
    );
  };

  return (
    <section className="one">
      <div className="steps" role="img" aria-label={`Langkah ${step} dari 3`}>
        {[1, 2, 3].map((i) => <i key={i} className={i <= step ? "on" : ""} />)}
      </div>
      <h1 ref={heading} tabIndex={-1}>{QUESTIONS[step - 1]}</h1>

      {step === 1 && (
        <textarea
          rows="5"
          aria-label="Ceritakan masalahnya"
          placeholder="Misalnya: lampu jalan mati sejak Senin. Anak-anak takut lewat."
          value={text}
          onChange={(e) => onDraft({ text: e.target.value })}
        />
      )}

      {step === 2 && (
        <>
          <button type="button" className="btn alt" onClick={locate} disabled={locating}>
            {locating ? "Membaca lokasi..." : "Pakai lokasiku sekarang"}
          </button>
          <div className="pick">
            <MapContainer center={point || DEFAULT_CENTER} zoom={point ? 16 : 13} style={{ height: "100%" }}>
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />
              <Picker point={point} onPick={(p) => onDraft({ point: p })} />
            </MapContainer>
          </div>
          <p className="hint">{point ? "Titik terpasang. Ketuk peta untuk memindahkan." : "Ketuk peta di tempat masalahnya."}</p>
          <label htmlFor="address">Patokan (boleh dikosongkan kalau titik sudah pas)</label>
          <input
            id="address"
            value={address}
            placeholder="Depan Pos RW 03"
            onChange={(e) => onDraft({ address: e.target.value })}
          />
          {point && <NearbyReports lat={point.lat} lng={point.lng} canSupport={isAuthenticated} onOpen={onOpen} />}
        </>
      )}

      {step === 3 && (
        <>
          <p className="sum">
            {text}
            <strong>{address.trim() || "Titik di peta"}</strong>
          </p>
          <ImageUpload onImageSelected={(f) => onDraft({ file: f })} currentFile={file} />
          <label className="check">
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(e) => onDraft({ anonymous: e.target.checked })}
            />
            Rahasiakan namaku dari publik
          </label>
          {!isAuthenticated && <p className="hint">Kamu akan diminta masuk dulu. Laporan ini tidak hilang.</p>}
        </>
      )}

      {(error || sendError) && <p className="error" role="alert">{error || sendError}</p>}

      <div className="nav">
        {step > 1 && <button type="button" className="btn alt" onClick={() => go(step - 1)}>Kembali</button>}
        <button type="button" className="btn" onClick={next} disabled={sending}>
          {step < 3 ? "Lanjut" : sending ? "Mengirim..." : "Kirim laporan"}
        </button>
      </div>
    </section>
  );
};

export default ReportFlow;
