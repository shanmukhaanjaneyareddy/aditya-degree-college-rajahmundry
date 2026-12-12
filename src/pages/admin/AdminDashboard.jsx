import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Video,
  Users,
  Code2,
  Calendar,
  Sparkles,
  FolderKanban,
  Award,
  LogOut,
  ExternalLink,
  HardDrive,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchCloudinaryStorageUsage,
  formatStorageSize,
  onCloudinaryUsageChanged,
} from '../../config/cloudinary';
import ManageDroneAndHome from './ManageDroneAndHome';
import ManageManagement from './ManageManagement';
import ManageDevelopmentTeam from './ManageDevelopmentTeam';
import ManageAcademicYears from './ManageAcademicYears';
import ManageFoldersAndMedia from './ManageFoldersAndMedia';
import ManagePlacements from './ManagePlacements';

const TABS = [
  { id: 'home', label: 'Home & Drone Video', icon: Video },
  { id: 'management', label: 'Management Team', icon: Users },
  { id: 'development_team', label: 'Development Team', icon: Code2 },
  { id: 'academic_years', label: 'Academic Years', icon: Calendar },
  { id: 'activities', label: 'Activities Folders', icon: Sparkles },
  { id: 'project_expos', label: 'Project Expo', icon: FolderKanban },
  { id: 'placements', label: 'Placements & Top 10', icon: Award },
];

export default function AdminDashboard() {
  const { logoutAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState('home');
  const [storageStats, setStorageStats] = useState(null);
  const [sessionDeltaBytes, setSessionDeltaBytes] = useState(0);
  const [storageError, setStorageError] = useState('');
  const lastFetchedUsedRef = useRef(null);

  const loadStorageStats = useCallback(async () => {
    try {
      const stats = await fetchCloudinaryStorageUsage();
      setStorageStats(stats);
      setStorageError('');

      // Once Cloudinary's usage counter reflects new bytes, clear pending session delta
      if (
        lastFetchedUsedRef.current !== null &&
        stats.usedBytes > lastFetchedUsedRef.current
      ) {
        setSessionDeltaBytes(0);
      }
      lastFetchedUsedRef.current = stats.usedBytes;
    } catch (err) {
      setStorageError(err?.message || 'Unable to fetch storage.');
    }
  }, []);

  useEffect(() => {
    loadStorageStats();
  }, [loadStorageStats]);

  useEffect(() => {
    loadStorageStats();
  }, [activeTab, loadStorageStats]);

  useEffect(() => {
    return onCloudinaryUsageChanged((deltaBytes) => {
      if (deltaBytes > 0) {
        setSessionDeltaBytes((prev) => prev + deltaBytes);
      }
      loadStorageStats();
    });
  }, [loadStorageStats]);

  const effectiveUsedBytes = storageStats
    ? storageStats.usedBytes + sessionDeltaBytes
    : sessionDeltaBytes > 0
    ? sessionDeltaBytes
    : null;

  const effectiveRemainingBytes =
    storageStats && storageStats.limitBytes !== null && effectiveUsedBytes !== null
      ? Math.max(0, storageStats.limitBytes - effectiveUsedBytes)
      : null;

  const usedLabel =
    effectiveUsedBytes !== null ? formatStorageSize(effectiveUsedBytes) : '—';
  const leftLabel =
    effectiveRemainingBytes !== null
      ? formatStorageSize(effectiveRemainingBytes)
      : storageStats && typeof storageStats.creditsRemaining === 'number'
      ? `${storageStats.creditsRemaining} Cr`
      : '—';

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Top Admin Header */}
      <header className="bg-aditya-navy text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-extrabold text-amber-400 tracking-wide">
              ADITYA ADMIN PORTAL
            </span>
          </div>

          <div
            title={storageError || undefined}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-semibold"
          >
            <HardDrive className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            {effectiveUsedBytes === null && !storageError ? (
              <span className="text-slate-200">Cloudinary: Loading...</span>
            ) : effectiveUsedBytes === null && storageError ? (
              <span className="text-amber-200">Cloudinary: Check API Keys</span>
            ) : (
              <span className="text-white whitespace-nowrap">
                Used: <strong className="text-amber-300">{usedLabel}</strong>
                <span className="mx-1.5 text-slate-400">|</span>
                Left: <strong className="text-emerald-300">{leftLabel}</strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold"
            >
              <span>View Public Site</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            <button
              type="button"
              onClick={logoutAdmin}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Admin Navigation Tabs */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-2 overflow-x-auto py-3">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-aditya-navy text-amber-400 shadow'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Panel Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'home' && <ManageDroneAndHome />}
        {activeTab === 'management' && <ManageManagement />}
        {activeTab === 'development_team' && <ManageDevelopmentTeam />}
        {activeTab === 'academic_years' && <ManageAcademicYears />}
        {activeTab === 'activities' && (
          <ManageFoldersAndMedia
            key="admin_activities"
            section="activities"
            sectionLabel="Activities"
          />
        )}
        {activeTab === 'project_expos' && (
          <ManageFoldersAndMedia
            key="admin_expos"
            section="project_expos"
            sectionLabel="Project Expo"
          />
        )}
        {activeTab === 'placements' && <ManagePlacements />}
      </main>
    </div>
  );
}