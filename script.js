const API = {
  colleges: "https://placementstracker-4.onrender.com/api/colleges",
  companies: "https://placementstracker-4.onrender.com/api/companies",
  students: "https://placementstracker-4.onrender.com/api/students"
};

let currentType = "colleges";
let colleges = [];
let companies = [];
let students = [];
let filteredStudents = [];

let editMode = false;
let editingId = null;

let currentPage = 1;
const pageSize = 6;

/* DELETE + UNDO */
let pendingDelete = null;
let undoTimer = null;

/* DOM */
const content = document.getElementById("content");
const loader = document.getElementById("loader");
const pagination = document.querySelector(".pagination");


const modal = document.getElementById("modal");
const confirmModal = document.getElementById("confirmModal");
const undoToast = document.getElementById("undoToast");

const filters = document.getElementById("filters");
const dashboard = document.getElementById("dashboard");
const chartSection = document.getElementById("chartSection");
const analytics = document.getElementById("analytics");
const collegeFilter = document.getElementById("collegeFilter");
const pageInfo = document.getElementById("pageInfo");

/* ---------- UTIL ---------- */
function setTab(index) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".tab")[index].classList.add("active");
}

function paginate(list) {
  return list.slice((currentPage - 1) * pageSize, currentPage * pageSize);
}

function showSkeleton() {
  loader.style.display = "grid";
  loader.innerHTML = Array(6).fill(`<div class="skeleton"></div>`).join("");
  content.innerHTML = "";
}

function hideSkeleton() {
  loader.style.display = "none";
}

/* ---------- LOAD COLLEGES ---------- */
async function loadColleges() {
  setTab(0);
  currentType = "colleges";
  hideStudentUI();
  showSkeleton();

  colleges = await (await fetch(API.colleges)).json();

  hideSkeleton();
  content.innerHTML = colleges.map(c => `
    <div class="card">
      <h3>${c.name}</h3>
      <p>${c.location?.city || c.city || "N/A"}</p>
      <button class="edit" onclick='openEditModal(${JSON.stringify(c)})'>Edit</button>
      <button class="delete" onclick="openConfirm('${c.college_id}', this)">Delete</button>
    </div>
  `).join("");
}

/* ---------- LOAD COMPANIES ---------- */
async function loadCompanies() {
  setTab(1);
  currentType = "companies";
  hideStudentUI();
  showSkeleton();

  companies = await (await fetch(API.companies)).json();

  hideSkeleton();
  const validCompanies = companies.filter(c =>
  c.company_id &&
  c.name &&
  c.industry
);

content.innerHTML = validCompanies.map(c => `
  <div class="card">
    <h3>${c.name}</h3>
    <p>${c.industry}</p>
    <button class="edit" onclick='openEditModal(${JSON.stringify(c)})'>Edit</button>
    <button class="delete" onclick="openConfirm('${c.company_id}', this)">Delete</button>
  </div>
`).join("");

}

/* ---------- LOAD STUDENTS ---------- */
async function loadStudents() {
  setTab(2);
  currentType = "students";
  filters.style.display = "flex";
  dashboard.style.display = "flex";
  chartSection.style.display = "flex";
  analytics.style.display = "block";
  pagination.style.display = "flex"; // 👈 ADD HERE

  currentPage = 1;

  showSkeleton();

  if (!colleges.length) {
    colleges = await (await fetch(API.colleges)).json();
  }

  students = await (await fetch(API.students)).json();
  filteredStudents = students;

  hideSkeleton();
  populateCollegeFilter();
  renderStudents();
  updateDashboard();
  drawPieChart();
  renderAnalytics();
}

/* ---------- FILTER ---------- */
function populateCollegeFilter() {
  collegeFilter.innerHTML = `<option value="">All Colleges</option>`;
  colleges.forEach(c => {
    collegeFilter.innerHTML += `<option value="${c.college_id}">${c.name}</option>`;
  });
}

function applyCollegeFilter() {
  const id = collegeFilter.value;
  filteredStudents = id
    ? students.filter(s => s.academic_info.college_id === id)
    : students;

  currentPage = 1;
  renderStudents();
  updateDashboard();
  drawPieChart();
  renderAnalytics();
}

/* ---------- RENDER STUDENTS ---------- */
function renderStudents() {
  content.innerHTML = paginate(filteredStudents).map(s => `
    <div class="card">
      <h3>${s.personal_info.full_name}</h3>
      <p>${s.academic_info.degree}</p>
      <p>Status: ${s.placement_status}</p>
      <button class="edit" onclick='openEditModal(${JSON.stringify(s)})'>Edit</button>
      <button class="delete" onclick="openConfirm('${s.student_id}', this)">Delete</button>
    </div>
  `).join("");

  pageInfo.innerText =
    `Page ${currentPage} of ${Math.ceil(filteredStudents.length / pageSize) || 1}`;
}

/* ---------- DASHBOARD ---------- */
function updateDashboard() {
  const placed = filteredStudents.filter(s => s.placement_status === "Placed").length;
  totalStudents.innerText = filteredStudents.length;
  placedCount.innerText = placed;
  notPlacedCount.innerText = filteredStudents.length - placed;
}

/* ---------- PIE CHART ---------- */
function drawPieChart() {
  const ctx = statusChart.getContext("2d");
  ctx.clearRect(0, 0, 260, 260);

  if (!filteredStudents.length) return;

  const placed = filteredStudents.filter(s => s.placement_status === "Placed").length;
  const notPlaced = filteredStudents.length - placed;
  let start = 0;

  [placed, notPlaced].forEach((value, index) => {
    const angle = (value / filteredStudents.length) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(130, 130);
    ctx.arc(130, 130, 100, start, start + angle);
    ctx.fillStyle = index === 0 ? "#22c55e" : "#ef4444";
    ctx.fill();
    start += angle;
  });
}

/* ---------- ANALYTICS ---------- */
function renderAnalytics() {
  analytics.innerHTML = "<h3>College-wise Placement Analytics</h3>";

  colleges.forEach(c => {
    const list = filteredStudents.filter(
      s => s.academic_info.college_id === c.college_id
    );
    if (!list.length) return;

    const placed = list.filter(s => s.placement_status === "Placed").length;
    analytics.innerHTML += `
      <div class="analytics-card">
        <b>${c.name}</b> — ${placed}/${list.length} placed
      </div>
    `;
  });
}

/* ---------- PAGINATION ---------- */
function nextPage() {
  if (currentPage * pageSize < filteredStudents.length) {
    currentPage++;
    renderStudents();
  }
}

function prevPage() {
  if (currentPage > 1) {
    currentPage--;
    renderStudents();
  }
}

/* ---------- ADD / EDIT ---------- */
function openAddModal() {
  editMode = false;
  editingId = null;
  hideForms();

  if (currentType === "students") studentForm.style.display = "block";
  if (currentType === "colleges") collegeForm.style.display = "block";
  if (currentType === "companies") companyForm.style.display = "block";

  modal.style.display = "flex";
}

function openEditModal(item) {
  editMode = true;
  hideForms();

  if (currentType === "students") {
    studentForm.style.display = "block";
    studentId.value = item.student_id;
    fullName.value = item.personal_info.full_name;
    degree.value = item.academic_info.degree;
    status.value = item.placement_status;
    editingId = item.student_id;
  }

  if (currentType === "colleges") {
    collegeForm.style.display = "block";
    collegeId.value = item.college_id;
    collegeName.value = item.name;
    collegeCity.value = item.location?.city || item.city || "";
    collegeStudents.value = item.total_students;
    editingId = item.college_id;
  }

  if (currentType === "companies") {
    companyForm.style.display = "block";
    companyId.value = item.company_id;
    companyName.value = item.name;
    companyIndustry.value = item.industry;
    editingId = item.company_id;
  }

  modal.style.display = "flex";
}

/* ---------- SAVE ---------- */
async function save() {
  let body = {};
  let url = API[currentType];

  if (currentType === "students") {
    body = {
      student_id: studentId.value,
      personal_info: { full_name: fullName.value },
      academic_info: { degree: degree.value, college_id: collegeFilter.value },
      placement_status: status.value
    };
    if (editMode) url += `/${editingId}`;
  }

  if (currentType === "colleges") {
    body = {
      college_id: collegeId.value,
      name: collegeName.value,
      location: { city: collegeCity.value },
      total_students: collegeStudents.value
    };
    if (editMode) url += `/${editingId}`;
  }

  if (currentType === "companies") {
    body = {
      company_id: companyId.value,
      name: companyName.value,
      industry: companyIndustry.value
    };
    if (editMode) url += `/${editingId}`;
  }

  await fetch(url, {
    method: editMode ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  closeModal();
  currentType === "students" ? loadStudents()
    : currentType === "colleges" ? loadColleges()
    : loadCompanies();
}

/* ---------- DELETE (CONFIRM + UNDO) ---------- */
function openConfirm(id, btn) {
  pendingDelete = {
    id,
    type: currentType,
    card: btn.closest(".card")
  };
  confirmModal.style.display = "flex";
}

function closeConfirm() {
  confirmModal.style.display = "none";
}

function confirmDelete() {
  closeConfirm();

  const { id, type, card } = pendingDelete;
  card.remove();
  undoToast.style.display = "flex";

  undoTimer = setTimeout(async () => {
    undoToast.style.display = "none";

    if (type === "companies") {
      await fetch(API.companies, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company_id: id })
      });
    } else {
      await fetch(`${API[type]}/${id}`, { method: "DELETE" });
    }
  }, 5000);
}

function undoDelete() {
  clearTimeout(undoTimer);
  undoToast.style.display = "none";

  currentType === "students" ? loadStudents()
    : currentType === "colleges" ? loadColleges()
    : loadCompanies();
}

/* ---------- UI ---------- */
function closeModal() {
  modal.style.display = "none";
}

function hideForms() {
  studentForm.style.display = "none";
  collegeForm.style.display = "none";
  companyForm.style.display = "none";
}

function hideStudentUI() {
  filters.style.display = "none";
  dashboard.style.display = "none";
  chartSection.style.display = "none";
  analytics.style.display = "none";
  pagination.style.display = "none"; // 👈 ADD THIS
}


/* ---------- INIT ---------- */
loadColleges();
