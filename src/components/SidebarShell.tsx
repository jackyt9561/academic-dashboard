import { useRef, useState } from 'react';
import type React from 'react';
import {
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Download,
  FileDown,
  Globe,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import type { NavTab, SemesterTerm } from '../types';
import { useLanguage } from '../i18n/LanguageContext';

export type SyncStatus = 'loading' | 'signed_out' | 'synced' | 'saving' | 'error';

export interface AccountSummary {
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface SidebarNavItem {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  count?: number;
}

export interface SidebarShellProps {
  studentName: string;
  semesters: SemesterTerm[];
  activeSemesterId: string;
  navItems: SidebarNavItem[];
  activeTab: NavTab;
  collapsed: boolean;
  theme: 'light' | 'dark';
  isExportingPdf: boolean;
  account: AccountSummary | null;
  syncStatus: SyncStatus;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onToggleCollapsed: () => void;
  onSetCollapsed: (collapsed: boolean) => void;
  onSelectTab: (tab: NavTab) => void;
  onSwitchSemester: (semesterId: string) => void;
  onPromptRenameSemester: () => void;
  onPromptNewSemester: () => void;
  onAddSubject: () => void;
  onAddAssignment: () => void;
  onAddExam: () => void;
  onAddActivity: () => void;
  onOpenWeightsManager: () => void;
  onExportIcs: () => void;
  onExportPdf: () => void;
  onQuickExportJson: () => void;
  onOpenSettings: () => void;
  onToggleTheme: () => void;
}

const SIDEBAR_WIDTH = 248;
const COLLAPSED_PILL_LEFT_PX = 10;
const DRAG_THRESHOLD_PX = 5;
const DRAG_SNAP_DELTA_PX = 24;

interface DragSession {
  pointerId: number;
  startX: number;
  startOpenPx: number;
  hasDragged: boolean;
  lastOpenPx: number;
}

export function SidebarShell({
  studentName,
  semesters,
  activeSemesterId,
  navItems,
  activeTab,
  collapsed,
  theme,
  isExportingPdf,
  account,
  syncStatus,
  onSignInGoogle,
  onSignOutGoogle,
  onToggleCollapsed,
  onSetCollapsed,
  onSelectTab,
  onSwitchSemester,
  onPromptRenameSemester,
  onPromptNewSemester,
  onAddSubject,
  onAddAssignment,
  onAddExam,
  onAddActivity,
  onOpenWeightsManager,
  onExportIcs,
  onExportPdf,
  onQuickExportJson,
  onOpenSettings,
  onToggleTheme,
}: SidebarShellProps) {
  const { t, toggleLang } = useLanguage();
  const [dragOpenPx, setDragOpenPx] = useState<number | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const suppressClickRef = useRef(false);

  const isDragging = dragOpenPx !== null;
  const dragProgress = isDragging ? dragOpenPx / SIDEBAR_WIDTH : collapsed ? 0 : 1;

  const handlePillPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    const startOpenPx = collapsed ? 0 : SIDEBAR_WIDTH;
    dragSessionRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startOpenPx,
      hasDragged: false,
      lastOpenPx: startOpenPx,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }
  };

  const handlePillPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) {
      return;
    }
    const deltaX = e.clientX - session.startX;
    if (!session.hasDragged && Math.abs(deltaX) < DRAG_THRESHOLD_PX) {
      return;
    }
    session.hasDragged = true;
    const clampedOpenPx = Math.max(
      0,
      Math.min(SIDEBAR_WIDTH, session.startOpenPx + deltaX),
    );
    session.lastOpenPx = clampedOpenPx;
    setDragOpenPx(clampedOpenPx);
  };

  const handlePillPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) {
      return;
    }
    dragSessionRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (session.hasDragged) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);

      const deltaX = e.clientX - session.startX;
      if (session.startOpenPx > 0) {
        const shouldCollapse =
          deltaX <= -DRAG_SNAP_DELTA_PX || session.lastOpenPx < SIDEBAR_WIDTH * 0.72;
        onSetCollapsed(shouldCollapse);
      } else {
        const shouldExpand =
          deltaX >= DRAG_SNAP_DELTA_PX || session.lastOpenPx > SIDEBAR_WIDTH * 0.28;
        onSetCollapsed(!shouldExpand);
      }
      setDragOpenPx(null);
    }
  };

  const handlePillPointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) {
      return;
    }
    dragSessionRef.current = null;
    setDragOpenPx(null);
  };

  const handlePillClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      return;
    }
    onToggleCollapsed();
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${!collapsed ? 'visible' : ''} ${isDragging ? 'dragging' : ''}`}
        data-pdf-hide="true"
        aria-hidden="true"
        style={
          isDragging
            ? {
                opacity: dragProgress,
                pointerEvents: dragProgress > 0.05 ? 'auto' : 'none',
              }
            : undefined
        }
        onClick={() => onSetCollapsed(true)}
      />

      <div
        className={`sidebar-rail ${collapsed ? 'collapsed' : ''} ${isDragging ? 'dragging' : ''}`}
        data-pdf-hide="true"
        style={isDragging ? { width: `${dragOpenPx}px` } : undefined}
      >
        <aside
          id="workspace-sidebar"
          className={`sidebar ${collapsed ? 'collapsed' : ''} ${isDragging ? 'dragging' : ''}`}
          aria-label={t.sidebar.navAria}
          aria-hidden={collapsed && !isDragging}
          inert={collapsed && !isDragging ? true : undefined}
          style={
            isDragging
              ? { transform: `translateX(${dragOpenPx - SIDEBAR_WIDTH}px)` }
              : undefined
          }
        >
          <div className="workspace-brand">
            <div className="brand-mark" aria-hidden="true">
              <BookOpen size={16} strokeWidth={2.1} />
            </div>
            <div className="brand-meta">
              <div className="brand-title">{studentName}</div>
              <div className="semester-switcher-inline">
                <select
                  id="sidebar-semester-select"
                  aria-label={t.sidebar.activeSemesterAria}
                  className="semester-select-compact"
                  value={activeSemesterId}
                  onChange={(e) => onSwitchSemester(e.target.value)}
                >
                  {semesters.map((sem) => (
                    <option key={sem.id} value={sem.id}>
                      {sem.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  id="btn-sidebar-rename-semester"
                  className="semester-add-mini"
                  title={t.sidebar.renameSemesterTitle}
                  aria-label={t.sidebar.renameSemesterTitle}
                  onClick={() => {
                    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                      onSetCollapsed(true);
                    }
                    onPromptRenameSemester();
                  }}
                >
                  <Pencil size={10} />
                </button>
                <button
                  type="button"
                  id="btn-sidebar-new-semester"
                  className="semester-add-mini"
                  title={t.sidebar.addSemesterTitle}
                  aria-label={t.sidebar.addSemesterTitle}
                  onClick={() => {
                    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                      onSetCollapsed(true);
                    }
                    onPromptNewSemester();
                  }}
                >
                  <Plus size={11} />
                </button>
              </div>
            </div>
          </div>

          <div className="sidebar-section-label">{t.sidebar.workspaceViews}</div>
          <nav className="nav-list">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  id={`nav-${item.id}`}
                  className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => {
                    onSelectTab(item.id);
                    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                      onSetCollapsed(true);
                    }
                  }}
                >
                  <span className="nav-item-left">
                    <Icon size={15} />
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span className="nav-count">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="sidebar-section-label" style={{ marginTop: 10 }}>
            {t.sidebar.quickActions}
          </div>
          <div className="nav-list">
            <button
              type="button"
              className="nav-item"
              id="sidebar-add-subject"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                  onSetCollapsed(true);
                }
                onAddSubject();
              }}
            >
              <span className="nav-item-left">
                <Plus size={14} />
                <span>{t.sidebar.addSubject}</span>
              </span>
            </button>
            <button
              type="button"
              className="nav-item"
              id="sidebar-add-assignment"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                  onSetCollapsed(true);
                }
                onAddAssignment();
              }}
            >
              <span className="nav-item-left">
                <Plus size={14} />
                <span>{t.sidebar.addAssignment}</span>
              </span>
            </button>
            <button
              type="button"
              className="nav-item"
              id="sidebar-add-exam"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                  onSetCollapsed(true);
                }
                onAddExam();
              }}
            >
              <span className="nav-item-left">
                <Plus size={14} />
                <span>{t.sidebar.addExam}</span>
              </span>
            </button>
            <button
              type="button"
              className="nav-item"
              id="sidebar-add-activity"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                  onSetCollapsed(true);
                }
                onAddActivity();
              }}
            >
              <span className="nav-item-left">
                <Plus size={14} />
                <span>{t.sidebar.addActivity}</span>
              </span>
            </button>
            <button
              type="button"
              className="nav-item"
              id="sidebar-edit-weights"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                  onSetCollapsed(true);
                }
                onOpenWeightsManager();
              }}
            >
              <span className="nav-item-left">
                <SlidersHorizontal size={14} />
                <span>{t.sidebar.editWeights}</span>
              </span>
            </button>
          </div>

          <div className="sidebar-footer">
            <div className="account-sync-card" id="sidebar-account-card">
              {account ? (
                <>
                  <div className="account-user-row">
                    <span className="account-avatar" aria-hidden="true">
                      {account.photoURL ? (
                        <img
                          src={account.photoURL}
                          alt=""
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        (account.displayName || account.email || 'U')
                          .charAt(0)
                          .toUpperCase()
                      )}
                    </span>
                    <div className="account-user-meta">
                      <div className="account-user-name">
                        {account.displayName || t.sidebar.googleAccountFallback}
                      </div>
                      <div className="account-user-sub">
                        {account.email || t.sidebar.signedInFallback}
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                    }}
                  >
                    <span
                      className={`sync-pill ${
                        syncStatus === 'saving'
                          ? 'saving'
                          : syncStatus === 'synced'
                            ? 'synced'
                            : ''
                      }`}
                    >
                      {syncStatus === 'saving' ? (
                        <RefreshCw size={11} />
                      ) : (
                        <CheckCircle2 size={11} />
                      )}
                      <span>
                        {syncStatus === 'saving'
                          ? t.sidebar.syncSaving
                          : syncStatus === 'error'
                            ? t.sidebar.syncError
                            : t.sidebar.syncSynced}
                      </span>
                    </span>
                    <button
                      type="button"
                      id="btn-sidebar-google-signout"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '3px 7px', fontSize: 11.5 }}
                      onClick={onSignOutGoogle}
                    >
                      <LogOut size={12} /> {t.sidebar.signOut}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div
                    style={{
                      fontSize: 11.5,
                      color: 'var(--text-secondary)',
                      lineHeight: 1.35,
                    }}
                  >
                    {t.sidebar.syncPrompt}
                  </div>
                  <button
                    type="button"
                    id="btn-sidebar-google-signin"
                    className="btn btn-sm btn-primary"
                    style={{ width: '100%', justifyContent: 'center' }}
                    onClick={onSignInGoogle}
                  >
                    <LogIn size={13} /> {t.sidebar.signInGoogle}
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              className="nav-item"
              id="btn-sidebar-export-ics"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                  onSetCollapsed(true);
                }
                onExportIcs();
              }}
            >
              <span className="nav-item-left">
                <CalendarPlus size={14} />
                <span>{t.sidebar.exportIcs}</span>
              </span>
            </button>
            <button
              type="button"
              className="nav-item"
              id="btn-export-pdf"
              disabled={isExportingPdf}
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                  onSetCollapsed(true);
                }
                onExportPdf();
              }}
            >
              <span className="nav-item-left">
                <FileDown size={14} />
                <span>
                  {isExportingPdf ? t.sidebar.exportingPdf : t.sidebar.exportPdf}
                </span>
              </span>
            </button>
            <button
              type="button"
              className="nav-item"
              id="btn-quick-export"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                  onSetCollapsed(true);
                }
                onQuickExportJson();
              }}
            >
              <span className="nav-item-left">
                <Download size={14} />
                <span>{t.sidebar.exportJson}</span>
              </span>
            </button>
            <button
              type="button"
              className="nav-item"
              id="btn-open-settings"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                  onSetCollapsed(true);
                }
                onOpenSettings();
              }}
            >
              <span className="nav-item-left">
                <Settings size={14} />
                <span>{t.sidebar.settings}</span>
              </span>
            </button>
            <button
              type="button"
              className="nav-item"
              id="btn-toggle-language"
              onClick={toggleLang}
              aria-label={t.header.toggleLangAria}
            >
              <span className="nav-item-left">
                <Globe size={14} />
                <span>{t.languageSwitchLabel}</span>
              </span>
            </button>
            <button
              type="button"
              className="nav-item"
              id="btn-toggle-theme"
              onClick={onToggleTheme}
            >
              <span className="nav-item-left">
                {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
                <span>
                  {theme === 'light' ? t.sidebar.darkMode : t.sidebar.lightMode}
                </span>
              </span>
            </button>
          </div>
        </aside>
      </div>

      <button
        type="button"
        id="btn-toggle-sidebar"
        data-pdf-hide="true"
        className={`sidebar-pill-toggle ${collapsed ? 'collapsed' : ''} ${isDragging ? 'dragging' : ''}`}
        aria-label={collapsed ? t.sidebar.expandAria : t.sidebar.minimizeAria}
        aria-expanded={!collapsed}
        aria-controls="workspace-sidebar"
        title={collapsed ? t.sidebar.expandTitle : t.sidebar.minimizeTitle}
        style={
          isDragging
            ? {
                left: `${COLLAPSED_PILL_LEFT_PX + dragProgress * (SIDEBAR_WIDTH - COLLAPSED_PILL_LEFT_PX)}px`,
                transform: `translateX(${-50 * dragProgress}%)`,
              }
            : undefined
        }
        onPointerDown={handlePillPointerDown}
        onPointerMove={handlePillPointerMove}
        onPointerUp={handlePillPointerUp}
        onPointerCancel={handlePillPointerCancel}
        onClick={handlePillClick}
      >
        <Menu size={15} />
      </button>
    </>
  );
}
