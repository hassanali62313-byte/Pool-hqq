import React, { useState } from 'react';
import {
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  Footprints,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type { AlertItem, Kid, WeeklyReportDay } from '../types';

interface ReportsViewProps {
  kids: Kid[];
  alerts: AlertItem[];
  weeklyReport: WeeklyReportDay[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({ kids, alerts, weeklyReport }) => {
  const [digestPreviewOpen, setDigestPreviewOpen] = useState(false);

  const totalDistance = kids.reduce((acc, k) => acc + k.distanceKmToday, 0).toFixed(1);
  const totalSteps = kids.reduce((acc, k) => acc + k.stepsToday, 0);
  const maxSteps = Math.max(1, ...weeklyReport.map((d) => d.steps));
  const todayAlerts = alerts.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ks-card p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">
            Daily Summary &amp; Weekly Safety Reports
          </h2>
          <p className="mt-0.5 text-sm text-[#475569]">
            Automatic 8:00 PM daily safety digest covering places visited, school hours, and alert history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDigestPreviewOpen((v) => !v)}
          className="min-h-[46px] rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white hover:bg-[#1D4ED8] transition flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <BellRing className="h-4 w-4" />
          Preview 8:00 PM Daily Push
        </button>
      </div>

      {/* 8 PM Push Notification Preview Card */}
      {digestPreviewOpen && (
        <div className="ks-card border-[#2563EB] bg-[#EFF6FF] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-bold text-[#2563EB]">
              <ShieldCheck className="h-4 w-4" />
              8:00 PM Daily Family Digest Push Notification
            </span>
            <button
              type="button"
              onClick={() => setDigestPreviewOpen(false)}
              className="text-xs font-bold text-[#475569] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <p className="text-sm font-bold text-[#0F172A]">
            All {kids.length} kids checked in safely today — {totalDistance} km walked, {todayAlerts} alerts logged.
          </p>
          <p className="text-xs text-[#475569]">
            {kids.map((k) => `${k.name}: ${k.timeline.map((t) => t.placeName).join(' → ')}`).join(' · ')}
          </p>
        </div>
      )}

      {/* List-Based Kid-by-Kid Daily Summary */}
      <div className="ks-card overflow-hidden">
        <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3 flex items-center justify-between text-xs font-bold text-[#0F172A]">
          <span>Today&apos;s Activity &amp; Route List ({kids.length} Kids)</span>
          <span className="text-[#2563EB]">{totalSteps.toLocaleString()} combined steps</span>
        </div>

        <ul className="divide-y divide-[#DBEAFE] bg-white">
          {kids.map((kid) => (
            <li
              key={kid.id}
              className="px-5 py-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between hover:bg-[#F4F8FF]/60 transition"
            >
              <div className="flex items-start gap-3.5">
                {kid.photoUrl ? (
                  <img
                    src={kid.photoUrl}
                    alt={kid.name}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-2xl border border-[#DBEAFE] object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE] font-bold text-[#2563EB] shrink-0">
                    {kid.name[0]}
                  </div>
                )}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-lg font-bold text-[#0F172A]">{kid.name}</h3>
                    <span className="text-xs text-[#475569]">· {kid.school}</span>
                    <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                  </div>
                  <p className="text-xs text-[#475569] flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                    <span>
                      Places ({kid.zonesVisitedToday}):{' '}
                      {kid.timeline.map((t) => `${t.timeLabel} ${t.placeName}`).join(' · ')}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-6 shrink-0 text-xs font-mono-num">
                <div>
                  <span className="text-[#475569] font-sans flex items-center gap-1">
                    <Footprints className="h-3.5 w-3.5 text-[#2563EB]" /> Steps
                  </span>
                  <p className="font-bold text-sm text-[#0F172A]">{kid.stepsToday.toLocaleString()}</p>
                </div>
                <div>
                  <span className="text-[#475569] font-sans flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#0EA5E9]" /> Distance
                  </span>
                  <p className="font-bold text-sm text-[#2563EB]">{kid.distanceKmToday} km</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* 7-Day Weekly Activity & Zone Time Chart + Table */}
      <div className="ks-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-bold text-[#0F172A] flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[#2563EB]" />
              Weekly Family Movement &amp; Safety Report
            </h3>
            <p className="text-xs text-[#475569] mt-0.5">
              Combined daily steps ({totalSteps.toLocaleString()} today), school &amp; home time, and safety alerts.
            </p>
          </div>
          <span className="font-mono-num text-xs font-bold text-[#2563EB]">
            7-Day Retention Active
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end pt-4 h-52">
          {weeklyReport.map((day) => {
            const pct = Math.max(12, Math.round((day.steps / maxSteps) * 100));
            return (
              <div key={day.day} className="flex flex-col items-center h-full justify-end gap-2">
                <span className="font-mono-num text-[11px] font-bold text-[#0F172A]">
                  {day.distanceKm}km
                </span>
                <div className="w-full max-w-[44px] flex-1 flex items-end bg-[#F4F8FF] rounded-xl border border-[#DBEAFE] p-1">
                  <div
                    className="w-full rounded-lg bg-[#2563EB] transition-all"
                    style={{ height: `${pct}%` }}
                    title={`${day.day}: ${day.steps.toLocaleString()} steps`}
                  />
                </div>
                <span className="text-xs font-bold text-[#475569]">{day.day}</span>
              </div>
            );
          })}
        </div>

        {/* Weekly Breakdown Table */}
        <div className="overflow-x-auto pt-2 border-t border-[#DBEAFE]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[#475569] border-b border-[#DBEAFE]">
                <th className="py-2.5 font-bold">Day</th>
                <th className="py-2.5 font-bold text-right">Distance</th>
                <th className="py-2.5 font-bold text-right">Steps</th>
                <th className="py-2.5 font-bold text-right">At School</th>
                <th className="py-2.5 font-bold text-right">At Home</th>
                <th className="py-2.5 font-bold text-right">Alerts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DBEAFE] font-mono-num">
              {weeklyReport.map((d) => (
                <tr key={d.day} className="hover:bg-[#F4F8FF]">
                  <td className="py-2.5 font-sans font-bold text-[#0F172A]">{d.day}</td>
                  <td className="py-2.5 text-right">{d.distanceKm.toFixed(1)} km</td>
                  <td className="py-2.5 text-right">{d.steps.toLocaleString()}</td>
                  <td className="py-2.5 text-right">{(d.schoolMinutes / 60).toFixed(1)} hrs</td>
                  <td className="py-2.5 text-right">{(d.homeMinutes / 60).toFixed(1)} hrs</td>
                  <td className="py-2.5 text-right font-bold text-[#2563EB]">{d.alertsCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
