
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
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyBhlOde5sNC3X6CXVpA3XzbRywp2oL5vl4",
  authDomain: "islampur-school-management.firebaseapp.com",
  projectId: "islampur-school-management",
  storageBucket: "islampur-school-management.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const appFirebase = initializeApp(firebaseConfig);
const auth = getAuth(appFirebase);
const db = getFirestore(appFirebase);

// Collections
const studentsRef = collection(db, "students");
const teachersRef = collection(db, "teachers");
const noticesRef = collection(db, "notices");
const attendanceRef = collection(db, "attendance");

let editingStudent = null;
let editingTeacher = null;
let attendanceStudents = [];

// HTML নিরাপদে দেখানোর জন্য
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function el(id) {
  return document.getElementById(id);
}

// Login
el("loginBtn").addEventListener("click", async () => {
  const email = el("email").value.trim();
  const password = el("password").value;

  if (!email || !password) {
    el("loginMessage").textContent = "ইমেইল ও পাসওয়ার্ড দিন";
    return;
  }

  try {
    el("loginBtn").disabled = true;
    el("loginMessage").textContent = "লগইন হচ্ছে...";

    await signInWithEmailAndPassword(auth, email, password);

    el("loginMessage").textContent = "";

  } catch (error) {
    el("loginMessage").textContent = "লগইন সমস্যা: " + error.message;
  } finally {
    el("loginBtn").disabled = false;
  }
});

// Enter চাপলেও Login
el("password").addEventListener("keydown", e => {
  if (e.key === "Enter") el("loginBtn").click();
});

// Logout
el("logoutBtn").addEventListener("click", async () => {
  await signOut(auth);
});

// Authentication Check
onAuthStateChanged(auth, async user => {
  if (user) {
    el("loginPage").style.display = "none";
    el("app").style.display = "block";

    await loadDashboard();
    await loadStudents();
    await loadTeachers();
    await loadNotices();

    showPage("dashboard");

  } else {
    el("loginPage").style.display = "flex";
    el("app").style.display = "none";
  }
});

// Page Navigation
function showPage(page) {
  document.querySelectorAll(".page").forEach(section => {
    section.hidden = section.id !== page;
  });
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// Dashboard
async function loadDashboard() {
  try {
    const [s, t, n] = await Promise.all([
      getDocs(studentsRef),
      getDocs(teachersRef),
      getDocs(noticesRef)
    ]);

    el("studentCount").textContent = s.size;
    el("teacherCount").textContent = t.size;
    el("noticeCount").textContent = n.size;

  } catch (error) {
    console.error("Dashboard:", error);
  }
}

// ===========================
// STUDENT MANAGEMENT
// ===========================

async function loadStudents() {
  try {
    const snapshot = await getDocs(studentsRef);
    const search = el("studentSearch").value.toLowerCase();

    el("studentList").innerHTML = "";

    snapshot.forEach(item => {
      const d = item.data();

      const text = [
        d.studentId, d.name, d.className,
        d.roll, d.phone
      ].join(" ").toLowerCase();

      if (!text.includes(search)) return;

      el("studentList").innerHTML += `
        <tr>
          <td>${safe(d.studentId)}</td>
          <td>${safe(d.name)}</td>
          <td>${safe(d.className)}</td>
          <td>${safe(d.roll)}</td>
          <td>${safe(d.phone)}</td>
          <td>
            <button data-action="edit-student"
              data-id="${item.id}">এডিট</button>
            <button data-action="delete-student"
              data-id="${item.id}">ডিলিট</button>
          </td>
        </tr>`;
    });

  } catch (error) {
    alert("শিক্ষার্থী লোড হয়নি: " + error.message);
  }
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
    alert("নাম, শ্রেণি ও রোল দিন");
    return;
  }

  try {
    if (editingStudent) {
      await updateDoc(doc(db, "students", editingStudent), data);
      editingStudent = null;
    } else {
      await addDoc(studentsRef, {
        ...data,
        createdAt: serverTimestamp()
      });
    }

    clearStudentForm();
    await loadStudents();
    await loadDashboard();

    alert("শিক্ষার্থীর তথ্য সংরক্ষণ হয়েছে");

  } catch (error) {
    alert("সমস্যা: " + error.message);
  }
});

function clearStudentForm() {
  ["studentId", "studentName", "studentClass",
   "studentRoll", "studentPhone"].forEach(id => {
    el(id).value = "";
  });

  editingStudent = null;
  el("cancelStudentEdit").hidden = true;
  el("saveStudent").textContent = "শিক্ষার্থী সংরক্ষণ";
}

el("cancelStudentEdit").addEventListener("click", clearStudentForm);

el("studentSearch").addEventListener("input", loadStudents);

// ===========================
// TEACHER MANAGEMENT
// ===========================

async function loadTeachers() {
  try {
    const snapshot = await getDocs(teachersRef);
    const search = el("teacherSearch").value.toLowerCase();

    el("teacherList").innerHTML = "";

    snapshot.forEach(item => {
      const d = item.data();

      const text = [
        d.teacherId, d.name, d.subject, d.phone
      ].join(" ").toLowerCase();

      if (!text.includes(search)) return;

      el("teacherList").innerHTML += `
        <tr>
          <td>${safe(d.teacherId)}</td>
          <td>${safe(d.name)}</td>
          <td>${safe(d.subject)}</td>
          <td>${safe(d.phone)}</td>
          <td>
            <button data-action="edit-teacher"
              data-id="${item.id}">এডিট</button>
            <button data-action="delete-teacher"
              data-id="${item.id}">ডিলিট</button>
          </td>
        </tr>`;
    });

  } catch (error) {
    alert("শিক্ষক লোড হয়নি: " + error.message);
  }
}

el("saveTeacher").addEventListener("click", async () => {
  const data = {
    teacherId: el("teacherId").value.trim(),
    name: el("teacherName").value.trim(),
    subject: el("teacherSubject").value.trim(),
    phone: el("teacherPhone").value.trim()
  };

  if (!data.name) {
    alert("শিক্ষকের নাম লিখুন");
    return;
  }

  try {
    if (editingTeacher) {
      await updateDoc(doc(db, "teachers", editingTeacher), data);
      editingTeacher = null;
    } else {
      await addDoc(teachersRef, {
        ...data,
        createdAt: serverTimestamp()
      });
    }

    clearTeacherForm();
    await loadTeachers();
    await loadDashboard();

    alert("শিক্ষকের তথ্য সংরক্ষণ হয়েছে");

  } catch (error) {
    alert("শিক্ষক সংরক্ষণ হয়নি: " + error.message);
  }
});

function clearTeacherForm() {
  ["teacherId", "teacherName",
   "teacherSubject", "teacherPhone"].forEach(id => {
    el(id).value = "";
  });

  editingTeacher = null;
  el("cancelTeacherEdit").hidden = true;
  el("saveTeacher").textContent = "শিক্ষক সংরক্ষণ";
}

el("cancelTeacherEdit").addEventListener("click", clearTeacherForm);

el("teacherSearch").addEventListener("input", loadTeachers);

// ===========================
// EDIT AND DELETE
// ===========================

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
      el("studentName").value = d.name || "";
      el("studentClass").value = d.className || "";
      el("studentRoll").value = d.roll || "";
      el("studentPhone").value = d.phone || "";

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
      el("teacherName").value = d.name || "";
      el("teacherSubject").value = d.subject || "";
      el("teacherPhone").value = d.phone || "";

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
    alert("সমস্যা: " + error.message);
  }
});

// ===========================
// DAILY ATTENDANCE
// ===========================

el("attendanceDate").value =
  new Date().toLocaleDateString("en-CA");

el("reportDate").value =
  new Date().toLocaleDateString("en-CA");

el("loadAttendance").addEventListener("click", async () => {
  const className = el("attendanceClass").value;
  const date = el("attendanceDate").value;

  if (!date) {
    alert("তারিখ নির্বাচন করুন");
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

    attendanceStudents = studentSnapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    el("attendanceList").innerHTML = "";

    attendanceStudents.forEach(student => {
      const status = saved[student.id] || "present";

      el("attendanceList").innerHTML += `
        <tr data-student="${student.id}">
          <td>${safe(student.name)}</td>
          <td>${safe(student.roll)}</td>
          <td>
            <select class="attendance-status">
              <option value="present" ${status === "present" ? "selected" : ""}>
                উপস্থিত
              </option>
              <option value="absent" ${status === "absent" ? "selected" : ""}>
                অনুপস্থিত
              </option>
            </select>
          </td>
        </tr>`;
    });

    if (attendanceStudents.length === 0) {
      el("attendanceList").innerHTML =
        "<tr><td colspan='3'>এই শ্রেণিতে শিক্ষার্থী পাওয়া যায়নি</td></tr>";
    }

  } catch (error) {
    alert("শিক্ষার্থী লোড হয়নি: " + error.message);
  }
});

// Save Attendance
el("saveAttendance").addEventListener("click", async () => {
  const date = el("attendanceDate").value;
  const className = el("attendanceClass").value;

  if (!date || attendanceStudents.length === 0) {
    alert("আগে শিক্ষার্থী দেখুন");
    return;
  }

  try {
    const batch = writeBatch(db);

    attendanceStudents.forEach(student => {
      const row = document.querySelector(
        `[data-student="${student.id}"]`
      );

      if (!row) return;

      const status = row.querySelector(
        ".attendance-status"
      ).value;

      const attendanceId =
        `${date}_${className}_${student.id}`;

      const attendanceDoc = doc(
        db, "attendance", attendanceId
      );

      batch.set(attendanceDoc, {
        studentDocId: student.id,
        studentId: student.studentId || "",
        name: student.name || "",
        roll: student.roll || "",
        className,
        date,
        status,
        updatedAt: serverTimestamp()
      });
    });

    await batch.commit();

    alert("হাজিরা সফলভাবে সংরক্ষণ হয়েছে");

  } catch (error) {
    alert("হাজিরা সংরক্ষণ হয়নি: " + error.message);
  }
});

// ===========================
// ATTENDANCE REPORT
// ===========================

el("searchAttendanceReport").addEventListener("click", async () => {
  const date = el("reportDate").value;
  const className = el("reportClass").value;

  if (!date) {
    alert("অনুগ্রহ করে তারিখ নির্বাচন করুন");
    return;
  }

  const reportList = el("attendanceReportList");

  reportList.innerHTML =
    "<tr><td colspan='3'>রিপোর্ট লোড হচ্ছে...</td></tr>";

  try {
    // তারিখ অনুযায়ী তথ্য সংগ্রহ
    const q = query(
      attendanceRef,
      where("date", "==", date)
    );

    const snapshot = await getDocs(q);

    let total = 0;
    let present = 0;
    let absent = 0;

    reportList.innerHTML = "";

    snapshot.forEach(item => {
      const d = item.data();

      if (d.className !== className) return;

      total++;

      if (d.status === "present") {
        present++;
      } else {
        absent++;
      }

      reportList.innerHTML += `
        <tr>
          <td>${safe(d.name)}</td>
          <td>${safe(d.roll)}</td>
          <td>
            ${d.status === "present" ? "উপস্থিত" : "অনুপস্থিত"}
          </td>
        </tr>`;
    });

    el("reportTotal").textContent = total;
    el("reportPresent").textContent = present;
    el("reportAbsent").textContent = absent;

    if (total === 0) {
      reportList.innerHTML =
        "<tr><td colspan='3'>এই তারিখে কোনো হাজিরার তথ্য পাওয়া যায়নি</td></tr>";
    }

  } catch (error) {
    console.error("Attendance Report:", error);

    reportList.innerHTML = `
      <tr>
        <td colspan="3">রিপোর্ট লোড হয়নি: ${safe(error.message)}</td>
      </tr>`;
  }
});

// Print Report
el("printAttendanceReport").addEventListener("click", () => {
  window.print();
});

// ===========================
// NOTICE MANAGEMENT
// ===========================

async function loadNotices() {
  try {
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

  } catch (error) {
    console.error("Notices:", error);
  }
}

el("saveNotice").addEventListener("click", async () => {
  const title = el("noticeTitle").value.trim();
  const text = el("noticeText").value.trim();

  if (!title || !text) {
    alert("নোটিশের শিরোনাম ও বিস্তারিত লিখুন");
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

    alert("নোটিশ প্রকাশ হয়েছে");

  } catch (error) {
    alert("নোটিশ প্রকাশ হয়নি: " + error.message);
  }
});

console.log("ইসলামপুর উচ্চ বিদ্যালয় ম্যানেজমেন্ট সফটওয়্যার চালু হয়েছে");
