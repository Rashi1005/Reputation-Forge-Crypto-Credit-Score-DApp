import React from "react";
export default function RadialScoreGauge({ score }) {
  const radius = 90;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 1000) * circumference;
  const clampedScore = Math.min(1000, Math.max(0, score));
  return (
    <svg width="220" height="220" viewBox="0 0 220 220" role="img" aria-label={`Score gauge showing ${clampedScore}`}>
      <circle cx="110" cy="110" r={radius}
        stroke="#dbeafe" strokeWidth="20" fill="none" opacity="0.33" />
      <circle cx="110" cy="110" r={radius}
        stroke={score >= 750 ? "#20e7b2" : score >= 500 ? "#facc15" : "#f43f5e"}
        strokeWidth="20" fill="none"
        strokeDasharray={circumference}
        strokeDashoffset={circumference - progress}
        strokeLinecap="round"
        style={{ transition: "stroke-dashoffset 1s, stroke 1s" }}
        transform="rotate(-90 110 110)" />
      <text x="110" y="122" textAnchor="middle" fontSize="48" fontWeight="700"
        fill={score >= 750 ? "#20e7b2" : score >= 500 ? "#facc15" : "#f43f5e"}>{clampedScore}</text>
      <text x="110" y="155" textAnchor="middle" fontSize="18" fill="#bbb">Score</text>
    </svg>
  );
}
