import React, { useCallback, useEffect, useState } from "react";
import { complaintAPI } from "../../services/api";
import { formatDateTime } from "../../utils/helpers";
import { useAuth } from "../../hooks/useAuth";

export const ComplaintInteractions = ({ complaint, onLogin }) => {
  const { isAuthenticated, user } = useAuth();
  const [comments, setComments] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(
    () =>
      complaintAPI
        .getComments(complaint.id)
        .then((res) => setComments(res.data.data))
        .catch(() => setError("Komentar belum bisa dimuat.")),
    [complaint.id]
  );

  useEffect(() => {
    load();
  }, [load]);

  const run = async (request) => {
    setError("");
    try {
      await request();
      await load();
      return true;
    } catch (err) {
      setError(err.response?.data?.error || "Belum tersimpan. Coba lagi.");
      return false;
    }
  };

  const send = async (e) => {
    e.preventDefault();
    if (await run(() => complaintAPI.addComment(complaint.id, text.trim()))) setText("");
  };

  return (
    <section className="comments">
      <h2>Komentar{comments.length > 0 && ` (${comments.length})`}</h2>
      {comments.length === 0 && <p className="hint mb-4">Belum ada komentar.</p>}
      <ul>
        {comments.map((c) => (
          <li key={c.id}>
            <b>{c.user_name}</b> <small>{formatDateTime(c.created_at)}</small>
            <p>{c.comment}</p>
            {user && (user.id === c.user_id || user.role === "admin") && (
              <button type="button" className="link" onClick={() => run(() => complaintAPI.deleteComment(complaint.id, c.id))}>
                Hapus komentar
              </button>
            )}
          </li>
        ))}
      </ul>
      {isAuthenticated ? (
        <form onSubmit={send}>
          <label htmlFor="comment">Tulis komentar</label>
          <textarea id="comment" className="field" rows="2" required value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn alt" disabled={!text.trim()}>Kirim komentar</button>
        </form>
      ) : (
        <button type="button" className="btn alt" onClick={onLogin}>Masuk untuk berkomentar</button>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
};

export default ComplaintInteractions;
