import React from 'react';

interface DashboardGridProps {
  leftPanel: React.ReactNode;
  heroPanel: React.ReactNode;
  rightPanel: React.ReactNode;
  metricsRow: React.ReactNode;
  analyticsRow: React.ReactNode;
  bottomRow?: React.ReactNode;
}

/**
 * Three-zone responsive dashboard composition:
 * Desktop (xl): Left (4 cols) | Center Hero (5 cols) | Right Calendar/Activity (3 cols)
 * Tablet (md/lg): Left (6 cols) + Center Hero (6 cols), Right panel below
 * Mobile: Stacked vertically without horizontal overflow
 */
export function DashboardGrid({
  leftPanel,
  heroPanel,
  rightPanel,
  metricsRow,
  analyticsRow,
  bottomRow,
}: DashboardGridProps) {
  return (
    <div className="space-y-6">
      {/* Three-Zone Primary Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12 items-stretch">
        <div className="md:col-span-6 xl:col-span-4">{leftPanel}</div>
        <div className="md:col-span-6 xl:col-span-5">{heroPanel}</div>
        <div className="md:col-span-12 xl:col-span-3">{rightPanel}</div>
      </div>

      {/* Compact Metric Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metricsRow}
      </div>

      {/* Heatmap & Analytics Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {analyticsRow}
      </div>

      {/* Optional Role Detail Row */}
      {bottomRow && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {bottomRow}
        </div>
      )}
    </div>
  );
}
