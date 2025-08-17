import React from "react";
export default function Modal({ title, message, onClose }) {
  if (!title) return null;
  return (
    <div className="modal-overlay" onClick={onClose} aria-modal="true" role="dialog" tabIndex={-1}
         style={{
           position: "fixed", inset: 0, background: "rgba(0,0,0,0.72)",
           display: "flex", alignItems: "center", justifyContent: "center", zIndex: 99
         }}>
      <div className="modal-content" style={{
        background: "#fff", borderRadius: 12, padding: 32, minWidth: 300, boxShadow: "0 4px 34px #1e223333"
      }} onClick={e => e.stopPropagation()}>
        <h2 style={{marginBottom: 12}}>{title}</h2>
        <div style={{marginBottom: 18}}>{message}</div>
        <button onClick={onClose} className="btn-score">OK</button>
      </div>
    </div>
  );
}
