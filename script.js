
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
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// Firebase configuration
// Firebase Console > Project settings > Your apps থেকে
// নিজের সম্পূর্ণ Web App configuration বসাবেন।

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "islampur-school-management.firebaseapp.com",
  projectId: "islampur-school-management",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const appFirebase = initializeApp(firebaseConfig);
const auth = getAuth(appFirebase);
const db = getFirestore(appFirebase);

const $ = id => document.getElementById(id);

let students = [];
let teachers = [];
let notices = [];

let editingStudent = null;
let editingTeacher = null;

function message(id, text) {
  $(id).textContent = text;
}

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// LOGIN
$("loginBtn").addEventListener("click", async () => {
  const email = $("email").value.trim();
  const password = $("password").value;

  if (!email || !password) {
    message("loginMessage", "ইমেইল ও পাসওয়ার্ড দিন।");
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    message("loginMessage", "");
  } catch (error) {
    message("loginMessage", "লগইন হয়নি: " + error.message);
  }
});

// LOGOUT
$("logoutBtn").addEventListener("click", async () => {
  await signOut(auth);
});

// AUTH CHECK
onAuthStateChanged(auth, async user => {
  if (user) {
    $("loginPage").style.display = "none";
    $("app").style.display = "block";
    await loadAllData();
    showPage("dashboard");
  } else {
    $("loginPage").style.display = "flex";
    $("app").style.display = "none";
  }
});

// PAGE NAVIGATION
function showPage(page) {
  document.querySelectorAll(".page").forEach(section => {
    section.hidden = section.id !== page;
  });
}

document.querySelectorAll("aside button").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// LOAD ALL DATA
async function loadAllData() {
  try {
    await Promise.all([
      loadStudents(),
      loadTeachers(),
      loadNotices()
    ]);
  } catch (error) {
    alert("তথ্য লোড হয়নি: " + error.message);
  }
}

// STUDENTS
async function loadStudents() {
  const snapshot = await getDocs(collection(db, "students"));

  students = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));

  renderStudents();
  updateDashboard();
}

function renderStudents() {
  const search = $("studentSearch").value.toLowerCase();

  const filtered = students.filter(s =>
    [s.studentId, s.name, s.className, s.roll, s.phone]
      .some(value => String(value ?? "").toLowerCase().includes(search))
  );

  $("studentList").innerHTML = filtered.map(s => `
    <tr>
      <td>${safeText(s.studentId)}</td>
      <td>${safeText(s.name)}</td>
      <td>${safeText(s.className)}</td>
      <td>${safeText(s.roll)}</td>
      <td>${safeText(s.phone)}</td>
      <td>
        <button class="action-btn" data-edit-student="${safeText(s.id)}">সম্পাদনা</button>
        <button class="action-btn delete-btn" data-delete-student="${safeText(s.id)}">মুছুন</button>
      </td>
    </tr>
  `).join("");
}

$("studentSearch").addEventListener("input", renderStudents);

$("saveStudent").addEventListener("click", async () => {
  const studentId = $("studentId").value.trim();
  const name = $("studentName").value.trim();
  const className = $("studentClass").value.trim();
  const roll = $("studentRoll").value.trim();
  const phone = $("studentPhone").value.trim();

  if (!studentId || !name || !className || !roll) {
    alert("আইডি, নাম, শ্রেণি ও রোল পূরণ করুন।");
    return;
  }

  const data = {
    studentId, name, className, roll, phone,
    updatedAt: serverTimestamp()
  };

  try {
    if (editingStudent) {
      await updateDoc(doc(db, "students", editingStudent), data);
    } else {
      const existing = students.some(s => s.studentId === studentId);
      if (existing) {
        alert("এই শিক্ষার্থী আইডি আগে ব্যবহার হয়েছে।");
        return;
      }

      await addDoc(collection(db, "students"), {
        ...data,
        createdAt: serverTimestamp()
      });
    }

    resetStudentForm();
    await loadStudents();
    alert("শিক্ষার্থীর তথ্য সংরক্ষণ হয়েছে।");

  } catch (error) {
    alert("সমস্যা: " + error.message);
  }
});

$("studentList").addEventListener("click", async event => {
  const editId = event.target.dataset.editStudent;
  const deleteId = event.target.dataset.deleteStudent;

  if (editId) {
    const s = students.find(item => item.id === editId);
    if (!s) return;

    editingStudent = editId;
    $("studentId").value = s.studentId || "";
    $("studentName").value = s.name || "";
    $("studentClass").value = s.className || "";
    $("studentRoll").value = s.roll || "";
    $("studentPhone").value = s.phone || "";
    $("saveStudent").textContent = "পরিবর্তন সংরক্ষণ";
    $("cancelStudentEdit").hidden = false;
  }

  if (deleteId && confirm("শিক্ষার্থীর তথ্য মুছে ফেলবেন?")) {
    try {
      await deleteDoc(doc(db, "students", deleteId));
      await loadStudents();
      alert("তথ্য মুছে ফেলা হয়েছে।");
    } catch (error) {
      alert(error.message);
    }
  }
});

function resetStudentForm() {
  ["studentId", "studentName", "studentClass", "studentRoll", "studentPhone"]
    .forEach(id => $(id).value = "");

  editingStudent = null;
  $("saveStudent").textContent = "শিক্ষার্থী সংরক্ষণ";
  $("cancelStudentEdit").hidden = true;
}

$("cancelStudentEdit").addEventListener("click", resetStudentForm);

// TEACHERS
async function loadTeachers() {
  const snapshot = await getDocs(collection(db, "teachers"));

  teachers = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));

  renderTeachers();
  updateDashboard();
}

function renderTeachers() {
  const search = $("teacherSearch").value.toLowerCase();

  const filtered = teachers.filter(t =>
    [t.teacherId, t.name, t.subject, t.phone]
      .some(value => String(value ?? "").toLowerCase().includes(search))
  );

  $("teacherList").innerHTML = filtered.map(t => `
    <tr>
      <td>${safeText(t.teacherId)}</td>
      <td>${safeText(t.name)}</td>
      <td>${safeText(t.subject)}</td>
      <td>${safeText(t.phone)}</td>
      <td>
        <button class="action-btn" data-edit-teacher="${safeText(t.id)}">সম্পাদনা</button>
        <button class="action-btn delete-btn" data-delete-teacher="${safeText(t.id)}">মুছুন</button>
      </td>
    </tr>
  `).join("");
}

$("teacherSearch").addEventListener("input", renderTeachers);

$("saveTeacher").addEventListener("click", async () => {
  const teacherId = $("teacherId").value.trim();
  const name = $("teacherName").value.trim();
  const subject = $("teacherSubject").value.trim();
  const phone = $("teacherPhone").value.trim();

  if (!teacherId || !name) {
    alert("শিক্ষক আইডি ও নাম দিন।");
    return;
  }

  const data = {
    teacherId, name, subject, phone,
    updatedAt: serverTimestamp()
  };

  try {
    if (editingTeacher) {
      await updateDoc(doc(db, "teachers", editingTeacher), data);
    } else {
      if (teachers.some(t => t.teacherId === teacherId)) {
        alert("এই শিক্ষক আইডি আগে ব্যবহার হয়েছে।");
        return;
      }

      await addDoc(collection(db, "teachers"), {
        ...data,
        createdAt: serverTimestamp()
      });
    }

    resetTeacherForm();
    await loadTeachers();
    alert("শিক্ষকের তথ্য সংরক্ষণ হয়েছে।");

  } catch (error) {
    alert("সমস্যা: " + error.message);
  }
});

$("teacherList").addEventListener("click", async event => {
  const editId = event.target.dataset.editTeacher;
  const deleteId = event.target.dataset.deleteTeacher;

  if (editId) {
    const t = teachers.find(item => item.id === editId);
    if (!t) return;

    editingTeacher = editId;
    $("teacherId").value = t.teacherId || "";
    $("teacherName").value = t.name || "";
    $("teacherSubject").value = t.subject || "";
    $("teacherPhone").value = t.phone || "";
    $("saveTeacher").textContent = "পরিবর্তন সংরক্ষণ";
    $("cancelTeacherEdit").hidden = false;
  }

  if (deleteId && confirm("শিক্ষকের তথ্য মুছে ফেলবেন?")) {
    try {
      await deleteDoc(doc(db, "teachers", deleteId));
      await loadTeachers();
      alert("শিক্ষকের তথ্য মুছে ফেলা হয়েছে।");
    } catch (error) {
      alert(error.message);
    }
  }
});

function resetTeacherForm() {
  ["teacherId", "teacherName", "teacherSubject", "teacherPhone"]
    .forEach(id => $(id).value = "");

  editingTeacher = null;
  $("saveTeacher").textContent = "শিক্ষক সংরক্ষণ";
  $("cancelTeacherEdit").hidden = true;
}

$("cancelTeacherEdit").addEventListener("click", resetTeacherForm);

// ATTENDANCE
$("attendanceDate").value =
  new Date().toLocaleDateString("en-CA");

$("loadAttendance").addEventListener("click", async () => {
  const date = $("attendanceDate").value;
  const className = $("attendanceClass").value;

  if (!date) {
    alert("তারিখ নির্বাচন করুন।");
    return;
  }

  const classStudents = students.filter(
    s => s.className === className
  );

  if (classStudents.length === 0) {
    $("attendanceList").innerHTML =
      "<tr><td colspan='3'>এই শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি।</td></tr>";
    return;
  }

  try {
    const attendanceId = date + "_" + className;
    const ref = doc(db, "attendance", attendanceId);
    const snapshot = await getDocs(
      collection(db, "attendance", attendanceId, "records")
    );

    const records = {};
    snapshot.forEach(item => {
      records[item.id] = item.data().status;
    });

    $("attendanceList").innerHTML = classStudents.map(s => `
      <tr>
        <td>${safeText(s.name)}</td>
        <td>${safeText(s.roll)}</td>
        <td>
          <select class="attendance-status" data-student="${safeText(s.id)}">
            <option value="উপস্থিত" ${records[s.id] === "উপস্থিত" ? "selected" : ""}>উপস্থিত</option>
            <option value="অনুপস্থিত" ${records[s.id] === "অনুপস্থিত" ? "selected" : ""}>অনুপস্থিত</option>
            <option value="ছুটি" ${records[s.id] === "ছুটি" ? "selected" : ""}>ছুটি</option>
          </select>
        </td>
      </tr>
    `).join("");

  } catch (error) {
    alert("হাজিরা লোড হয়নি: " + error.message);
  }
});

$("saveAttendance").addEventListener("click", async () => {
  const date = $("attendanceDate").value;
  const className = $("attendanceClass").value;
  const selects = document.querySelectorAll(".attendance-status");

  if (!date || selects.length === 0) {
    alert("আগে শিক্ষার্থী তালিকা লোড করুন।");
    return;
  }

  try {
    const attendanceId = date + "_" + className;

    await setDoc(doc(db, "attendance", attendanceId), {
      date,
      className,
      updatedAt: serverTimestamp()
    }, { merge: true });

    for (const select of selects) {
      await setDoc(
        doc(db, "attendance", attendanceId, "records",
            select.dataset.student),
        {
          status: select.value,
          updatedAt: serverTimestamp()
        }
      );
    }

    alert("হাজিরা সফলভাবে সংরক্ষণ হয়েছে।");

  } catch (error) {
    alert("হাজিরা সংরক্ষণ হয়নি: " + error.message);
  }
});

// NOTICES
async function loadNotices() {
  const snapshot = await getDocs(collection(db, "notices"));

  notices = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));

  renderNotices();
  updateDashboard();
}

function renderNotices() {
  $("noticeList").innerHTML = notices.map(n => `
    <div class="notice-card">
      <h3>${safeText(n.title)}</h3>
      <p>${safeText(n.content)}</p>
      <button class="delete-btn" data-delete-notice="${safeText(n.id)}">
        মুছে ফেলুন
      </button>
    </div>
  `).join("");
}

$("saveNotice").addEventListener("click", async () => {
  const title = $("noticeTitle").value.trim();
  const content = $("noticeText").value.trim();

  if (!title || !content) {
    alert("নোটিশের শিরোনাম ও বিস্তারিত লিখুন।");
    return;
  }

  try {
    await addDoc(collection(db, "notices"), {
      title,
      content,
      createdAt: serverTimestamp()
    });

    $("noticeTitle").value = "";
    $("noticeText").value = "";

    await loadNotices();
    alert("নোটিশ প্রকাশ হয়েছে।");

  } catch (error) {
    alert("নোটিশ প্রকাশ হয়নি: " + error.message);
  }
});

$("noticeList").addEventListener("click", async event => {
  const id = event.target.dataset.deleteNotice;

  if (id && confirm("নোটিশ মুছে ফেলবেন?")) {
    try {
      await deleteDoc(doc(db, "notices", id));
      await loadNotices();
      alert("নোটিশ মুছে ফেলা হয়েছে।");
    } catch (error) {
      alert(error.message);
    }
  }
});

// DASHBOARD
function updateDashboard() {
  $("studentCount").textContent = students.length;
  $("teacherCount").textContent = teachers.length;
  $("noticeCount").textContent = notices.length;
}
