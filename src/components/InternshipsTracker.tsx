import React, { useState } from 'react';
import {
  Briefcase,
  ExternalLink,
  Kanban,
  Pencil,
  Plus,
  Table as TableIcon,
  Trash2,
} from 'lucide-react';
import type { InternshipApplication, InternshipStage } from '../types';
import { formatShortDate } from '../utils/academicMath';
import { useIsMobile } from '../utils/useIsMobile';
import { useLanguage } from '../i18n/LanguageContext';
import { formatInternshipStage } from '../i18n/translations';

interface InternshipsTrackerProps {
  internships: InternshipApplication[];
  onAddInternship: (defaultStage?: InternshipStage) => void;
  onEditInternship: (item: InternshipApplication) => void;
  onUpdateStage: (id: string, stage: InternshipStage) => void;
  onDeleteInternship: (id: string) => void;
}

const PIPELINE_STAGES: InternshipStage[] = [
  'Saved',
  'Applied',
  'OA',
  'Interview',
  'Offer',
];
const ALL_STAGES: InternshipStage[] = [...PIPELINE_STAGES, 'Archived'];

export const InternshipsTracker: React.FC<InternshipsTrackerProps> = ({
  internships,
  onAddInternship,
  onEditInternship,
  onUpdateStage,
  onDeleteInternship,
}) => {
  const { lang, t } = useLanguage();
  const isMobile = useIsMobile();
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [mobileStageFilter, setMobileStageFilter] = useState<'ALL' | InternshipStage>(
    'ALL',
  );
  const [search, setSearch] = useState('');

  const filtered = internships.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return `${item.company} ${item.role} ${item.location} ${item.notes || ''}`
      .toLowerCase()
      .includes(q);
  });

  const mobileItems = filtered.filter((item) =>
    mobileStageFilter === 'ALL' ? item.stage !== 'Archived' : item.stage === mobileStageFilter,
  );

  return (
    <section className="section-block" id="internships-tracker-section">
      <div className="section-header">
        <div className="section-title-group">
          <Briefcase size={18} />
          <h2 className="section-title">
            {isMobile ? t.internships.titleMobile : t.internships.titleDesktop}
          </h2>
          <span className="badge badge-mono tag-ochre">
            {t.internships.trackedCount(internships.length)}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {!isMobile && (
            <>
              <input
                type="search"
                id="internship-search-input"
                className="input-control"
                placeholder={t.internships.searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: 190 }}
              />

              <div
                className="segmented-tabs"
                role="tablist"
                aria-label={t.internships.viewAria}
              >
                <button
                  type="button"
                  id="internships-view-kanban"
                  className={`segmented-tab ${viewMode === 'kanban' ? 'active' : ''}`}
                  onClick={() => setViewMode('kanban')}
                >
                  <span
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    <Kanban size={12} /> {t.internships.kanban}
                  </span>
                </button>
                <button
                  type="button"
                  id="internships-view-table"
                  className={`segmented-tab ${viewMode === 'table' ? 'active' : ''}`}
                  onClick={() => setViewMode('table')}
                >
                  <span
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    <TableIcon size={12} /> {t.internships.table}
                  </span>
                </button>
              </div>
            </>
          )}

          <button
            type="button"
            className="btn btn-sm btn-primary"
            id="btn-add-internship"
            onClick={() =>
              onAddInternship(
                mobileStageFilter === 'ALL' ? 'Saved' : mobileStageFilter,
              )
            }
          >
            <Plus size={13} /> {t.internships.addBtn}
          </button>
        </div>
      </div>

      {isMobile ? (
        <div className="mobile-section-body">
          <input
            type="search"
            id="internship-search-input"
            className="input-control"
            placeholder={t.internships.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div
            className="mobile-pill-scroll"
            role="tablist"
            aria-label={t.internships.stageFilterAria}
          >
            <button
              type="button"
              className={`mobile-filter-chip ${mobileStageFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setMobileStageFilter('ALL')}
            >
              {t.internships.activeStagePill(
                filtered.filter((i) => i.stage !== 'Archived').length,
              )}
            </button>
            {ALL_STAGES.map((stage) => {
              const count = filtered.filter((i) => i.stage === stage).length;
              return (
                <button
                  key={stage}
                  type="button"
                  className={`mobile-filter-chip ${mobileStageFilter === stage ? 'active' : ''}`}
                  onClick={() => setMobileStageFilter(stage)}
                >
                  {formatInternshipStage(stage, lang, true)} ({count})
                </button>
              );
            })}
          </div>

          {mobileItems.length === 0 ? (
            <div className="db-container empty-state">
              {t.internships.emptyMobile}
            </div>
          ) : (
            <div className="mobile-cards-list">
              {mobileItems.map((item) => (
                <article key={item.id} className="mobile-record-card">
                  <div className="mobile-record-top">
                    <span className={`badge status-${item.stage}`}>
                      {formatInternshipStage(item.stage, lang)}
                    </span>

                    <div className="row-actions-compact">
                      {item.link && (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-ghost btn-sm icon-only-btn"
                          title={t.internships.openPostingTitle}
                        >
                          <ExternalLink size={14} />
                        </a>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm icon-only-btn"
                        aria-label={t.internships.editAria(item.company)}
                        onClick={() => onEditInternship(item)}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm icon-only-btn"
                        aria-label={t.internships.deleteAria(item.company)}
                        onClick={() => onDeleteInternship(item.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="mobile-record-title">{item.company}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                      {item.role}
                    </div>
                  </div>

                  <div className="mobile-record-sub">
                    <span>{item.location}</span>
                    <span>·</span>
                    <span>
                      {t.internships.duePrefix(formatShortDate(item.deadline, lang))}
                    </span>
                    {item.appliedDate && (
                      <>
                        <span>·</span>
                        <span>
                          {t.internships.appliedPrefix(
                            formatShortDate(item.appliedDate, lang),
                          )}
                        </span>
                      </>
                    )}
                  </div>

                  {item.notes && (
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        background: 'var(--bg-subtle)',
                        padding: '6px 9px',
                        borderRadius: 6,
                      }}
                    >
                      {item.notes}
                    </div>
                  )}

                  <label className="mobile-control-field">
                    <span>{t.internships.moveStage}</span>
                    <select
                      aria-label={t.internships.moveStageAria(item.company)}
                      className={`select-control status-${item.stage}`}
                      value={item.stage}
                      onChange={(e) =>
                        onUpdateStage(item.id, e.target.value as InternshipStage)
                      }
                    >
                      {ALL_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {formatInternshipStage(st, lang)}
                        </option>
                      ))}
                    </select>
                  </label>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="kanban-board">
          {PIPELINE_STAGES.map((stage) => {
            const items = filtered.filter((i) => i.stage === stage);
            const stageLabel = formatInternshipStage(stage, lang);
            return (
              <div key={stage} className="kanban-col">
                <div className="kanban-col-header">
                  <span className={`badge status-${stage}`} title={stageLabel}>
                    {stageLabel}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span
                      className="badge-mono"
                      style={{ fontSize: 11, color: 'var(--text-muted)' }}
                    >
                      {items.length}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '2px 5px' }}
                      aria-label={t.internships.addInStageAria(stageLabel)}
                      onClick={() => onAddInternship(stage)}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>

                {items.map((item) => (
                  <article key={item.id} className="kanban-card">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 6,
                      }}
                    >
                      <div>
                        <div className="kanban-card-company">{item.company}</div>
                        <div className="kanban-card-role">{item.role}</div>
                      </div>
                      {item.link && (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '2px 5px' }}
                          title={t.internships.openPostingTitle}
                        >
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>

                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {item.location} ·{' '}
                      {t.internships.duePrefix(formatShortDate(item.deadline, lang))}
                    </div>

                    {item.notes && (
                      <div
                        style={{
                          fontSize: 11.5,
                          color: 'var(--text-secondary)',
                          background: 'var(--bg-subtle)',
                          padding: '5px 7px',
                          borderRadius: 4,
                        }}
                      >
                        {item.notes}
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingTop: 4,
                        borderTop: '1px solid var(--border-subtle)',
                      }}
                    >
                      <select
                        aria-label={t.internships.moveStageAria(item.company)}
                        className="inline-select"
                        value={item.stage}
                        onChange={(e) =>
                          onUpdateStage(item.id, e.target.value as InternshipStage)
                        }
                      >
                        {ALL_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {formatInternshipStage(st, lang)}
                          </option>
                        ))}
                      </select>

                      <div style={{ display: 'flex', gap: 2 }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '2px 5px' }}
                          aria-label={t.internships.editAria(item.company)}
                          onClick={() => onEditInternship(item)}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '2px 5px' }}
                          aria-label={t.internships.deleteAria(item.company)}
                          onClick={() => onDeleteInternship(item.id)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="db-container">
          <div className="table-scroll">
            <table className="notion-table notion-table-compact">
              <thead>
                <tr>
                  <th>{t.internships.colCompany}</th>
                  <th>{t.internships.colRole}</th>
                  <th>{t.internships.colLocation}</th>
                  <th>{t.internships.colStage}</th>
                  <th>{t.internships.colDeadline}</th>
                  <th>{t.internships.colAppliedOn}</th>
                  <th>{t.internships.colNotes}</th>
                  <th>{t.internships.colLink}</th>
                  <th style={{ width: 58 }}></th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="empty-state">
                      {t.internships.emptyTable}
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => (
                    <tr key={item.id}>
                      <td style={{ fontWeight: 600 }}>{item.company}</td>
                      <td className="cell-wrap-title">{item.role}</td>
                      <td>{item.location}</td>
                      <td>
                        <select
                          aria-label={t.internships.stageAria(item.company)}
                          className={`inline-select status-${item.stage}`}
                          value={item.stage}
                          onChange={(e) =>
                            onUpdateStage(item.id, e.target.value as InternshipStage)
                          }
                        >
                          {ALL_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {formatInternshipStage(st, lang)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {formatShortDate(item.deadline, lang)}
                      </td>
                      <td
                        style={{
                          whiteSpace: 'nowrap',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {formatShortDate(item.appliedDate, lang)}
                      </td>
                      <td className="cell-wrap-notes">{item.notes || '—'}</td>
                      <td>
                        {item.link ? (
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-ghost btn-sm"
                          >
                            <ExternalLink size={12} /> {t.common.open}
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <div className="row-actions-compact">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm icon-only-btn"
                            aria-label={t.internships.editAria(item.company)}
                            onClick={() => onEditInternship(item)}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm icon-only-btn"
                            aria-label={t.internships.deleteAria(item.company)}
                            onClick={() => onDeleteInternship(item.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
