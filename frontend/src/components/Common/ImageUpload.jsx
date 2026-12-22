import React, { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

const MAX_MB = 5;

export const ImageUpload = ({ onImageSelected, currentFile = null }) => {
  const input = useRef(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!currentFile) return setPreview(null);
    const url = URL.createObjectURL(currentFile);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [currentFile]);

  const choose = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) return setError(`Foto lebih dari ${MAX_MB} MB. Pilih yang lebih kecil.`);
    setError("");
    onImageSelected(file);
  };

  return (
    <div className="photo">
      {preview ? (
        <>
          <img src={preview} alt="Foto yang akan dikirim" />
          <button type="button" className="btn alt" onClick={() => onImageSelected(null)}>
            <X size={20} aria-hidden="true" /> Hapus foto
          </button>
        </>
      ) : (
        <button type="button" className="btn alt" onClick={() => input.current.click()}>
          <Camera size={20} aria-hidden="true" /> Tambah foto
        </button>
      )}
      <input ref={input} type="file" accept="image/*" onChange={choose} hidden />
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
};

export default ImageUpload;
