
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  setDoc,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// =====================================
// FIREBASE CONFIGURATION
// =====================================

const firebaseConfig = {
  apiKey: "AIzaSyBhlOde5sNC3X6CXVpA3XzbRywp2oL5vl4",
  authDomain: "islampur-school-management.firebaseapp.com",
  projectId: "islampur-school-management",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

const studentsRef = collection(db, "students");
const teachersRef = collection(db, "teachers");
const noticesRef = collection(db, "notices");
const attendanceRef = collection(db, "attendance");

let editingStudent = null;
let editingTeacher = null;
let attendanceStudents = [];
let currentReportData = [];

// =====================================
// COMMON FUNCTIONS
// =====================================

const el = id => document.getElementById(id);

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function today() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000)
    .toISOString().slice(0, 10);
}

function message(text) {
  alert(text);
}

// =====================================
// PAGE NAVIGATION
// =====================================

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.hidden = page.id !== pageId;
  });
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// =====================================
// LOGIN
// =====================================

el("loginBtn").addEventListener("click", async () => {
  const email = el("email").value.trim();
  const password = el("password").value;

  if (!email || !password) {
    el("loginMessage").textContent =
      "ইমেইল ও পাসওয়ার্ড লিখুন";
    return;
  }

  try {
    el("loginBtn").disabled = true;
    el("loginMessage").textContent = "লগইন হচ্ছে...";

    await signInWithEmailAndPassword(auth, email, password);

    el("loginMessage").textContent = "";

  } catch (error) {
    el("loginMessage").textContent =
      "লগইন সমস্যা: " + error.message;
  } finally {
    el("loginBtn").disabled = false;
  }
});

el("password").addEventListener("keydown", event => {
  if (event.key === "Enter") el("loginBtn").click();
});

el("logoutBtn").addEventListener("click", async () => {
  if (confirm("লগআউট করতে চান?")) {
    await signOut(auth);
  }
});

// =====================================
// AUTHENTICATION
// =====================================

onAuthStateChanged(auth, async user => {
  if (user) {
    el("loginPage").hidden = true;
    el("app").hidden = false;

    el("attendanceDate").value = today();
    el("reportDate").value = today();

    try {
      await Promise.all([
        loadDashboard(),
        loadStudents(),
        loadTeachers(),
        loadNotices()
      ]);

      showPage("dashboard");

    } catch (error) {
      console.error(error);
      message("তথ্য লোড সমস্যা: " + error.message);
    }

  } else {
    el("loginPage").hidden = false;
    el("app").hidden = true;
  }
});

// =====================================
// DASHBOARD
// =====================================

async function loadDashboard() {
  const [students, teachers, notices] = await Promise.all([
    getDocs(studentsRef),
    getDocs(teachersRef),
    getDocs(noticesRef)
  ]);

  el("studentCount").textContent = students.size;
  el("teacherCount").textContent = teachers.size;
  el("noticeCount").textContent = notices.size;
}

// =====================================
// STUDENT MANAGEMENT
// =====================================

async function loadStudents() {
  const snapshot = await getDocs(studentsRef);
  const search = el("studentSearch").value.toLowerCase();

  el("studentList").innerHTML = "";

  snapshot.forEach(item => {
    const d = item.data();

    const name = d.name ?? d.studentName ?? "";
    const cls = d.className ?? d.studentClass ?? "";
    const roll = d.roll ?? d.studentRoll ?? "";
    const phone = d.phone ?? d.studentPhone ?? "";

    const text = [
      d.studentId, name, cls, roll, phone
    ].join(" ").toLowerCase();

    if (!text.includes(search)) return;

    el("studentList").innerHTML += `
      <tr>
        <td>${safe(d.studentId)}</td>
        <td>${safe(name)}</td>
        <td>${safe(cls)}</td>
        <td>${safe(roll)}</td>
        <td>${safe(phone)}</td>
        <td>
          <button data-action="edit-student"
                  data-id="${item.id}">এডিট</button>
          <button data-action="delete-student"
                  data-id="${item.id}">ডিলিট</button>
        </td>
      </tr>`;
  });

  if (!el("studentList").innerHTML) {
    el("studentList").innerHTML =
      "<tr><td colspan='6'>কোনো শিক্ষার্থী পাওয়া যায়নি</td></tr>";
  }
}

function clearStudentForm() {
  ["studentId", "studentName", "studentClass",
   "studentRoll", "studentPhone"].forEach(id => {
    el(id).value = "";
  });

  editingStudent = null;
  el("cancelStudentEdit").hidden = true;
  el("saveStudent").textContent = "শিক্ষার্থী সংরক্ষণ";
}

el("saveStudent").addEventListener("click", async () => {
  const data = {
    studentId: el("studentId").value.trim(),
    name: el("studentName").value.trim(),
    className: el("studentClass").value.trim(),
    roll: el("studentRoll").value.trim(),
    phone: el("studentPhone").value.trim()
  };

  if (!data.name || !data.className || !data.roll) {
    message("শিক্ষার্থীর নাম, শ্রেণি ও রোল লিখুন");
    return;
  }

  try {
    if (editingStudent) {
      await updateDoc(doc(db, "students", editingStudent), data);
    } else {
      await addDoc(studentsRef, {
        ...data,
        createdAt: serverTimestamp()
      });
    }

    clearStudentForm();
    await loadStudents();
    await loadDashboard();

    message("শিক্ষার্থীর তথ্য সংরক্ষণ হয়েছে");

  } catch (error) {
    message("সমস্যা: " + error.message);
  }
});

el("cancelStudentEdit").addEventListener("click", clearStudentForm);
el("studentSearch").addEventListener("input", loadStudents);

// =====================================
// TEACHER MANAGEMENT
// =====================================

async function loadTeachers() {
  const snapshot = await getDocs(teachersRef);
  const search = el("teacherSearch").value.toLowerCase();

  el("teacherList").innerHTML = "";

  snapshot.forEach(item => {
    const d = item.data();

    const name = d.name ?? d.teacherName ?? "";
    const subject = d.subject ?? d.teacherSubject ?? "";
    const phone = d.phone ?? d.teacherPhone ?? "";

    const text = [
      d.teacherId, name, subject, phone
    ].join(" ").toLowerCase();

    if (!text.includes(search)) return;

    el("teacherList").innerHTML += `
      <tr>
        <td>${safe(d.teacherId)}</td>
        <td>${safe(name)}</td>
        <td>${safe(subject)}</td>
        <td>${safe(phone)}</td>
        <td>
          <button data-action="edit-teacher"
                  data-id="${item.id}">এডিট</button>
          <button data-action="delete-teacher"
                  data-id="${item.id}">ডিলিট</button>
        </td>
      </tr>`;
  });

  if (!el("teacherList").innerHTML) {
    el("teacherList").innerHTML =
      "<tr><td colspan='5'>কোনো শিক্ষক পাওয়া যায়নি</td></tr>";
  }
}

function clearTeacherForm() {
  ["teacherId", "teacherName",
   "teacherSubject", "teacherPhone"].forEach(id => {
    el(id).value = "";
  });

  editingTeacher = null;
  el("cancelTeacherEdit").hidden = true;
  el("saveTeacher").textContent = "শিক্ষক সংরক্ষণ";
}

el("saveTeacher").addEventListener("click", async () => {
  const data = {
    teacherId: el("teacherId").value.trim(),
    name: el("teacherName").value.trim(),
    subject: el("teacherSubject").value.trim(),
    phone: el("teacherPhone").value.trim()
  };

  if (!data.name) {
    message("শিক্ষকের নাম লিখুন");
    return;
  }

  try {
    if (editingTeacher) {
      await updateDoc(doc(db, "teachers", editingTeacher), data);
    } else {
      await addDoc(teachersRef, {
        ...data,
        createdAt: serverTimestamp()
      });
    }

    clearTeacherForm();
    await loadTeachers();
    await loadDashboard();

    message("শিক্ষকের তথ্য সংরক্ষণ হয়েছে");

  } catch (error) {
    message("শিক্ষক সংরক্ষণ হয়নি: " + error.message);
  }
});

el("cancelTeacherEdit").addEventListener("click", clearTeacherForm);
el("teacherSearch").addEventListener("input", loadTeachers);

// =====================================
// EDIT AND DELETE
// =====================================

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const id = button.dataset.id;
  const action = button.dataset.action;

  try {
    if (action === "edit-student") {
      const snap = await getDocs(studentsRef);
      const item = snap.docs.find(x => x.id === id);
      if (!item) return;

      const d = item.data();

      el("studentId").value = d.studentId || "";
      el("studentName").value = d.name ?? d.studentName ?? "";
      el("studentClass").value = d.className ?? d.studentClass ?? "";
      el("studentRoll").value = d.roll ?? d.studentRoll ?? "";
      el("studentPhone").value = d.phone ?? d.studentPhone ?? "";

      editingStudent = id;
      el("cancelStudentEdit").hidden = false;
      el("saveStudent").textContent = "পরিবর্তন সংরক্ষণ";
      showPage("students");
    }

    if (action === "delete-student") {
      if (!confirm("শিক্ষার্থী মুছে ফেলবেন?")) return;

      await deleteDoc(doc(db, "students", id));
      await loadStudents();
      await loadDashboard();
    }

    if (action === "edit-teacher") {
      const snap = await getDocs(teachersRef);
      const item = snap.docs.find(x => x.id === id);
      if (!item) return;

      const d = item.data();

      el("teacherId").value = d.teacherId || "";
      el("teacherName").value = d.name ?? d.teacherName ?? "";
      el("teacherSubject").value = d.subject ?? d.teacherSubject ?? "";
      el("teacherPhone").value = d.phone ?? d.teacherPhone ?? "";

      editingTeacher = id;
      el("cancelTeacherEdit").hidden = false;
      el("saveTeacher").textContent = "পরিবর্তন সংরক্ষণ";
      showPage("teachers");
    }

    if (action === "delete-teacher") {
      if (!confirm("শিক্ষক মুছে ফেলবেন?")) return;

      await deleteDoc(doc(db, "teachers", id));
      await loadTeachers();
      await loadDashboard();
    }

    if (action === "delete-notice") {
      if (!confirm("নোটিশ মুছে ফেলবেন?")) return;

      await deleteDoc(doc(db, "notices", id));
      await loadNotices();
      await loadDashboard();
    }

  } catch (error) {
    message("সমস্যা: " + error.message);
  }
});

// =====================================
// DAILY ATTENDANCE
// =====================================

el("loadAttendance").addEventListener("click", async () => {
  const date = el("attendanceDate").value;
  const className = el("attendanceClass").value;

  if (!date) {
    message("তারিখ নির্বাচন করুন");
    return;
  }

  try {
    const studentQuery = query(
      studentsRef,
      where("className", "==", className)
    );

    const [studentSnapshot, attendanceSnapshot] = await Promise.all([
      getDocs(studentQuery),
      getDocs(query(attendanceRef, where("date", "==", date)))
    ]);

    const saved = {};

    attendanceSnapshot.forEach(item => {
      const d = item.data();
      if (d.className === className) {
        saved[d.studentDocId] = d.status;
      }
    });

    attendanceStudents = studentSnapshot.docs.map(item => {
      const d = item.data();

      return {
        id: item.id,
        studentId: d.studentId || "",
        name: d.name ?? d.studentName ?? "",
        className: d.className ?? d.studentClass ?? "",
        roll: d.roll ?? d.studentRoll ?? ""
      };
    });

    el("attendanceList").innerHTML = "";

    attendanceStudents.forEach(student => {
      const status = saved[student.id] || "present";

      el("attendanceList").innerHTML += `
        <tr data-student="${safe(student.id)}">
          <td>${safe(student.name)}</td>
          <td>${safe(student.roll)}</td>
          <td>
            <select class="attendance-status">
              <option value="present"
                ${status === "present" ? "selected" : ""}>
                উপস্থিত
              </option>
              <option value="absent"
                ${status === "absent" ? "selected" : ""}>
                অনুপস্থিত
              </option>
            </select>
          </td>
        </tr>`;
    });

    if (!attendanceStudents.length) {
      el("attendanceList").innerHTML =
        "<tr><td colspan='3'>এই শ্রেণিতে শিক্ষার্থী নেই</td></tr>";
    }

  } catch (error) {
    message("হাজিরা লোড হয়নি: " + error.message);
  }
});

// Save Attendance
el("saveAttendance").addEventListener("click", async () => {
  const date = el("attendanceDate").value;
  const className = el("attendanceClass").value;

  if (!date || !attendanceStudents.length) {
    message("আগে শিক্ষার্থী দেখুন");
    return;
  }

  try {
    const batch = writeBatch(db);

    attendanceStudents.forEach(student => {
      const row = document.querySelector(
        `[data-student="${CSS.escape(student.id)}"]`
      );

      if (!row) return;

      const status = row.querySelector(".attendance-status").value;

      const attendanceId = encodeURIComponent(
        `${date}_${className}_${student.id}`
      );

      batch.set(doc(db, "attendance", attendanceId), {
        studentDocId: student.id,
        studentId: student.studentId,
        name: student.name,
        roll: student.roll,
        className,
        date,
        status,
        updatedAt: serverTimestamp()
      });
    });

    await batch.commit();

    message("হাজিরা সফলভাবে সংরক্ষণ হয়েছে");

  } catch (error) {
    message("হাজিরা সংরক্ষণ হয়নি: " + error.message);
  }
});

// =====================================
// ATTENDANCE REPORT
// =====================================

el("searchAttendanceReport").addEventListener("click", async () => {
  const date = el("reportDate").value;
  const className = el("reportClass").value;

  if (!date) {
    message("তারিখ নির্বাচন করুন");
    return;
  }

  const list = el("attendanceReportList");

  list.innerHTML =
    "<tr><td colspan='3'>রিপোর্ট লোড হচ্ছে...</td></tr>";

  try {
    const q = query(
      attendanceRef,
      where("date", "==", date)
    );

    const snapshot = await getDocs(q);

    currentReportData = [];

    snapshot.forEach(item => {
      const d = item.data();

      if (d.className === className) {
        currentReportData.push({
          name: d.name || "",
          roll: d.roll || "",
          status: d.status === "present"
            ? "উপস্থিত"
            : "অনুপস্থিত"
        });
      }
    });

    currentReportData.sort((a, b) =>
      a.roll.localeCompare(b.roll, "bn", { numeric: true })
    );

    let present = 0;
    let absent = 0;

    list.innerHTML = "";

    currentReportData.forEach(d => {
      if (d.status === "উপস্থিত") present++;
      else absent++;

      list.innerHTML += `
        <tr>
          <td>${safe(d.name)}</td>
          <td>${safe(d.roll)}</td>
          <td>${d.status}</td>
        </tr>`;
    });

    el("reportTotal").textContent = currentReportData.length;
    el("reportPresent").textContent = present;
    el("reportAbsent").textContent = absent;

    if (!currentReportData.length) {
      list.innerHTML =
        "<tr><td colspan='3'>কোনো হাজিরার তথ্য পাওয়া যায়নি</td></tr>";
    }

  } catch (error) {
    currentReportData = [];

    list.innerHTML = `
      <tr><td colspan="3">রিপোর্ট সমস্যা: ${safe(error.message)}</td></tr>`;
  }
});

// =====================================
// PRINT REPORT
// =====================================

el("printAttendanceReport").addEventListener("click", () => {
  if (!currentReportData.length) {
    message("আগে রিপোর্ট দেখুন");
    return;
  }

  const date = el("reportDate").value;
  const className = el("reportClass").value;

  const rows = currentReportData.map(d => `
    <tr>
      <td>${safe(d.name)}</td>
      <td>${safe(d.roll)}</td>
      <td>${d.status}</td>
    </tr>
  `).join("");

  const win = window.open("", "_blank");

  if (!win) {
    message("ব্রাউজারে পপ-আপ অনুমতি দিন");
    return;
  }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>হাজিরা রিপোর্ট</title>
      <style>
        body { font-family: sans-serif; padding: 25px; }
        h2, p { text-align: center; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #333; padding: 9px; }
      </style>
    </head>
    <body>
      <h2>ইসলামপুর উচ্চ বিদ্যালয়</h2>
      <p>হাজিরা রিপোর্ট</p>
      <p>শ্রেণি: ${safe(className)} | তারিখ: ${safe(date)}</p>
      <table>
        <thead>
          <tr><th>নাম</th><th>রোল</th><th>অবস্থা</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <script>
        window.onload = function() { window.print(); };
      <\/script>
    </body>
    </html>
  `);

  win.document.close();
});

// =====================================
// PDF DOWNLOAD
// =====================================

el("downloadPDF").addEventListener("click", () => {
  if (!currentReportData.length) {
    message("আগে রিপোর্ট দেখুন");
    return;
  }

  if (!window.jspdf || !window.jspdf.jsPDF) {
    message("PDF লাইব্রেরি লোড হয়নি। ইন্টারনেট পরীক্ষা করুন।");
    return;
  }

  const date = el("reportDate").value;
  const className = el("reportClass").value;

  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF();

  pdf.setFontSize(16);
  pdf.text("Islam Pur High School", 14, 15);

  pdf.setFontSize(12);
  pdf.text("Attendance Report", 14, 23);
  pdf.text("Date: " + date, 14, 31);
  pdf.text("Class: " + className, 14, 39);

  pdf.autoTable({
    startY: 46,
    head: [["Student Name", "Roll", "Status"]],
    body: currentReportData.map(d => [
      d.name,
      d.roll,
      d.status
    ])
  });

  pdf.save("attendance-report-" + date + ".pdf");
});

// =====================================
// EXCEL DOWNLOAD
// =====================================

el("downloadExcel").addEventListener("click", () => {
  if (!currentReportData.length) {
    message("আগে রিপোর্ট দেখুন");
    return;
  }

  if (!window.XLSX) {
    message("Excel লাইব্রেরি লোড হয়নি");
    return;
  }

  const date = el("reportDate").value;
  const className = el("reportClass").value;

  const data = [
    ["ইসলামপুর উচ্চ বিদ্যালয়"],
    ["হাজিরা রিপোর্ট"],
    ["তারিখ", date],
    ["শ্রেণি", className],
    [],
    ["শিক্ষার্থীর নাম", "রোল", "অবস্থা"]
  ];

  currentReportData.forEach(d => {
    data.push([d.name, d.roll, d.status]);
  });

  const worksheet = XLSX.utils.aoa_to_sheet(data);
  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    "হাজিরা রিপোর্ট"
  );

  XLSX.writeFile(
    workbook,
    "islampur-attendance-" + date + ".xlsx"
  );
});

// =====================================
// NOTICE MANAGEMENT
// =====================================

async function loadNotices() {
  const snapshot = await getDocs(noticesRef);

  el("noticeList").innerHTML = "";

  snapshot.forEach(item => {
    const d = item.data();

    el("noticeList").innerHTML += `
      <div class="notice-item">
        <h3>${safe(d.title)}</h3>
        <p>${safe(d.text)}</p>
        <button data-action="delete-notice"
                data-id="${item.id}">নোটিশ মুছুন</button>
      </div>`;
  });
}

el("saveNotice").addEventListener("click", async () => {
  const title = el("noticeTitle").value.trim();
  const text = el("noticeText").value.trim();

  if (!title || !text) {
    message("নোটিশের শিরোনাম ও বিস্তারিত লিখুন");
    return;
  }

  try {
    await addDoc(noticesRef, {
      title,
      text,
      createdAt: serverTimestamp()
    });

    el("noticeTitle").value = "";
    el("noticeText").value = "";

    await loadNotices();
    await loadDashboard();

    message("নোটিশ প্রকাশ হয়েছে");

  } catch (error) {
    message("নোটিশ প্রকাশ হয়নি: " + error.message);
  }
});

console.log("IslamPur School Management System Loaded");
