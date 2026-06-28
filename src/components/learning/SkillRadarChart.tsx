'use client';

import { useMemo } from 'react';

interface SkillData {
  id: string;
  name: string;
  score: number;
  description: string;
}

interface SkillRadarChartProps {
  skills: SkillData[];
  title?: string;
  subtitle?: string;
}

/**
 * SkillRadarChart - A kid-friendly SVG-based radar chart for visualizing Python skill progress
 *
 * - Pure SVG (no charting libraries)
 * - Responsive via viewBox
 * - Shows a polygon for the skill profile
 * - Renders axis labels and score labels at every vertex
 * - Falls back to a friendly placeholder when no data is available
 */
export function SkillRadarChart({
  skills,
  title = 'Python 技能雷达图',
  subtitle = '你的孩子正在稳步进步',
}: SkillRadarChartProps) {
  // Geometry — fixed viewBox, fluid display via 100% width/height
  const size = 320;
  const center = size / 2;
  const radius = size * 0.35;

  // Normalize input: clamp scores to 0-100 and always keep 6 axes
  const normalizedSkills = useMemo<SkillData[]>(() => {
    return skills.map((skill) => ({
      ...skill,
      score: Math.max(0, Math.min(100, Math.round(skill.score))),
    }));
  }, [skills]);

  const totalScore = useMemo(
    () => normalizedSkills.reduce((sum, skill) => sum + skill.score, 0),
    [normalizedSkills]
  );

  // Generate polygon points (one per skill axis, with score 0 at center)
  const points = useMemo(() => {
    const numSkills = normalizedSkills.length;
    if (numSkills === 0) return [];
    return normalizedSkills.map((skill, i) => {
      const angle = (Math.PI * 2 * i) / numSkills - Math.PI / 2;
      const scoreRatio = skill.score / 100;
      const x = center + radius * scoreRatio * Math.cos(angle);
      const y = center + radius * scoreRatio * Math.sin(angle);
      return { x, y, skill };
    });
  }, [normalizedSkills, center, radius]);

  // Generate grid lines (concentric polygons)
  const gridLines = useMemo(() => {
    const numSkills = normalizedSkills.length;
    if (numSkills === 0) return [];
    const levels = [0.25, 0.5, 0.75, 1];
    return levels.map((level, levelIndex) => {
      const ringPoints = normalizedSkills
        .map((_, i) => {
          const angle = (Math.PI * 2 * i) / numSkills - Math.PI / 2;
          const x = center + radius * level * Math.cos(angle);
          const y = center + radius * level * Math.sin(angle);
          return `${x},${y}`;
        })
        .join(' ');
      return {
        points: ringPoints,
        opacity: 0.2 + levelIndex * 0.15,
        strokeDasharray: levelIndex === 3 ? 'none' : '4,4',
      };
    });
  }, [normalizedSkills, center, radius]);

  // Generate axis lines (one per skill, from center to outer edge)
  const axisLines = useMemo(() => {
    const numSkills = normalizedSkills.length;
    if (numSkills === 0) return [];
    return normalizedSkills.map((_, i) => {
      const angle = (Math.PI * 2 * i) / numSkills - Math.PI / 2;
      const x = center + radius * Math.cos(angle);
      const y = center + radius * Math.sin(angle);
      return { x, y, index: i };
    });
  }, [normalizedSkills, center, radius]);

  // Generate skill labels positioned just outside the outer ring
  const skillLabels = useMemo(() => {
    const numSkills = normalizedSkills.length;
    if (numSkills === 0) return [];
    return normalizedSkills.map((skill, i) => {
      const angle = (Math.PI * 2 * i) / numSkills - Math.PI / 2;
      const labelRadius = radius * 1.15;
      const x = center + labelRadius * Math.cos(angle);
      const y = center + labelRadius * Math.sin(angle);
      return { x, y, skill, angle };
    });
  }, [normalizedSkills, center, radius]);

  // Generate score labels (positioned just inside each vertex for readability)
  const scoreLabels = useMemo(() => {
    const numSkills = normalizedSkills.length;
    if (numSkills === 0) return [];
    return points.map((point, i) => {
      const angle = (Math.PI * 2 * i) / numSkills - Math.PI / 2;
      // For zero-score vertices (point at center), place label above center
      const distance = Math.max(radius * 0.15, point.skill.score / 100 * radius * 0.9);
      const x = center + distance * Math.cos(angle);
      const y = center + distance * Math.sin(angle);
      return { x, y, score: point.skill.score };
    });
  }, [points, center, radius, normalizedSkills.length]);

  // Polygon fill path
  const polygonPath = useMemo(
    () => points.map((p) => `${p.x},${p.y}`).join(' '),
    [points]
  );

  // Empty state — show after all hooks have been declared
  if (totalScore === 0) {
    return (
      <div className="flex flex-col items-center">
        <div className="mb-4 text-center">
          <h3 className="text-kid-lg font-heading font-bold text-gray-950">{title}</h3>
          <p className="text-kid-sm text-gray-600">{subtitle}</p>
        </div>
        <div className="w-full max-w-[320px] rounded-kid-lg border-2 border-dashed border-primary-container bg-primary/5 p-kid-md text-center">
          <div className="mx-auto mb-3 h-16 w-16 rounded-full bg-gray-100" />
          <p className="text-kid-base font-heading font-bold text-gray-700">暂无技能数据</p>
          <p className="mt-1 text-kid-sm text-gray-500">完成课程后，这里会显示孩子的技能掌握情况</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center">
      <div className="mb-4 text-center">
        <h3 className="text-kid-lg font-heading font-bold text-gray-950">{title}</h3>
        <p className="text-kid-sm text-gray-600">{subtitle}</p>
      </div>

      <div className="relative w-full max-w-[360px] rounded-kid-xl bg-white p-4 shadow-kid">
        <svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible"
          role="img"
          aria-label="Python 技能雷达图"
        >
          {/* Background circle */}
          <circle cx={center} cy={center} r={radius} className="fill-primary/5" />

          {/* Grid lines */}
          {gridLines.map((line, i) => (
            <polygon
              key={`grid-${i}`}
              points={line.points}
              fill="none"
              stroke="#6366f1"
              strokeWidth="1"
              opacity={line.opacity}
              strokeDasharray={line.strokeDasharray}
            />
          ))}

          {/* Axis lines */}
          {axisLines.map((axis) => (
            <line
              key={`axis-${axis.index}`}
              x1={center}
              y1={center}
              x2={axis.x}
              y2={axis.y}
              stroke="#6366f1"
              strokeWidth="1"
              opacity="0.3"
            />
          ))}

          {/* Skill polygon fill */}
          <polygon
            points={polygonPath}
            fill="#6366f1"
            fillOpacity="0.3"
            stroke="#6366f1"
            strokeWidth="2"
          />

          {/* Skill vertices */}
          {points.map((point, i) => (
            <circle
              key={`vertex-${i}`}
              cx={point.x}
              cy={point.y}
              r="6"
              fill="#6366f1"
              stroke="white"
              strokeWidth="2"
            />
          ))}

          {/* Skill labels */}
          {skillLabels.map((label, i) => {
            // Adjust text anchor based on angle for clean alignment
            const normalizedAngle = ((label.angle + Math.PI * 2) % (Math.PI * 2));
            const anchor: 'start' | 'middle' | 'end' =
              normalizedAngle > Math.PI * 0.25 && normalizedAngle < Math.PI * 1.25
                ? 'end'
                : normalizedAngle > Math.PI * 0.75 && normalizedAngle < Math.PI * 1.75
                  ? 'middle'
                  : 'start';
            const dy =
              normalizedAngle > 0 && normalizedAngle < Math.PI ? '0.85em' : '0.35em';

            return (
              <text
                key={`label-${i}`}
                x={label.x}
                y={label.y}
                textAnchor={anchor}
                dy={dy}
                className="text-kid-xs font-heading font-bold fill-gray-700"
              >
                {label.skill.name}
              </text>
            );
          })}

          {/* Score labels */}
          {scoreLabels.map((scoreLabel, i) => (
            <text
              key={`score-${i}`}
              x={scoreLabel.x}
              y={scoreLabel.y}
              textAnchor="middle"
              dy="0.35em"
              className="text-kid-xs font-heading font-bold fill-gray-900"
            >
              {scoreLabel.score}%
            </text>
          ))}
        </svg>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        {normalizedSkills.map((skill) => (
          <div
            key={skill.id}
            className="flex items-center gap-2 rounded-kid-md bg-gray-50 px-3 py-1.5"
          >
            <div className="h-3 w-3 rounded-full bg-primary" />
            <span className="text-kid-sm font-heading font-bold text-gray-700">{skill.name}</span>
            <span className="text-kid-sm font-heading font-bold text-primary">{skill.score}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
