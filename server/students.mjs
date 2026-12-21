import { readSheet } from 'read-excel-file/node';
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';

const clean = value => {
  if (value == null) return '';
  const text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value).trim();
  return /^(not[_ ]collected|n\/a|null|nan|-1)$/i.test(text) ? '' : text;
};
const number = value => {
  const text = clean(value);
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const title = value => value ? value[0].toUpperCase() + value.slice(1).toLowerCase() : '';

export function mapStudents(rows) {
  if (!rows.length) throw new Error('The student workbook is empty.');
  const headers = rows[0].map(v => clean(v).toLowerCase());
  for (const field of ['student_name', 'id_number', 'batch_year']) {
    if (!headers.includes(field)) throw new Error('Missing workbook column: ' + field);
  }
  const seen = new Set();
  return rows.slice(1).flatMap(row => {
    const record = Object.fromEntries(headers.map((key, i) => [key, row[i]]));
    const s = key => clean(record[key]);
    const n = key => number(record[key]);
    const id = s('id_number');
    const year = n('batch_year');
    if (!id || !year) return [];
    if (seen.has(id)) throw new Error('Duplicate student ID in workbook.');
    seen.add(id);
    const residence = s('hosteller_dayscholar').toLowerCase();
    const school = s('school_type_govt_private_aided').toLowerCase();
    const income = n('annual_income');
    const first = s('first_graduate').toLowerCase();
    const subjects = [
      ['Language', 'marks_language'], ['English', 'marks_english'], ['Mathematics', 'marks_maths'],
      ['Physics', 'marks_physics'], ['Chemistry', 'marks_chemistry'], ['Biology', 'marks_biology'],
      ['Botany', 'marks_botany'], ['Zoology', 'marks_zoology'], ['Computer Science', 'marks_computer_science']
    ].filter(([, key]) => n(key) !== null).map(([name, key]) => ({ name, mark: String(n(key)) }));
    const profile = {
      registrationNumber: s('reg_no'), nationality: s('nationality'), religion: s('religion'),
      community: s('community'), caste: s('caste'), motherTongue: s('mother_tongue'),
      communicationAddress: s('address_for_communication'), permanentAddress: s('permanent_address'),
      pinCode: s('pin_code'), whatsappNumber: s('whatsapp_number'), admissionType: s('admission_type'),
      admissionQuota: s('admission_quota'), firstGraduate: first === 'yes' ? 'Yes' : first === 'no' ? 'No' : '',
      tenthBoard: s('x_board'), tenthSchool: s('x_school_name'), tenthPassingDate: s('x_month_year_passing'),
      tenthMedium: s('x_medium'), tenthMarks: s('x_mark_scored'),
      twelfthBoard: s('xii_board'), twelfthSchool: s('xii_school_name'), twelfthPassingDate: s('xii_month_year_passing'),
      twelfthMedium: s('xii_medium'), twelfthMarks: s('xii_mark_scored') === '-1' ? '' : s('xii_mark_scored'),
      subjectMarks: subjects, fatherQualification: s('father_qualification'), fatherOccupation: s('father_occupation'),
      motherName: s('mother_name'), motherQualification: s('mother_qualification'), motherOccupation: s('mother_occupation'),
      motherContact: s('mother_mobile'), parentsOccupation: s('parents_occupation'), boardOfStudy: s('board_of_study'),
      mediumOfStudy: s('medium_of_study'), familyBackground: s('family_background'),
      agriculturalLandAvailability: n('agri_land_availability_acres') === null ? '' : String(n('agri_land_availability_acres')) + ' acres',
      cropsPlanted: s('crops_planted'), agriculturalLandLocality: s('agri_land_locality'),
      areaOfResidence: s('area_type_rural_urban'), studiedTamilInXii: s('studied_tamil_in_xii')
    };
    return [{
      id, rollNo: s('reg_no'), name: s('student_name') || 'Name not recorded', email: s('email'), phone: s('mobile_number'),
      gender: s('gender') ? title(s('gender')) : 'Not recorded', academicYear: year, batch: String(year),
      admissionDate: '', currentSemester: null, degree: '', department: '', departmentCode: '',
      district: s('district'), state: s('state'), category: s('community') || 'Not recorded',
      quota: s('admission_quota') || 'Not recorded', schoolType: school === 'govt.' ? 'Government' :
        school === 'aided' || school === 'govt. aided' ? 'Govt-Aided' : title(s('school_type_govt_private_aided')) || 'Not recorded',
      annualIncome: income === null ? '' : String(income),
      incomeCategory: income === null ? 'Not recorded' : income < 100000 ? '< ₹1 Lakh' :
        income < 300000 ? '₹1L – ₹3L' : income < 600000 ? '₹3L – ₹6L' : income <= 1000000 ? '₹6L – ₹10L' : '> ₹10 Lakh',
      agricultureBackground: n('agri_land_availability_acres') === null ? 'Unknown' :
        n('agri_land_availability_acres') > 0 ? 'Yes' : 'No',
      hscMarks: n('xii_mark_scored'), cutoffScore: n('cutoff_xii_percentage'),
      cgpa: null, marksPercentage: null, attendance: null, status: '',
      dob: s('dob'), bloodGroup: s('blood_group'),
      residentialType: residence.startsWith('hostell') || residence === 'hostellar' ? 'Hosteller' :
        residence.startsWith('daysch') ? 'Day Scholar' : 'Not recorded',
      guardianName: s('father_guardian_name'), guardianPhone: s('father_mobile'), guardianRelation: '',
      firstGenerationGraduate: first === 'yes' ? true : first === 'no' ? false : null,
      scholarship: '', backlogs: null, creditsEarned: null, totalCredits: null,
      semesterGrades: [], recentSubjects: [], activities: s('activity_name') ? [s('activity_name')] : [],
      skills: [], placementReadiness: null, mentorName: '', hasAcademicData: false, sourceProfile: profile
    }];
  });
}

export function createStudentStore(env) {
  const file = resolve(env.STUDENT_WORKBOOK_PATH || resolve(process.cwd(), '..', 'master_students (1).xlsx'));
  let cache;
  let pending;
  return async () => {
    let info;
    try { info = await stat(file); }
    catch { throw new Error('Student workbook not found. Check STUDENT_WORKBOOK_PATH or the Docker volume.'); }
    const version = info.mtimeMs + ':' + info.size;
    if (cache?.version === version) return cache.students;
    if (!pending || pending.version !== version) {
      const promise = readSheet(file).then(mapStudents).then(students => {
        cache = { version, students };
        return students;
      }).finally(() => { if (pending?.version === version) pending = null; });
      pending = { version, promise };
    }
    return pending.promise;
  };
}
