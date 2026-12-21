import React, { useMemo, useState } from 'react';
import { Student } from '../../types';
import { AdminPage } from './AdminSidebar';
import { AnalyticsTab } from './AnalyticsPage';
import { AdminBarChart, AdminLineChart } from './AdminChart';

const colors = ['#1f5f52', '#c28a35', '#527aa5', '#75679a'];
const group = (students: Student[], select: (s: Student) => string) =>
  students.reduce<Record<string, number>>((counts, student) => {
    const key = select(student) || 'Not recorded';
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {});
const yearsFor = (students: Student[]) => [...new Set(students.map(s => s.academicYear))].sort((a, b) => a - b);
const meanCutoff = (students: Student[]) => {
  const values = students.flatMap(s => s.cutoffScore == null ? [] : [s.cutoffScore]);
  return values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : '—';
};
function Distribution({ title, counts }: { title: string; counts: Record<string, number> }) {
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 15);
  return <section className="admin-panel">
    <div className="admin-panel-header"><h3>{title}</h3></div>
    <div className="admin-chart-box large"><AdminBarChart horizontal data={{
      labels: entries.map(([label]) => label),
      datasets: [{ label: 'Students', data: entries.map(([, count]) => count), backgroundColor: colors[0], borderRadius: 4 }]
    }} /></div>
    {Object.keys(counts).length > 15 && <p className="admin-ov-caption">Showing the 15 largest groups.</p>}
  </section>;
}
export function RecordedOverview({ students, onNavigate }: { students: Student[]; onNavigate: (page: AdminPage) => void }) {
  const years = yearsFor(students);
  const cards = [
    ['Total students', students.length, 'All workbook batches'],
    ['Female students', students.filter(s => s.gender === 'Female').length, 'All batches'],
    ['Male students', students.filter(s => s.gender === 'Male').length, 'All batches'],
    ['Batches', years.length, 'Years in the workbook']
  ];
  return <div className="admin-overview-page-wrapper">
    <div className="admin-ov-kpis">{cards.map(([label, value, note]) => <article className="admin-ov-card" key={label}>
      <span className="admin-ov-label">{label}</span><strong className="admin-ov-value">{Number(value).toLocaleString()}</strong>
      <span className="admin-ov-note">{note}</span>
    </article>)}</div>
    <div className="admin-ov-row">
      <Distribution title="Students by batch year" counts={group(students, s => String(s.academicYear))} />
      <Distribution title="Admission quotas" counts={group(students, s => s.quota)} />
    </div>
    <div className="admin-ov-row">
      <Distribution title="School types" counts={group(students, s => s.schoolType)} />
      <Distribution title="Residence" counts={group(students, s => s.residentialType)} />
    </div>
    <section className="admin-panel"><div className="admin-panel-header"><h3>Student records</h3></div>
      <p className="admin-ov-caption">Admission and school records are loaded from the student workbook. College grades and attendance are not included.</p>
      <button className="admin-primary-button" onClick={() => onNavigate('students')}>View student profiles</button>
    </section>
  </div>;
}
export function RecordedAcademic({ students }: { students: Student[] }) {
  const [year, setYear] = useState('all');
  const years = yearsFor(students);
  const rows = year === 'all' ? students : students.filter(s => String(s.academicYear) === year);
  return <>
    <div className="admin-comparison-controls"><label>Batch year<select value={year} onChange={e => setYear(e.target.value)}>
      <option value="all">All batches</option>{years.map(y => <option key={y}>{y}</option>)}
    </select></label></div>
    <div className="admin-ov-kpis">
      <article className="admin-ov-card"><span className="admin-ov-label">Student records</span><strong className="admin-ov-value">{rows.length}</strong></article>
      <article className="admin-ov-card"><span className="admin-ov-label">Average recorded cut-off</span><strong className="admin-ov-value">{meanCutoff(rows)}</strong></article>
    </div>
    <Distribution title="School types" counts={group(rows, s => s.schoolType)} />
    <section className="admin-panel"><h3>College academic results</h3>
      <p className="admin-ov-caption">CGPA, attendance, semester grades and arrears are not present in the workbook.</p>
    </section>
  </>;
}
export function RecordedAnalytics({ students, activeTab }: { students: Student[]; activeTab: AnalyticsTab }) {
  const years = useMemo(() => yearsFor(students), [students]);
  const [first, setFirst] = useState(String(years.at(-1) ?? ''));
  const [second, setSecond] = useState(String(years.at(-2) ?? ''));
  const a = students.filter(s => String(s.academicYear) === first);
  const b = students.filter(s => String(s.academicYear) === second);
  const dimensions: [string, (s: Student) => string][] = [
    ['Gender', s => s.gender], ['Community', s => s.category], ['Admission quota', s => s.quota],
    ['School type', s => s.schoolType], ['Residence', s => s.residentialType], ['District', s => s.district]
  ];
  if (activeTab === 'compare') return <>
    <div className="admin-comparison-controls">
      <label>First batch<select value={first} onChange={e => setFirst(e.target.value)}>{years.map(y => <option key={y}>{y}</option>)}</select></label>
      <label>Second batch<select value={second} onChange={e => setSecond(e.target.value)}>{years.map(y => <option key={y}>{y}</option>)}</select></label>
    </div>
    <div className="admin-comparison-grid">
      <article className="admin-comparison-card"><span>Student count</span><div><strong>{a.length}</strong><strong>{b.length}</strong></div></article>
      <article className="admin-comparison-card"><span>Average recorded cut-off</span><div><strong>{meanCutoff(a)}</strong><strong>{meanCutoff(b)}</strong></div></article>
    </div>
    <section className="admin-panel"><div className="admin-panel-header"><h3>Gender by batch</h3></div><div className="admin-chart-box large">
      <AdminBarChart showLegend data={{ labels: ['Female', 'Male', 'Not recorded'], datasets: [a, b].map((rows, i) => ({
        label: i ? second : first, data: ['Female', 'Male', 'Not recorded'].map(g => rows.filter(s => s.gender === g).length),
        backgroundColor: colors[i]
      })) }} />
    </div></section>
  </>;
  if (activeTab === 'trend') return <section className="admin-panel"><div className="admin-panel-header"><h3>Students by batch year</h3></div>
    <div className="admin-chart-box large"><AdminLineChart data={{ labels: years.map(String), datasets: [{
      label: 'Students', data: years.map(y => students.filter(s => s.academicYear === y).length), borderColor: colors[0], tension: 0.2
    }] }} /></div>
  </section>;
  return <div className="admin-analytics-chart-grid">{dimensions.map(([title, select]) =>
    <Distribution key={title} title={title} counts={group(students, select)} />)}</div>;
}
