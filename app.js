const STORAGE_KEY = "registrar-document-requests";
let activeAdminView = "studentRequests";

const requestForm = document.getElementById("requestForm");
const studentRequests = document.getElementById("studentRequests");
const requestLookupForm = document.getElementById("requestLookupForm");
const requestLookupCode = document.getElementById("requestLookupCode");
const requestTable = document.getElementById("requestTable");
const statusFilter = document.getElementById("statusFilter");
const requestSearch = document.getElementById("requestSearch");

function getRequests() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

function saveRequests(requests) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
}

function formatDate(date) {
  if (!date) return "";
  return new Date(date + "T00:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function statusClass(status) {
  const classes = {
    "Pending": "status-pending",
    "Processing": "status-processing",
    "Ready for Pickup": "status-ready",
    "Released": "status-released",
    "Cancelled": "status-cancelled"
  };
  return classes[status] || "status-pending";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function badge(status) {
  return `<span class="badge ${statusClass(status)}">${status}</span>`;
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2600);
}

function setView(view) {
  document.querySelectorAll(".view").forEach(el => el.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(el => el.classList.remove("active"));

  if (view === "student") {
    const studentNav = document.querySelector('.nav-item[data-view="student"]');
    if (studentNav) studentNav.classList.add("active");
    document.querySelector(".sidebar").style.display = "";
    document.querySelector(".app-shell").classList.remove("admin-mode");
    document.getElementById("studentView").classList.add("active");
    document.getElementById("adminLogout").hidden = !isAdminLoggedIn();
    return;
  }

  document.querySelector(".sidebar").style.display = "none";
  document.querySelector(".app-shell").classList.add("admin-mode");
  activeAdminView = view;
  document.getElementById("registrarView").classList.add("active");
  const titles = {
    studentRequests: "Student Requests",
    manageRequests: "Manage Requests",
    studentRecords: "Student Records",
    reports: "Reports"
  };
  document.getElementById("adminTitle").textContent = titles[view];
  document.querySelectorAll(".admin-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.adminView === view);
  });
  document.getElementById("adminLogout").hidden = !isAdminLoggedIn();
  renderRegistrar(view);
}

function renderStudent() {
  const code = requestLookupCode.value.trim().toUpperCase();
  if (!code) {
    studentRequests.innerHTML = '<div class="empty-state">Enter your request number to view its status.</div>';
    return;
  }

  const request = getRequests().find(item => item.requestNumber.toUpperCase() === code);
  if (!request) {
    studentRequests.innerHTML = '<div class="empty-state">No request found. Check the request number and try again.</div>';
    return;
  }

  studentRequests.innerHTML = `
    <article class="request-item">
      <div class="request-item-head">
        <strong>${escapeHtml(request.requestNumber)}</strong>
        ${badge(request.status)}
      </div>
      <p><strong>${escapeHtml(request.documentType)}</strong><br>
        Status: ${escapeHtml(request.status)}</p>
      ${request.status === "Cancelled" && request.cancellationReason ? `
        <div class="student-cancellation">
          <strong>Cancellation reason</strong>
          ${escapeHtml(request.cancellationReason)}
        </div>
      ` : ""}
    </article>
  `;
}

function renderRegistrar(mode = activeAdminView) {
  activeAdminView = mode;
  const reportControls = document.getElementById("reportControls");
  if (reportControls) reportControls.hidden = mode !== "reports";
  const requests = getRequests();
  const search = requestSearch.value.trim().toLowerCase();
  const status = statusFilter.value;
  const filtered = requests.filter(request => {
    const matchesStatus = status === "All" || request.status === status;
    const matchesSearch = !search ||
      request.fullName.toLowerCase().includes(search) ||
      request.studentId.toLowerCase().includes(search) ||
      request.requestNumber.toLowerCase().includes(search);
    return matchesStatus && matchesSearch;
  });

  document.getElementById("pendingCount").textContent =
    requests.filter(request => request.status === "Pending").length;
  document.getElementById("processingCount").textContent =
    requests.filter(request => request.status === "Processing").length;
  document.getElementById("readyCount").textContent =
    requests.filter(request => request.status === "Ready for Pickup").length;
  document.getElementById("releasedCount").textContent =
    requests.filter(request => request.status === "Released").length;

  const head = document.getElementById("requestTableHead");

  if (mode === "studentRequests") {
    head.innerHTML = "<tr><th>Request</th><th>Student</th><th>Document</th><th>Date of Request</th><th>Status</th></tr>";
    requestTable.innerHTML = filtered.length ? filtered.map(request => `
      <tr>
        <td><strong>${escapeHtml(request.requestNumber)}</strong></td>
        <td><div class="table-name"><strong>${escapeHtml(request.fullName)}</strong><span>${escapeHtml(request.studentId)}</span></div></td>
        <td>${escapeHtml(request.documentType)} (${Number(request.copies)})</td>
        <td>${new Date(request.createdAt).toLocaleDateString("en-US")}</td>
        <td>${badge(request.status)}</td>
      </tr>
    `).join("") : '<tr><td colspan="5" class="empty-state">No student requests found.</td></tr>';
  } else if (mode === "manageRequests") {
    head.innerHTML = "<tr><th>Request</th><th>Student</th><th>Document</th><th>Status</th><th>Action</th></tr>";
    requestTable.innerHTML = filtered.length ? filtered.map(request => `
      <tr>
        <td><strong>${escapeHtml(request.requestNumber)}</strong></td>
        <td><div class="table-name"><strong>${escapeHtml(request.fullName)}</strong><span>${escapeHtml(request.studentId)}</span></div></td>
        <td>${escapeHtml(request.documentType)} (${Number(request.copies)})</td>
        <td>
          ${request.status === "Cancelled" ? `
            <div class="cancel-status-cell">
              ${badge(request.status)}
              ${request.cancellationReason ? `<span class="cancel-reason">${escapeHtml(request.cancellationReason)}</span>` : ""}
            </div>
          ` : badge(request.status)}
        </td>
        <td><select class="action-select" data-request-id="${request.id}" aria-label="Update request status">
          ${["Pending", "Processing", "Ready for Pickup", "Released", "Cancelled"].map(option =>
            `<option ${option === request.status ? "selected" : ""}>${option}</option>`
          ).join("")}
        </select></td>
      </tr>
    `).join("") : '<tr><td colspan="5" class="empty-state">No requests found.</td></tr>';
  } else if (mode === "studentRecords") {
    head.innerHTML = "<tr><th>Complete Name</th><th>Student ID</th><th>Date of Birth</th><th>Course / Strand</th><th>Last School Year</th><th>Year Graduated</th><th>Contact</th><th>Email</th><th>Requests</th></tr>";
    const students = [];
    requests.forEach(request => {
      const existing = students.find(student => student.studentId === request.studentId && student.fullName === request.fullName);
      if (existing) existing.requests += 1;
      else students.push({
        fullName: request.fullName,
        studentId: request.studentId || "N/A",
        dateOfBirth: request.dateOfBirth || "N/A",
        courseStrand: request.courseStrand || "N/A",
        lastSchoolYear: request.lastSchoolYear || "N/A",
        yearGraduated: request.yearGraduated || "N/A",
        contactNumber: request.contactNumber || "N/A",
        email: request.email,
        requests: 1
      });
    });
    requestTable.innerHTML = students.length ? students.map(student => `
      <tr>
        <td><strong>${escapeHtml(student.fullName)}</strong></td>
        <td>${escapeHtml(student.studentId)}</td>
        <td>${formatDate(student.dateOfBirth)}</td>
        <td>${escapeHtml(student.courseStrand)}</td>
        <td>${escapeHtml(student.lastSchoolYear)}</td>
        <td>${escapeHtml(student.yearGraduated)}</td>
        <td>${escapeHtml(student.contactNumber)}</td>
        <td>${escapeHtml(student.email)}</td>
        <td>${student.requests}</td>
      </tr>
    `).join("") : '<tr><td colspan="9" class="empty-state">No student records found.</td></tr>';
  } else {
    const releaseDate = request => new Date(request.releasedAt || request.createdAt);
    const period = document.getElementById("reportPeriod").value;
    const monthValue = document.getElementById("reportMonth").value;
    const yearValue = Number(document.getElementById("reportYear").value);
    let reportLabel = "";
    let reportRequests = requests.filter(request =>
      request.status === "Released" &&
      (!search ||
        request.fullName.toLowerCase().includes(search) ||
        request.studentId.toLowerCase().includes(search) ||
        request.requestNumber.toLowerCase().includes(search))
    );

    if (period === "month") {
      const [year, month] = monthValue.split("-").map(Number);
      reportRequests = reportRequests.filter(request => {
        const date = releaseDate(request);
        return date.getFullYear() === year && date.getMonth() === month - 1;
      });
      reportLabel = monthValue
        ? new Date(year, month - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" })
        : "Selected month";
    } else {
      reportRequests = reportRequests.filter(request => releaseDate(request).getFullYear() === yearValue);
      reportLabel = String(yearValue || "Selected year");
    }

    document.getElementById("printReportHeading").textContent =
      `FABINHS Registrar Released Records Report - ${reportLabel}`;

    head.innerHTML = "<tr><th>Student Name</th><th>Student ID</th><th>Document</th><th>Release Date</th></tr>";
    const reportRows = reportRequests.map(request => `
      <tr>
        <td><strong>${escapeHtml(request.fullName)}</strong></td>
        <td>${escapeHtml(request.studentId)}</td>
        <td>${escapeHtml(request.documentType)} (${Number(request.copies)})</td>
        <td>${releaseDate(request).toLocaleDateString("en-US")}</td>
      </tr>
    `).join("");

    requestTable.innerHTML = `
      ${reportRows || '<tr><td colspan="4" class="empty-state">No released records found for this period.</td></tr>'}
      <tr class="report-summary"><td colspan="4"><strong>Total released records:</strong> ${reportRequests.length}</td></tr>
    `;
  }
}

requestForm.addEventListener("submit", event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(requestForm).entries());

  const requests = getRequests();
  const request = {
    id: crypto.randomUUID(),
    requestNumber: `REG-${new Date().getFullYear()}-${String(requests.length + 1).padStart(4, "0")}`,
    status: "Pending",
    copies: Number(data.copies),
    fullName: data.fullName.trim(),
    studentId: data.studentId.trim(),
    dateOfBirth: data.dateOfBirth,
    courseStrand: data.courseStrand.trim(),
    lastSchoolYear: data.lastSchoolYear.trim(),
    yearGraduated: data.yearGraduated.trim(),
    contactNumber: data.contactNumber.trim(),
    email: data.email.trim(),
    documentType: data.documentType,
    purpose: data.purpose,
    notes: data.notes.trim(),
    createdAt: new Date().toISOString()
  };

  requests.push(request);
  saveRequests(requests);
  requestForm.reset();
  renderStudent();
  document.getElementById("requestConfirmationCode").textContent = request.requestNumber;
  document.getElementById("requestConfirmation").hidden = false;
  document.getElementById("requestSuccessCode").textContent = request.requestNumber;
  document.getElementById("requestSuccessModal").hidden = false;
  document.getElementById("closeRequestSuccess").focus();
});

requestLookupForm.addEventListener("submit", event => {
  event.preventDefault();
  renderStudent();
});
requestSearch.addEventListener("input", () => renderRegistrar(activeAdminView));
statusFilter.addEventListener("change", () => renderRegistrar(activeAdminView));

let pendingCancellation = null;

const cancelReasonModal = document.getElementById("cancelReasonModal");
const cancelReasonForm = document.getElementById("cancelReasonForm");
const cancelReasonInput = document.getElementById("cancelReason");
const cancelReasonError = document.getElementById("cancelReasonError");

function closeCancelReasonModal() {
  if (pendingCancellation && pendingCancellation.select) {
    pendingCancellation.select.value = pendingCancellation.previousStatus;
  }
  pendingCancellation = null;
  cancelReasonForm.reset();
  cancelReasonError.textContent = "";
  cancelReasonModal.hidden = true;
}

document.getElementById("closeCancelReason").addEventListener("click", closeCancelReasonModal);
document.getElementById("cancelReasonBack").addEventListener("click", closeCancelReasonModal);

cancelReasonForm.addEventListener("submit", event => {
  event.preventDefault();
  const reason = cancelReasonInput.value.trim();
  if (!reason) {
    cancelReasonError.textContent = "Please enter a reason for cancellation.";
    cancelReasonInput.focus();
    return;
  }
  if (!pendingCancellation) return;

  const requests = getRequests();
  const request = requests.find(item => item.id === pendingCancellation.requestId);
  if (!request) {
    closeCancelReasonModal();
    return;
  }

  request.status = "Cancelled";
  request.cancellationReason = reason;
  request.cancelledAt = new Date().toISOString();
  saveRequests(requests);
  cancelReasonModal.hidden = true;
  pendingCancellation = null;
  cancelReasonForm.reset();
  cancelReasonError.textContent = "";
  renderRegistrar(activeAdminView);
  renderStudent();
  showToast(`Request ${request.requestNumber} cancelled`);
});

requestTable.addEventListener("change", event => {
  if (!event.target.matches(".action-select")) return;
  const requests = getRequests();
  const request = requests.find(item => item.id === event.target.dataset.requestId);
  if (!request) return;
  if (event.target.value === "Cancelled") {
    pendingCancellation = {
      requestId: request.id,
      previousStatus: request.status,
      select: event.target
    };
    cancelReasonInput.value = request.cancellationReason || "";
    cancelReasonError.textContent = "";
    cancelReasonModal.hidden = false;
    cancelReasonInput.focus();
    return;
  }

  request.status = event.target.value;
  if (request.status === "Released") {
    request.releasedAt = request.releasedAt || new Date().toISOString();
  } else {
    delete request.releasedAt;
  }
  if (request.status !== "Cancelled") {
    delete request.cancellationReason;
    delete request.cancelledAt;
  }
  saveRequests(requests);
  renderRegistrar(activeAdminView);
  renderStudent();
  showToast(`Request ${request.requestNumber} updated to ${request.status}`);
});

document.getElementById("closeRequestSuccess").addEventListener("click", () => {
  document.getElementById("requestSuccessModal").hidden = true;
});

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

document.querySelectorAll(".admin-tab").forEach(tab => {
  tab.addEventListener("click", () => setView(tab.dataset.adminView));
});

const adminLoginModal = document.getElementById("adminLoginModal");
const forgotPasswordModal = document.getElementById("forgotPasswordModal");

function isAdminLoggedIn() {
  return sessionStorage.getItem("adminLoggedIn") === "true";
}

function openAdminLogin() {
  document.getElementById("adminLoginError").textContent = "";
  adminLoginModal.hidden = false;
  document.getElementById("adminUsername").focus();
}

document.getElementById("adminToggle").addEventListener("click", () => {
  if (isAdminLoggedIn()) setView(activeAdminView);
  else openAdminLogin();
});

document.getElementById("adminLogout").addEventListener("click", () => {
  document.getElementById("logoutModal").hidden = false;
  document.getElementById("cancelLogout").focus();
});

document.getElementById("cancelLogout").addEventListener("click", () => {
  document.getElementById("logoutModal").hidden = true;
});

document.getElementById("confirmLogout").addEventListener("click", () => {
  sessionStorage.removeItem("adminLoggedIn");
  document.getElementById("logoutModal").hidden = true;
  document.getElementById("adminLogout").hidden = true;
  setView("student");
  showToast("Admin logged out.");
});

document.getElementById("closeAdminLogin").addEventListener("click", () => {
  adminLoginModal.hidden = true;
});

document.getElementById("adminLoginForm").addEventListener("submit", event => {
  event.preventDefault();
  const username = document.getElementById("adminUsername").value.trim();
  const password = document.getElementById("adminPassword").value;

  if (username === "admin" && password === "admin123") {
    sessionStorage.setItem("adminLoggedIn", "true");
    adminLoginModal.hidden = true;
    document.getElementById("adminLoginForm").reset();
    setView(activeAdminView);
  } else {
    document.getElementById("adminLoginError").textContent = "Invalid username or password.";
  }
});

document.getElementById("forgotPassword").addEventListener("click", () => {
  adminLoginModal.hidden = true;
  document.getElementById("recoveryMessage").textContent = "";
  forgotPasswordModal.hidden = false;
  document.getElementById("recoveryUsername").focus();
});

document.getElementById("closeForgotPassword").addEventListener("click", () => {
  forgotPasswordModal.hidden = true;
});

document.getElementById("forgotPasswordForm").addEventListener("submit", event => {
  event.preventDefault();
  const username = document.getElementById("recoveryUsername").value.trim();
  if (username === "admin") {
    document.getElementById("recoveryMessage").textContent = "Account recovered. Username: admin | Password: admin123";
  } else {
    document.getElementById("recoveryMessage").textContent = "No admin account found for that username.";
  }
});

document.getElementById("continueWelcome").addEventListener("click", () => {
  document.getElementById("welcomeModal").classList.add("hidden");
});

renderStudent();

const now = new Date();
const reportMonth = document.getElementById("reportMonth");
const reportYear = document.getElementById("reportYear");
const reportPeriod = document.getElementById("reportPeriod");

reportMonth.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
reportYear.value = String(now.getFullYear());

function updateReportPeriodFields() {
  const byMonth = reportPeriod.value === "month";
  reportMonth.hidden = !byMonth;
  reportYear.hidden = byMonth;
  renderRegistrar(activeAdminView);
}

reportPeriod.addEventListener("change", updateReportPeriodFields);
reportMonth.addEventListener("change", () => renderRegistrar(activeAdminView));
reportYear.addEventListener("input", () => renderRegistrar(activeAdminView));

const reportPreviewModal = document.getElementById("reportPreviewModal");
const reportPreviewContent = document.getElementById("reportPreviewContent");

function closeReportPreview() {
  reportPreviewModal.hidden = true;
}

document.getElementById("printReport").addEventListener("click", () => {
  renderRegistrar("reports");
  document.getElementById("reportPreviewTitle").textContent =
    document.getElementById("printReportHeading").textContent;
  document.getElementById("reportPreviewPeriod").textContent =
    `${reportPeriod.value === "month" ? reportMonth.value : reportYear.value} · Released records`;
  const reportTable = document.querySelector(".table-card .table-wrap table").cloneNode(true);
  reportTable.removeAttribute("id");
  reportPreviewContent.replaceChildren(reportTable);
  reportPreviewModal.hidden = false;
  document.getElementById("closeReportPreview").focus();
});

document.getElementById("closeReportPreview").addEventListener("click", closeReportPreview);
document.getElementById("cancelReportPreview").addEventListener("click", closeReportPreview);
document.getElementById("confirmPrintReport").addEventListener("click", () => {
  closeReportPreview();
  window.print();
});
