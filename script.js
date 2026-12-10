
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// =====================================
// 1. FIREBASE CONFIGURATION
// =====================================

const firebaseConfig = {
  apiKey: "আপনার_API_KEY",
  authDomain: "আপনার_PROJECT_ID.firebaseapp.com",
  projectId: "আপনার_PROJECT_ID",
  storageBucket: "আপনার_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "আপনার_SENDER_ID",
  appId: "আপনার_APP_ID"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// =====================================
// 2. DATABASE COLLECTIONS
// =====================================

const studentCollection = collection(db, "students");
const teacherCollection = collection(db, "teachers");
const noticeCollection = collection(db, "notices");

let students = [];
let teachers = [];
let notices = [];

function bnNumber(number) {
  return Number(number).toLocaleString("bn-BD");
}

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// =====================================
// 3. STUDENT MANAGEMENT
// =====================================

const studentForm = document.getElementById("studentForm");

studentForm.addEventListener("submit", async function(e) {
  e.preventDefault();

  const name = document.getElementById("studentName").value.trim();
  const roll = document.getElementById("studentRoll").value.trim();
  const studentClass = document.getElementById("studentClass").value;
  const phone = document.getElementById("studentPhone").value.trim();

  if (!name || !roll || !studentClass) {
    alert("শিক্ষার্থীর প্রয়োজনীয় তথ্য পূরণ করুন।");
    return;
  }

  try {
    await addDoc(studentCollection, {
      name,
      roll,
      studentClass,
      phone,
      createdAt: serverTimestamp()
    });

    alert("শিক্ষার্থী সফলভাবে যোগ হয়েছে!");
    studentForm.reset();

    await loadStudents();

  } catch (error) {
    console.error(error);
    alert("শিক্ষার্থী যোগ হয়নি: " + error.message);
  }
});

// শিক্ষার্থী লোড

async function loadStudents() {
  try {
    const snapshot = await getDocs(studentCollection);

    students = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    displayStudents();

    document.getElementById("studentCount").textContent =
      bnNumber(students.length);

  } catch (error) {
    console.error(error);
    document.getElementById("studentList").textContent =
      "শিক্ষার্থীর তথ্য লোড হয়নি: " + error.message;
  }
}

// শিক্ষার্থী তালিকা

function displayStudents() {
  const list = document.getElementById("studentList");

  if (students.length === 0) {
    list.innerHTML = "<p>কোনো শিক্ষার্থী পাওয়া যায়নি।</p>";
    return;
  }

  list.innerHTML = `
    <h3>শিক্ষার্থীদের তালিকা</h3>

    <div style="overflow-x:auto">
    <table border="1" cellpadding="9" cellspacing="0" width="100%">
      <tr>
        <th>নাম</th>
        <th>রোল</th>
        <th>শ্রেণি</th>
        <th>মোবাইল</th>
        <th>কাজ</th>
      </tr>

      ${students.map(s => `
        <tr>
          <td>${safeText(s.name)}</td>
          <td>${safeText(s.roll)}</td>
          <td>${safeText(s.studentClass)}</td>
          <td>${safeText(s.phone || "-")}</td>
          <td>
            <button data-student-edit="${safeText(s.id)}">সম্পাদনা</button>
            <button data-student-delete="${safeText(s.id)}">মুছুন</button>
          </td>
        </tr>
      `).join("")}
    </table>
    </div>
  `;
}

// শিক্ষার্থী সম্পাদনা ও মুছে ফেলা

document.getElementById("studentList").addEventListener("click", async e => {

  const editId = e.target.dataset.studentEdit;
  const deleteId = e.target.dataset.studentDelete;

  if (editId) {
    const s = students.find(item => item.id === editId);
    if (!s) return;

    const name = prompt("শিক্ষার্থীর নাম:", s.name);
    if (name === null) return;

    const roll = prompt("রোল নম্বর:", s.roll);
    if (roll === null) return;

    const studentClass = prompt("শ্রেণি:", s.studentClass);
    if (studentClass === null) return;

    const phone = prompt("মোবাইল:", s.phone || "");
    if (phone === null) return;

    if (!name.trim() || !roll.trim() || !studentClass.trim()) {
      alert("প্রয়োজনীয় তথ্য পূরণ করুন।");
      return;
    }

    try {
      await updateDoc(doc(db, "students", editId), {
        name: name.trim(),
        roll: roll.trim(),
        studentClass: studentClass.trim(),
        phone: phone.trim()
      });

      alert("শিক্ষার্থীর তথ্য আপডেট হয়েছে!");
      await loadStudents();

    } catch (error) {
      alert(error.message);
    }
  }

  if (deleteId) {
    if (!confirm("শিক্ষার্থীর তথ্য মুছে ফেলবেন?")) return;

    try {
      await deleteDoc(doc(db, "students", deleteId));
      alert("শিক্ষার্থী মুছে ফেলা হয়েছে!");
      await loadStudents();

    } catch (error) {
      alert(error.message);
    }
  }
});

// =====================================
// 4. TEACHER MANAGEMENT
// =====================================

const teacherForm = document.getElementById("teacherForm");

teacherForm.addEventListener("submit", async function(e) {
  e.preventDefault();

  const name = document.getElementById("teacherName").value.trim();
  const subject = document.getElementById("teacherSubject").value.trim();
  const phone = document.getElementById("teacherPhone").value.trim();
  const email = document.getElementById("teacherEmail").value.trim();

  if (!name || !subject || !phone) {
    alert("শিক্ষকের প্রয়োজনীয় তথ্য পূরণ করুন।");
    return;
  }

  try {
    await addDoc(teacherCollection, {
      name,
      subject,
      phone,
      email,
      createdAt: serverTimestamp()
    });

    alert("শিক্ষক সফলভাবে যোগ হয়েছে!");
    teacherForm.reset();

    await loadTeachers();

  } catch (error) {
    console.error(error);
    alert("শিক্ষক যোগ হয়নি: " + error.message);
  }
});

// শিক্ষক লোড

async function loadTeachers() {
  try {
    const snapshot = await getDocs(teacherCollection);

    teachers = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    displayTeachers();

    document.getElementById("teacherCount").textContent =
      bnNumber(teachers.length);

  } catch (error) {
    console.error(error);
    document.getElementById("teacherList").textContent =
      "শিক্ষকের তথ্য লোড হয়নি: " + error.message;
  }
}

// শিক্ষক তালিকা

function displayTeachers() {
  const list = document.getElementById("teacherList");

  if (teachers.length === 0) {
    list.innerHTML = "<p>এখনো কোনো শিক্ষক যোগ করা হয়নি।</p>";
    return;
  }

  list.innerHTML = `
    <h3>শিক্ষকদের তালিকা</h3>

    <div style="overflow-x:auto">
    <table border="1" cellpadding="9" cellspacing="0" width="100%">
      <tr>
        <th>নাম</th>
        <th>পদবি / বিষয়</th>
        <th>মোবাইল</th>
        <th>ইমেইল</th>
        <th>কাজ</th>
      </tr>

      ${teachers.map(t => `
        <tr>
          <td>${safeText(t.name)}</td>
          <td>${safeText(t.subject)}</td>
          <td>${safeText(t.phone)}</td>
          <td>${safeText(t.email || "-")}</td>
          <td>
            <button data-teacher-edit="${safeText(t.id)}">সম্পাদনা</button>
            <button data-teacher-delete="${safeText(t.id)}">মুছুন</button>
          </td>
        </tr>
      `).join("")}
    </table>
    </div>
  `;
}

// শিক্ষক সম্পাদনা ও মুছে ফেলা

document.getElementById("teacherList").addEventListener("click", async e => {

  const editId = e.target.dataset.teacherEdit;
  const deleteId = e.target.dataset.teacherDelete;

  if (editId) {
    const t = teachers.find(item => item.id === editId);
    if (!t) return;

    const name = prompt("শিক্ষকের নাম:", t.name);
    if (name === null) return;

    const subject = prompt("পদবি / বিষয়:", t.subject);
    if (subject === null) return;

    const phone = prompt("মোবাইল নম্বর:", t.phone);
    if (phone === null) return;

    const email = prompt("ইমেইল:", t.email || "");
    if (email === null) return;

    if (!name.trim() || !subject.trim() || !phone.trim()) {
      alert("প্রয়োজনীয় তথ্য পূরণ করুন।");
      return;
    }

    try {
      await updateDoc(doc(db, "teachers", editId), {
        name: name.trim(),
        subject: subject.trim(),
        phone: phone.trim(),
        email: email.trim()
      });

      alert("শিক্ষকের তথ্য আপডেট হয়েছে!");
      await loadTeachers();

    } catch (error) {
      alert(error.message);
    }
  }

  if (deleteId) {
    if (!confirm("শিক্ষকের তথ্য মুছে ফেলবেন?")) return;

    try {
      await deleteDoc(doc(db, "teachers", deleteId));
      alert("শিক্ষকের তথ্য মুছে ফেলা হয়েছে!");
      await loadTeachers();

    } catch (error) {
      alert(error.message);
    }
  }
});

// =====================================
// 5. NOTICE MANAGEMENT
// =====================================

const noticeForm = document.getElementById("noticeForm");

noticeForm.addEventListener("submit", async function(e) {
  e.preventDefault();

  const title = document.getElementById("noticeTitle").value.trim();
  const text = document.getElementById("noticeText").value.trim();

  if (!title || !text) {
    alert("নোটিশের তথ্য পূরণ করুন।");
    return;
  }

  try {
    await addDoc(noticeCollection, {
      title,
      text,
      createdAt: serverTimestamp()
    });

    alert("নোটিশ প্রকাশ হয়েছে!");
    noticeForm.reset();

    await loadNotices();

  } catch (error) {
    alert("নোটিশ প্রকাশ হয়নি: " + error.message);
  }
});

// নোটিশ লোড

async function loadNotices() {
  try {
    const snapshot = await getDocs(noticeCollection);

    notices = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    displayNotices();

    document.getElementById("noticeCount").textContent =
      bnNumber(notices.length);

  } catch (error) {
    console.error(error);
    document.getElementById("noticeList").textContent =
      "নোটিশ লোড হয়নি: " + error.message;
  }
}

// নোটিশ দেখানো

function displayNotices() {
  const list = document.getElementById("noticeList");

  if (notices.length === 0) {
    list.innerHTML = "<p>কোনো নোটিশ নেই।</p>";
    return;
  }

  list.innerHTML = notices.map(n => `
    <div style="padding:15px;margin:10px 0;background:white;border:1px solid #ddd;border-radius:8px">
      <h3>${safeText(n.title)}</h3>
      <p>${safeText(n.text)}</p>
      <button data-notice-delete="${safeText(n.id)}">নোটিশ মুছুন</button>
    </div>
  `).join("");
}

// নোটিশ মুছে ফেলা

document.getElementById("noticeList").addEventListener("click", async e => {

  const id = e.target.dataset.noticeDelete;
  if (!id) return;

  if (!confirm("নোটিশ মুছে ফেলবেন?")) return;

  try {
    await deleteDoc(doc(db, "notices", id));
    alert("নোটিশ মুছে ফেলা হয়েছে!");
    await loadNotices();

  } catch (error) {
    alert(error.message);
  }
});

// =====================================
// 6. MOBILE MENU
// =====================================

window.toggleMenu = function() {
  document.getElementById("sidebar").classList.toggle("active");
};

// =====================================
// 7. DASHBOARD INITIALIZATION
// =====================================

async function initializeDashboard() {

  document.getElementById("attendanceCount").textContent = "০";

  await Promise.all([
    loadStudents(),
    loadTeachers(),
    loadNotices()
  ]);
}

initializeDashboard();
