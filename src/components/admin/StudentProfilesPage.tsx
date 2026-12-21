import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight as ChevronRightIcon, Download, Search, X } from 'lucide-react';
import { Student } from '../../types';
import { AdminHeaderAction } from './AdminHeaderAction';
import { batchOptionsFor, studentsForBatch } from './adminData';
import { exportStudentsCsv, getStudentDetails, importStudentsCsv, mapStudent, mapStudentProfile } from '../../api';

const INITIAL_VISIBLE_COUNT = 8;

export function StudentProfilesPage({
  students,
  onReloadStudents,
}: {
  students: Student[];
  onReloadStudents: () => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [batch, setBatch] = useState('all');
  const [gender, setGender] = useState('all');
  const [arrear, setArrear] = useState('all');
  const [residence, setResidence] = useState('all');
  const [sort, setSort] = useState('name');
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<ReturnType<typeof mapStudentProfile> | null>(null);
  const [profileError, setProfileError] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importMessage, setImportMessage] = useState('');
  const [importError, setImportError] = useState('');
  const [exportError, setExportError] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const importInputRef = React.useRef<HTMLInputElement>(null);
  const batchOptions = useMemo(() => batchOptionsFor(students), [students]);
  const hasArrearData = students.some(student => student.arrearsAvailable);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfExportError, setPdfExportError] = useState('');

  useEffect(() => {
    if (!selectedStudent) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [selectedStudent]);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    const rows = studentsForBatch(students, batch).filter(student => {
      const matchesSearch = !search || `${student.name} ${student.rollNo} ${student.id} ${student.phone} ${student.district}`.toLowerCase().includes(search);
      return matchesSearch && (gender === 'all' || student.gender === gender) && (arrear === 'all' || (arrear === 'yes' ? student.backlogs > 0 : student.backlogs === 0)) && (residence === 'all' || (residence === 'hostel' ? student.residentialType !== 'Day Scholar' : student.residentialType === 'Day Scholar'));
    });
    return rows.sort((left, right) => sort === 'cgpa' ? right.cgpa - left.cgpa : sort === 'attendance' ? right.attendance - left.attendance : sort === 'arrears' ? right.backlogs - left.backlogs : left.name.localeCompare(right.name));
  }, [students, query, batch, gender, arrear, residence, sort, hasArrearData]);

  const displayedStudents = useMemo(() => {
    if (isExpanded) return filtered;
    return filtered.slice(0, INITIAL_VISIBLE_COUNT);
  }, [filtered, isExpanded]);

  const reset = () => {
    setQuery('');
    setBatch('all');
    setGender('all');
    setArrear('all');
    setResidence('all');
    setSort('name');
    setIsExpanded(false);
  };

  const exportStudentPdf = async () => {
    if (!selectedStudent) return;
    setIsExportingPdf(true);
    setPdfExportError('');
    try {
      const { downloadStudentProfilePdf } = await import('./studentProfilePdf');
      downloadStudentProfilePdf(selectedStudent, profileSections);
    } catch (error) {
      console.error('Failed to export student profile PDF.', error);
      setPdfExportError(error instanceof Error ? error.message : 'Unable to generate the PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const profile = selectedProfile;
  const openStudent = async (student: Student) => {
    setSelectedStudent(student);
    setSelectedProfile(null);
    setProfileError('');
    try {
      if (!student.databaseId) throw new Error('Student database ID is missing.');
      const details = await getStudentDetails(student.databaseId);
      const mappedStudent = mapStudent(details);
      setSelectedStudent(mappedStudent);
      setSelectedProfile(mapStudentProfile(details, mappedStudent));
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Unable to load student details.');
    }
  };
  const handleCsvImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setIsImporting(true);
    setImportMessage('');
    setImportError('');
    try {
      const result = await importStudentsCsv(file);
      await onReloadStudents();
      setImportMessage(`Imported ${result.total} rows (${result.inserted} new, ${result.updated} updated).`);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'CSV import failed.');
    } finally {
      setIsImporting(false);
    }
  };
  const handleCsvExport = async () => {
    setIsExporting(true);
    setExportError('');
    try {
      await exportStudentsCsv({ batch, gender, residence, district: 'all', q: query });
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'CSV export failed.');
    } finally {
      setIsExporting(false);
    }
  };
  const profileSections: [string, [string, string][]][] = selectedStudent && profile ? [
    ['Personal', [['Student ID', selectedStudent.id], ['Register Number', selectedStudent.rollNo], ['Date of Birth', selectedStudent.dob], ['Gender', selectedStudent.gender], ['Blood Group', selectedStudent.bloodGroup], ['Nationality', profile.nationality], ['Religion', profile.religion], ['Community', profile.community], ['Caste', profile.caste], ['Mother Tongue', profile.motherTongue]]],
    ['Contact', [['Email', selectedStudent.email], ['Mobile', selectedStudent.phone], ['WhatsApp', profile.whatsappNumber], ['Communication Address', profile.communicationAddress], ['Permanent Address', profile.permanentAddress], ['District', selectedStudent.district], ['State', selectedStudent.state], ['PIN Code', profile.pinCode]]],
    ['Admission', [['Residence', selectedStudent.residentialType], ['Batch', selectedStudent.batch], ['Admission Type', profile.admissionType], ['Quota', profile.admissionQuota], ['Recorded Cut-off', selectedStudent.cutoffScore == null ? '' : String(selectedStudent.cutoffScore)], ['First Graduate', profile.firstGraduate], ['School Type', selectedStudent.schoolType]]],
    ['School', [['X Board', profile.tenthBoard], ['X School', profile.tenthSchool], ['X Passing Date', profile.tenthPassingDate], ['X Medium', profile.tenthMedium], ['X Marks', profile.tenthMarks], ['XII Board', profile.twelfthBoard], ['XII School', profile.twelfthSchool], ['XII Passing Date', profile.twelfthPassingDate], ['XII Medium', profile.twelfthMedium], ['XII Marks', profile.twelfthMarks]]],
    ['Family', [['Guardian', selectedStudent.guardianName], ['Guardian Mobile', selectedStudent.guardianPhone], ['Father Qualification', profile.fatherQualification], ['Father Occupation', profile.fatherOccupation], ['Mother', profile.motherName], ['Mother Qualification', profile.motherQualification], ['Mother Occupation', profile.motherOccupation], ['Mother Mobile', profile.motherContact], ['Annual Income', selectedStudent.annualIncome], ['Family Background', profile.familyBackground]]],
    ['Additional', [['Board of Study', profile.boardOfStudy], ['Medium of Study', profile.mediumOfStudy], ['Agricultural Land', profile.agriculturalLandAvailability], ['Crops', profile.cropsPlanted], ['Area of Residence', profile.areaOfResidence], ['Studied Tamil in XII', profile.studiedTamilInXii]]]
  ] : [];
  return (
    <>
      <AdminHeaderAction>
        <input
          ref={importInputRef}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={handleCsvImport}
        />
        <button
          className="admin-secondary-button"
          onClick={() => importInputRef.current?.click()}
          disabled={isImporting}
        >
          {isImporting ? 'Importing…' : 'Import CSV'}
        </button>
        <button className="admin-primary-button" onClick={() => void handleCsvExport()} disabled={isExporting}>
          <Download size={14} /> {isExporting ? 'Exporting…' : 'Export Student Data'}
        </button>
      </AdminHeaderAction>
      {(importMessage || importError || exportError) && (
        <p className={importError || exportError ? 'admin-profile-export-error' : 'admin-empty-state'} role={importError || exportError ? 'alert' : 'status'}>
          {importError || exportError || importMessage}
        </p>
      )}

      <div className="admin-filter-panel">
        <label className="admin-search-field">
          <Search size={16} />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search by name or register number..."
          />
        </label>
        <select
          aria-label="Batch"
          value={batch}
          onChange={event => setBatch(event.target.value)}
        >
          {batchOptions.map(option => (
            <option key={option} value={option}>
              {option === 'all' ? 'All Batches' : option}
            </option>
          ))}
        </select>
        <select
          aria-label="Gender"
          value={gender}
          onChange={event => setGender(event.target.value)}
        >
          <option value="all">Gender</option>
          <option>Male</option>
          <option>Female</option>
          <option>Other</option>
        </select>
        <select
          disabled={students.every(s => s.hasAcademicData === false)}
          aria-label="Arrear status"
          value={arrear}
          disabled={!hasArrearData}
          onChange={event => setArrear(event.target.value)}
        >
          <option value="all">{hasArrearData ? 'Arrear Status' : 'Arrears unavailable'}</option>
          <option value="yes">With Arrears</option>
          <option value="no">No Arrears</option>
        </select>
        <select
          aria-label="Residence"
          value={residence}
          onChange={event => setResidence(event.target.value)}
        >
          <option value="all">Residence</option>
          <option value="hostel">Hostel</option>
          <option value="day">Day Scholar</option>
        </select>
        <button className="admin-reset-button" onClick={reset}>Reset</button>
      </div>

      <div className="admin-list-toolbar">
        <div>
          <strong>{filtered.length.toLocaleString()}</strong>
          <span>students</span>
        </div>
      </div>

      <div className="admin-profiles-table-card">
        <div className="admin-table-scroll">
          <table className="admin-profiles-table">
            <thead>
              <tr>
                <th style={{ width: '28%' }}>REGISTER NUMBER</th>
                <th style={{ width: '42%' }}>NAME</th>
                <th style={{ width: '20%' }}>BATCH</th>
                <th className="admin-profiles-action-cell" style={{ width: '10%' }} />
              </tr>
            </thead>
            <tbody>
              {displayedStudents.map(student => (
                <tr
                  key={student.id}
                  className="admin-profiles-row"
                  onClick={() => void openStudent(student)}
                  tabIndex={0}
                  role="button"
                  onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      void openStudent(student);
                    }
                  }}
                  title="Click to view full student details"
                >
                  <td className="admin-profiles-roll">{student.rollNo || student.id}</td>
                  <td className="admin-profiles-name">{student.name}</td>
                  <td className="admin-profiles-batch">{student.batch || student.academicYear}</td>
                  <td className="admin-profiles-action-cell">
                    <span className="admin-profiles-view-link">
                      View <ChevronRightIcon size={14} />
                    </span>
                  </td>
                </tr>
              ))}
              {displayedStudents.length === 0 && (
                <tr>
                  <td colSpan={4} className="admin-empty-state">
                    {students.length === 0 ? 'No student records available.' : 'No students match these filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > 0 && (
          <div className="admin-profiles-pagination-bar">
            <div className="admin-profiles-pagination-info">
              <span>
                Showing {displayedStudents.length} of {filtered.length} records
              </span>
              {filtered.length > INITIAL_VISIBLE_COUNT && (
                <button
                  type="button"
                  className="admin-profiles-view-all"
                  onClick={() => setIsExpanded(prev => !prev)}
                >
                  {isExpanded ? 'Show Less' : 'View All'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {selectedStudent && (
        <div
          className="admin-modal-overlay"
          role="presentation"
          onClick={event => {
            if (event.target === event.currentTarget) setSelectedStudent(null);
          }}
        >
          <section
            className="admin-student-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedStudent.name} profile`}
          >
            <button
              className="admin-modal-close"
              onClick={() => setSelectedStudent(null)}
              aria-label="Close profile"
            >
              <X size={18} />
            </button>
            <div className="admin-profile-actions">
              <button
                className="admin-primary-button"
                onClick={exportStudentPdf}
                disabled={isExportingPdf}
              >
                <Download size={14} /> {isExportingPdf ? 'Preparing PDF...' : 'Export PDF'}
              </button>
            </div>
            {pdfExportError && (
              <p className="admin-profile-export-error" role="alert">
                PDF export failed: {pdfExportError}
              </p>
            )}
            {profileError && <p className="admin-profile-export-error" role="alert">{profileError}</p>}
            {!profile && !profileError && <p className="admin-empty-state">Loading student details…</p>}
            <div className="admin-student-profile-header">
              <div className="admin-profile-avatar">
                {selectedStudent.name
                  .split(' ')
                  .map(part => part[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div className="admin-profile-main">
                <span className="admin-section-label">STUDENT PROFILE</span>
                <h2>{selectedStudent.name}</h2>
                <p>
                  {selectedStudent.rollNo || selectedStudent.id} · Batch {selectedStudent.academicYear}
                </p>
                <div className="admin-profile-tags">
                  <span className="green">{selectedStudent.status}</span>
                  <span>{selectedStudent.residentialType}</span>
                  <span>
                    {selectedStudent.backlogs ? `${selectedStudent.backlogs} Arrears` : 'No Arrears'}
                  </span>
                </div>
              </div>
              <div className="admin-profile-summary">
                <div>
                  <span>CGPA</span>
                  <strong>{selectedStudent.cgpa.toFixed(2)}</strong>
                </div>
                <div>
                  <span>Arrears</span>
                  <strong>{selectedStudent.backlogs}</strong>
                </div>
              </div>
            </div>

            <div className="admin-profile-section-grid">
              {profileSections.map(([title, fields]) => (
                <article className="admin-profile-info-card" key={title}>
                  <h3>{title}</h3>
                  <div>
                    {fields.map(([label, value]) => (
                      <div className="admin-info-item" key={label}>
                        <span>{label}</span>
                        <strong>{value}</strong>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>

            <section className="admin-panel admin-semester-panel">
              <div className="admin-panel-header">
                <div>
                  <span className="admin-section-label">ACADEMIC RECORD</span>
                  <h3>Semester Performance</h3>
                </div>
              </div>
              <div className="admin-table-scroll">
                <table className="admin-data-table">
                  <thead>
                    <tr>
                      <th>Semester</th>
                      <th>GPA</th>
                      <th>Credits</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedStudent.semesterGrades.map(semester => (
                      <tr key={semester.semester}>
                        <td>{semester.semester}</td>
                        <td>{semester.gpa.toFixed(2)}</td>
                        <td>{semester.credits}</td>
                        <td>{semester.status}</td>
                      </tr>
                    ))}
                    {selectedStudent.semesterGrades.length === 0 && (
                      <tr><td colSpan={4} className="admin-empty-state">Semester grades are unavailable.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="admin-panel admin-semester-panel">
              <div className="admin-panel-header">
                <div>
                  <span className="admin-section-label">SUBJECT RESULTS</span>
                  <h3>Recent Subject Grades</h3>
                </div>
              </div>
              <div className="admin-table-scroll">
                <table className="admin-data-table">
                  <thead>
                    <tr>
                      <th>Subject Code</th>
                      <th>Subject</th>
                      <th>Credits</th>
                      <th>Grade</th>
                      <th>Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedStudent.recentSubjects.map(subject => (
                      <tr key={subject.code}>
                        <td>{subject.code}</td>
                        <td>{subject.name}</td>
                        <td>{subject.credits}</td>
                        <td>{subject.grade}</td>
                        <td>{subject.grade === 'RA' ? 'Fail' : 'Pass'}</td>
                      </tr>
                    ))}
                    {selectedStudent.recentSubjects.length === 0 && (
                      <tr><td colSpan={5} className="admin-empty-state">Subject results are unavailable.</td></tr>
                    )}
                  </tbody>
                </table>
                {selectedStudent.recentSubjects.length === 0 && (
                  <div className="admin-empty-state">No subject results available.</div>
                )}
              </div>
            </section>
          </section>
        </div>
      )}
    </>
  );
}
