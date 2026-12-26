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

interface InternshipsTrackerProps {
  internships: InternshipApplication[];
  onAddInternship: (defaultStage?: InternshipStage) => void;
  onEditInternship: (item: InternshipApplication) => void;
  onUpdateStage: (id: string, stage: InternshipStage) => void;
  onDeleteInternship: (id: string) => void;
}

const PIPELINE_STAGES: InternshipStage[] = ['Saved', 'Applied', 'OA', 'Interview', 'Offer'];
const ALL_STAGES: InternshipStage[] = [...PIPELINE_STAGES, 'Archived'];

const STAGE_DISPLAY_LABELS: Record<InternshipStage, string> = {
  Saved: 'Saved',
  Applied: 'Applied',
  OA: 'Online Assessment (OA)',
  Interview: 'Interview',
  Offer: 'Offer',
  Archived: 'Archived',
};

export const InternshipsTracker: React.FC<InternshipsTrackerProps> = ({
  internships,
  onAddInternship,
  onEditInternship,
  onUpdateStage,
  onDeleteInternship,
}) => {
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');

  const filtered = internships.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return `${item.company} ${item.role} ${item.location} ${item.notes || ''}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <section className="section-block" id="internships-tracker-section">
      <div className="section-header">
        <div className="section-title-group">
          <Briefcase size={18} />
          <h2 className="section-title">Internship & Job Application Tracker</h2>
          <span className="badge badge-mono tag-ochre">{internships.length} tracked</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <input
            type="search"
            id="internship-search-input"
            className="input-control"
            placeholder="Search company or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 190 }}
          />

          <div className="segmented-tabs" role="tablist" aria-label="Internship tracker view">
            <button
              type="button"
              id="internships-view-kanban"
              className={`segmented-tab ${viewMode === 'kanban' ? 'active' : ''}`}
              onClick={() => setViewMode('kanban')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Kanban size={12} /> Kanban
              </span>
            </button>
            <button
              type="button"
              id="internships-view-table"
              className={`segmented-tab ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <TableIcon size={12} /> Table
              </span>
            </button>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-primary"
            id="btn-add-internship"
            onClick={() => onAddInternship('Saved')}
          >
            <Plus size={13} /> Add Application
          </button>
        </div>
      </div>

      {viewMode === 'kanban' ? (
        <div className="kanban-board">
          {PIPELINE_STAGES.map((stage) => {
            const items = filtered.filter((i) => i.stage === stage);
            return (
              <div key={stage} className="kanban-col">
                <div className="kanban-col-header">
                  <span
                    className={`badge status-${stage}`}
                    title={STAGE_DISPLAY_LABELS[stage]}
                  >
                    {STAGE_DISPLAY_LABELS[stage]}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span className="badge-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {items.length}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '2px 5px' }}
                      aria-label={`Add application in ${STAGE_DISPLAY_LABELS[stage]}`}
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
                          title="Open application posting"
                        >
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>

                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {item.location} · Due {formatShortDate(item.deadline)}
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
                        aria-label={`Move ${item.company} stage`}
                        className="inline-select"
                        value={item.stage}
                        onChange={(e) =>
                          onUpdateStage(item.id, e.target.value as InternshipStage)
                        }
                      >
                        {ALL_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {STAGE_DISPLAY_LABELS[st]}
                          </option>
                        ))}
                      </select>

                      <div style={{ display: 'flex', gap: 2 }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '2px 5px' }}
                          aria-label={`Edit ${item.company}`}
                          onClick={() => onEditInternship(item)}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '2px 5px' }}
                          aria-label={`Delete ${item.company}`}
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
                  <th>Company</th>
                  <th>Role</th>
                  <th>Location</th>
                  <th>Stage</th>
                  <th>Deadline</th>
                  <th>Applied On</th>
                  <th>Notes</th>
                  <th>Link</th>
                  <th style={{ width: 58 }}></th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="empty-state">
                      No internship or job applications tracked yet.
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
                          aria-label={`Stage for ${item.company}`}
                          className={`inline-select status-${item.stage}`}
                          value={item.stage}
                          onChange={(e) =>
                            onUpdateStage(item.id, e.target.value as InternshipStage)
                          }
                        >
                          {ALL_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {STAGE_DISPLAY_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatShortDate(item.deadline)}</td>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                        {formatShortDate(item.appliedDate)}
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
                            <ExternalLink size={12} /> Open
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
                            aria-label={`Edit ${item.company}`}
                            onClick={() => onEditInternship(item)}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm icon-only-btn"
                            aria-label={`Delete ${item.company}`}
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
