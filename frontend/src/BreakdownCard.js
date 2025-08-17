import React from "react";
export default function BreakdownCard({ icon, title, score, details, color }) {
  return (
    <div className="score-card" style={{ borderColor: color, color }}>
      <div style={{ fontSize: 28 }}>{icon}</div>
      <h4 style={{margin: 6}}>{title}</h4>
      <div style={{ fontSize: 22, fontWeight: 700 }}>{score}</div>
      <div style={{ fontSize: 13, color: "#8e8b9d", marginTop: 2 }}>{details}</div>
    </div>
  );
}
