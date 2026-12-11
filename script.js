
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
  doc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// =================================
// FIREBASE CONFIGURATION
// =================================

const firebaseConfig = {
  apiKey: "AIzaSyBhlOde5sNC3X6CXVpA3XzbRywp2oL5vl4",
  authDomain: "islampur-school-management.firebaseapp.com",
  databaseURL: "https://islampur-school-management-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "islampur-school-management",
  storageBucket: "islampur-school-management.firebasestorage.app",
  messagingSenderId: "333169724117",
  appId: "1:333169724117:web:38de197622db607040f05c",
  measurementId: "G-CYFVXT35ZF"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// =================================
// HTML ELEMENTS
// =================================

const $ = id => document.getElementById(id);

const loginPage = $("loginPage");
const mainApp = $("app");
const loginBtn = $("loginBtn");
const logoutBtn = $("logoutBtn");
const loginMessage = $("loginMessage");

let students = [];
let teachers = [];
let editingStudentId = null;
let editingTeacherId = null;

// =================================
// COMMON MESSAGE
// =================================

function message(text, color = "red") {
  if (loginMessage) {
    loginMessage.textContent = text;
    loginMessage.style.color = color;
  }
}

// =================================
// LOGIN SYSTEM
// =================================

loginBtn?.addEventListener("click", async () => {
  const email = $("email").value.trim();
  const password = $("password").value;

  if (!email || !password) {
    message("ইমেইল ও পাসওয়ার্ড লিখুন।");
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = "লগইন হচ্ছে...";

  try {
    await signInWithEmailAndPassword(auth, email, password);
    message("লগইন সফল হয়েছে।", "green");
  } catch (error) {
    console.error(error);

    const errors = {
      "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড ভুল।",
      "auth/user-not-found": "অ্যাকাউন্ট পাওয়া যায়নি।",
      "auth/wrong-password": "পাসওয়ার্ড ভুল।",
      "auth/api-key-not-valid": "Firebase API Key ভুল।",
      "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
    };

    message(errors[error.code] || error.code);
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "লগইন করুন";
  }
});

// =================================
// AUTHENTICATION CHECK
// =================================

onAuthStateChanged(auth, async user => {
  if (user) {
    loginPage.style.display = "none";
    mainApp.style.display = "block";

    await loadAllData();
  } else {
    loginPage.style.display = "flex";
    mainApp.style.display = "none";
  }
});

// =================================
// LOGOUT
// =================================

logoutBtn?.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    alert("লগআউট সমস্যা: " + error.message);
  }
});

// =================================
// PAGE NAVIGATION
// =================================

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    const pageId = button.dataset.page;

    document.querySelectorAll(".page").forEach(page => {
      page.hidden = page.id !== pageId;
    });

    if (pageId === "attendance") {
      loadAttendanceStudents();
    }
  });
});

// =================================
// COMMON TABLE HELPERS
// =================================

function makeCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value ?? "";
  row.appendChild(cell);
  return cell;
}

function makeActionButton(text, callback) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.addEventListener("click", callback);
  return button;
}

// =================================
// LOAD ALL DATA
// =================================

async function loadAllData() {
  try {
    await Promise.all([
      loadStudents(),
      loadTeachers(),
      loadNotices()
    ]);

    updateDashboard();

  } catch (error) {
    console.error("Data loading error:", error);
    alert("তথ্য লোড হয়নি: " + error.message);
  }
}

// =================================
// STUDENT MANAGEMENT
// =================================

async function loadStudents() {
  const snapshot = await getDocs(collection(db, "students"));

  students = snapshot.docs.map(item => ({
    docId: item.id,
    ...item.data()
  }));

  renderStudents();
  updateDashboard();
}

function renderStudents() {
  const list = $("studentList");
  list.replaceChildren();

  const search = $("studentSearch")?.value
    .trim().toLowerCase() || "";

  const filtered = students.filter(s =>
    [s.studentId, s.name, s.studentClass, s.roll, s.phone]
      .some(value => String(value || "").toLowerCase().includes(search))
  );

  filtered.forEach(student => {
    const row = document.createElement("tr");

    makeCell(row, student.studentId);
    makeCell(row, student.name);
    makeCell(row, student.studentClass);
    makeCell(row, student.roll);
    makeCell(row, student.phone);

    const actions = document.createElement("td");

    actions.appendChild(makeActionButton("সম্পাদনা", () => {
      editingStudentId = student.docId;

      $("studentId").value = student.studentId || "";
      $("studentName").value = student.name || "";
      $("studentClass").value = student.studentClass || "";
      $("studentRoll").value = student.roll || "";
      $("studentPhone").value = student.phone || "";

      $("saveStudent").textContent = "পরিবর্তন সংরক্ষণ";
      $("cancelStudentEdit").hidden = false;
    }));

    actions.appendChild(makeActionButton("মুছুন", async () => {
      if (!confirm("এই শিক্ষার্থীর তথ্য মুছে ফেলবেন?")) return;

      try {
        await deleteDoc(doc(db, "students", student.docId));
        await loadStudents();
      } catch (error) {
        alert("মুছতে সমস্যা: " + error.message);
      }
    }));

    row.appendChild(actions);
    list.appendChild(row);
  });
}

$("saveStudent")?.addEventListener("click", async () => {
  const id = $("studentId").value.trim();
  const name = $("studentName").value.trim();
  const studentClass = $("studentClass").value.trim();
  const roll = $("studentRoll").value.trim();
  const phone = $("studentPhone").value.trim();

  if (!id || !name || !studentClass || !roll) {
    alert("শিক্ষার্থীর আইডি, নাম, শ্রেণি ও রোল লিখুন।");
    return;
  }

  try {
    const targetId = editingStudentId || id;

    await setDoc(doc(db, "students", targetId), {
      studentId: id,
      name,
      studentClass,
      roll,
      phone,
      updatedAt: serverTimestamp()
    }, { merge: true });

    alert("শিক্ষার্থীর তথ্য সংরক্ষণ হয়েছে।");

    resetStudentForm();
    await loadStudents();

  } catch (error) {
    console.error(error);
    alert("শিক্ষার্থী সংরক্ষণ হয়নি: " + error.message);
  }
});

function resetStudentForm() {
  editingStudentId = null;

  ["studentId", "studentName", "studentClass",
   "studentRoll", "studentPhone"].forEach(id => {
    $(id).value = "";
  });

  $("saveStudent").textContent = "শিক্ষার্থী সংরক্ষণ";
  $("cancelStudentEdit").hidden = true;
}

$("cancelStudentEdit")?.addEventListener("click", resetStudentForm);

$("studentSearch")?.addEventListener("input", renderStudents);

// =================================
// TEACHER MANAGEMENT
// =================================

async function loadTeachers() {
  const snapshot = await getDocs(collection(db, "teachers"));

  teachers = snapshot.docs.map(item => ({
    docId: item.id,
    ...item.data()
  }));

  renderTeachers();
  updateDashboard();
}

function renderTeachers() {
  const list = $("teacherList");
  list.replaceChildren();

  const search = $("teacherSearch")?.value
    .trim().toLowerCase() || "";

  const filtered = teachers.filter(t =>
    [t.teacherId, t.name, t.subject, t.phone]
      .some(value => String(value || "").toLowerCase().includes(search))
  );

  filtered.forEach(teacher => {
    const row = document.createElement("tr");

    makeCell(row, teacher.teacherId);
    makeCell(row, teacher.name);
    makeCell(row, teacher.subject);
    makeCell(row, teacher.phone);

    const actions = document.createElement("td");

    actions.appendChild(makeActionButton("সম্পাদনা", () => {
      editingTeacherId = teacher.docId;

      $("teacherId").value = teacher.teacherId || "";
      $("teacherName").value = teacher.name || "";
      $("teacherSubject").value = teacher.subject || "";
      $("teacherPhone").value = teacher.phone || "";

      $("saveTeacher").textContent = "পরিবর্তন সংরক্ষণ";
      $("cancelTeacherEdit").hidden = false;
    }));

    actions.appendChild(makeActionButton("মুছুন", async () => {
      if (!confirm("এই শিক্ষকের তথ্য মুছে ফেলবেন?")) return;

      try {
        await deleteDoc(doc(db, "teachers", teacher.docId));
        await loadTeachers();
      } catch (error) {
        alert("মুছতে সমস্যা: " + error.message);
      }
    }));

    row.appendChild(actions);
    list.appendChild(row);
  });
}

$("saveTeacher")?.addEventListener("click", async () => {
  const id = $("teacherId").value.trim();
  const name = $("teacherName").value.trim();
  const subject = $("teacherSubject").value.trim();
  const phone = $("teacherPhone").value.trim();

  if (!id || !name || !subject) {
    alert("শিক্ষক আইডি, নাম ও বিষয় লিখুন।");
    return;
  }

  try {
    const targetId = editingTeacherId || id;

    await setDoc(doc(db, "teachers", targetId), {
      teacherId: id,
      name,
      subject,
      phone,
      updatedAt: serverTimestamp()
    }, { merge: true });

    alert("শিক্ষকের তথ্য সংরক্ষণ হয়েছে।");

    resetTeacherForm();
    await loadTeachers();

  } catch (error) {
    console.error(error);
    alert("শিক্ষক সংরক্ষণ হয়নি: " + error.message);
  }
});

function resetTeacherForm() {
  editingTeacherId = null;

  ["teacherId", "teacherName", "teacherSubject",
   "teacherPhone"].forEach(id => {
    $(id).value = "";
  });

  $("saveTeacher").textContent = "শিক্ষক সংরক্ষণ";
  $("cancelTeacherEdit").hidden = true;
}

$("cancelTeacherEdit")?.addEventListener("click", resetTeacherForm);

$("teacherSearch")?.addEventListener("input", renderTeachers);

// =================================
// DASHBOARD COUNTS
// =================================

function updateDashboard() {
  $("studentCount").textContent = students.length;
  $("teacherCount").textContent = teachers.length;
  $("noticeCount").textContent = $("noticeList").children.length;
}

// =================================
// NOTICE MANAGEMENT
// =================================

async function loadNotices() {
  const snapshot = await getDocs(collection(db, "notices"));

  const list = $("noticeList");
  list.replaceChildren();

  snapshot.forEach(item => {
    const data = item.data();

    const box = document.createElement("div");
    const title = document.createElement("h3");
    const content = document.createElement("p");

    title.textContent = data.title || "";
    content.textContent = data.text || "";

    box.append(title, content);

    box.appendChild(makeActionButton("মুছুন", async () => {
      if (!confirm("নোটিশটি মুছে ফেলবেন?")) return;

      try {
        await deleteDoc(doc(db, "notices", item.id));
        await loadNotices();
      } catch (error) {
        alert(error.message);
      }
    }));

    list.appendChild(box);
  });

  updateDashboard();
}

$("saveNotice")?.addEventListener("click", async () => {
  const title = $("noticeTitle").value.trim();
  const text = $("noticeText").value.trim();

  if (!title || !text) {
    alert("নোটিশের শিরোনাম ও বিস্তারিত লিখুন।");
    return;
  }

  try {
    await addDoc(collection(db, "notices"), {
      title,
      text,
      createdAt: serverTimestamp()
    });

    $("noticeTitle").value = "";
    $("noticeText").value = "";

    alert("নোটিশ প্রকাশ হয়েছে।");
    await loadNotices();

  } catch (error) {
    alert("নোটিশ প্রকাশ হয়নি: " + error.message);
  }
});

// =================================
// ATTENDANCE MANAGEMENT
// =================================

async function loadAttendanceStudents() {
  const date = $("attendanceDate").value;
  const studentClass = $("attendanceClass").value;
  const list = $("attendanceList");

  list.replaceChildren();

  if (!date) {
    alert("প্রথমে তারিখ নির্বাচন করুন।");
    return;
  }

  try {
    const snapshot = await getDocs(collection(db, "students"));

    const filtered = snapshot.docs
      .map(item => ({ docId: item.id, ...item.data() }))
      .filter(s => s.studentClass === studentClass);

    if (!filtered.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 3;
      cell.textContent = "এই শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি।";
      row.appendChild(cell);
      list.appendChild(row);
      return;
    }

    filtered.forEach(student => {
      const row = document.createElement("tr");

      makeCell(row, student.name);
      makeCell(row, student.roll);

      const cell = document.createElement("td");
      const checkbox = document.createElement("input");

      checkbox.type = "checkbox";
      checkbox.checked = true;
      checkbox.dataset.studentId = student.docId;

      cell.appendChild(checkbox);
      row.appendChild(cell);
      list.appendChild(row);
    });

  } catch (error) {
    alert("শিক্ষার্থী লোড হয়নি: " + error.message);
  }
}

$("loadAttendance")?.addEventListener("click", loadAttendanceStudents);

$("saveAttendance")?.addEventListener("click", async () => {
  const date = $("attendanceDate").value;
  const studentClass = $("attendanceClass").value;

  if (!date) {
    alert("তারিখ নির্বাচন করুন।");
    return;
  }

  const checkboxes = document.querySelectorAll(
    "#attendanceList input[type=checkbox]"
  );

  if (!checkboxes.length) {
    alert("আগে শিক্ষার্থীদের তালিকা দেখুন।");
    return;
  }

  try {
    for (const checkbox of checkboxes) {
      const student = students.find(
        s => s.docId === checkbox.dataset.studentId
      );

      if (!student) continue;

      const attendanceId = encodeURIComponent(
        `${date}_${studentClass}_${student.docId}`
      );

      await setDoc(doc(db, "attendance", attendanceId), {
        date,
        studentId: student.docId,
        studentName: student.name,
        studentClass,
        roll: student.roll,
        status: checkbox.checked ? "উপস্থিত" : "অনুপস্থিত",
        updatedAt: serverTimestamp()
      });
    }

    alert("হাজিরা সংরক্ষণ হয়েছে।");

  } catch (error) {
    console.error(error);
    alert("হাজিরা সংরক্ষণ হয়নি: " + error.message);
  }
});

// =================================
// DEFAULT DATE
// =================================

if ($("attendanceDate")) {
  const today = new Date();
  const localDate = new Date(
    today.getTime() - today.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);

  $("attendanceDate").value = localDate;
}

console.log("ইসলামপুর উচ্চ বিদ্যালয় সফটওয়্যার প্রস্তুত।");
