import React from "react";
export default function HistoricalChart({ data }) {
  if (!data || data.length === 0) return null;
  const width = 360, height = 140, padding = 30;
  const xScale = index => padding + (index * (width - 2 * padding)) / (data.length - 1);
  const yScale = score => height - padding - (score * (height - 2 * padding)) / 100;
  const pathData = data.map((point, index) =>
    `${index === 0 ? "M" : "L"}${xScale(index)} ${yScale(point.score)}`).join(" ");
  return (
    <svg width={width} height={height} aria-label="Credit score history line chart" role="img">
      <path d={pathData} fill="none" stroke="#3ec6e0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {data.map((point, index) => (
        <circle key={index} cx={xScale(index)} cy={yScale(point.score)} r={4}
          fill="#fff" stroke="#20e7b2" strokeWidth="2" />
      ))}
      {data.map((point, index) => (
        <text key={index} x={xScale(index)} y={height - 8} textAnchor="middle" fill="#bbb" fontSize="10">
          {point.name}
        </text>
      ))}
      {[0, 25, 50, 75, 100].map(val => (
        <text key={val} x={5} y={yScale(val) + 4} fill="#c2d2ff" fontSize="10">{val}</text>
      ))}
    </svg>
  );
}
