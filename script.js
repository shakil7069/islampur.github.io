
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// FIREBASE CONFIG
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

// INITIALIZE FIREBASE
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

let studentsData = [];
let teachersData = [];

// DATE
const today = new Date();
const todayString = [
  today.getFullYear(),
  String(today.getMonth() + 1).padStart(2, "0"),
  String(today.getDate()).padStart(2, "0")
].join("-");

document.getElementById("attendanceDate").value = todayString;
document.getElementById("reportDate").value = todayString;

// SAFE TEXT
function safeText(value) {
  return value == null ? "" : String(value);
}

// LOGIN
window.adminLogin = async function () {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const message = document.getElementById("loginMessage");

  if (!email || !password) {
    message.textContent = "ইমেইল ও পাসওয়ার্ড লিখুন";
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    message.textContent = "লগইন সফল হয়েছে";
  } catch (error) {
    message.textContent = "লগইন ব্যর্থ: " + error.message;
  }
};

// LOGOUT
window.adminLogout = async function () {
  try {
    await signOut(auth);
    location.hash = "";
  } catch (error) {
    alert("লগআউট সমস্যা: " + error.message);
  }
};

// AUTH STATUS
onAuthStateChanged(auth, async user => {
  const login = document.getElementById("loginSection");
  const dashboard = document.getElementById("dashboardSection");
  const nav = document.getElementById("mainNav");

  login.style.display = user ? "none" : "block";
  dashboard.style.display = user ? "block" : "none";
  nav.style.display = user ? "block" : "none";

  if (user) {
    if (!location.hash) location.hash = "dashboard";
    window.showPage();

    await Promise.all([
      loadStudents(),
      loadTeachers(),
      loadNotices()
    ]);
  } else {
    studentsData = [];
    teachersData = [];
    location.hash = "";
  }
});

// ADD STUDENT
window.addStudent = async function () {
  if (!auth.currentUser) return alert("আগে লগইন করুন");

  const name = document.getElementById("studentName").value.trim();
  const roll = document.getElementById("studentRoll").value.trim();
  const className = document.getElementById("studentClass").value.trim();

  if (!name || !roll || !className) {
    return alert("সব তথ্য পূরণ করুন");
  }

  try {
    await addDoc(collection(db, "students"), {
      name,
      roll,
      className,
      createdAt: serverTimestamp()
    });

    document.getElementById("studentName").value = "";
    document.getElementById("studentRoll").value = "";
    document.getElementById("studentClass").value = "";

    alert("শিক্ষার্থী যোগ হয়েছে");
    await loadStudents();
  } catch (error) {
    alert("সমস্যা: " + error.message);
  }
};

// LOAD STUDENTS
async function loadStudents() {
  try {
    const snapshot = await getDocs(collection(db, "students"));

    studentsData = snapshot.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    document.getElementById("studentCount").textContent =
      snapshot.size;

    window.searchStudents();
  } catch (error) {
    document.getElementById("studentList").innerHTML =
      `<tr><td colspan="6">তথ্য লোড হয়নি: ${safeText(error.message)}</td></tr>`;
    console.error(error);
  }
}

// STUDENT SEARCH
window.searchStudents = function () {
  const search = document.getElementById("studentSearch").value.toLowerCase();
  const list = document.getElementById("studentList");

  const data = studentsData.filter(s =>
    [s.name, s.roll, s.className, s.id].some(v =>
      safeText(v).toLowerCase().includes(search)
    )
  );

  list.innerHTML = "";

  if (!data.length) {
    list.innerHTML =
      '<tr><td colspan="6">কোনো শিক্ষার্থী পাওয়া যায়নি</td></tr>';
    return;
  }

  data.forEach((s, i) => {
    const tr = document.createElement("tr");

    [i + 1, s.name, s.id, s.className, s.roll].forEach(v => {
      const td = document.createElement("td");
      td.textContent = safeText(v);
      tr.appendChild(td);
    });

    const td = document.createElement("td");

    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.className = "action edit";
    edit.onclick = () => editStudent(s.id);

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.className = "action delete";
    del.onclick = () => deleteStudent(s.id);

    td.append(edit, del);
    tr.appendChild(td);
    list.appendChild(tr);
  });
};

// EDIT STUDENT
window.editStudent = async function (id) {
  const s = studentsData.find(x => x.id === id);
  if (!s) return;

  const name = prompt("শিক্ষার্থীর নাম:", s.name || "");
  if (name === null) return;

  const roll = prompt("রোল:", s.roll || "");
  if (roll === null) return;

  const className = prompt("শ্রেণি:", s.className || "");
  if (className === null) return;

  if (!name.trim() || !roll.trim() || !className.trim()) {
    return alert("সব তথ্য পূরণ করুন");
  }

  try {
    await updateDoc(doc(db, "students", id), {
      name: name.trim(),
      roll: roll.trim(),
      className: className.trim()
    });

    alert("তথ্য আপডেট হয়েছে");
    await loadStudents();
  } catch (error) {
    alert(error.message);
  }
};

// DELETE STUDENT
window.deleteStudent = async function (id) {
  if (!confirm("শিক্ষার্থীর তথ্য মুছে ফেলবেন?")) return;

  try {
    await deleteDoc(doc(db, "students", id));
    await loadStudents();
    alert("শিক্ষার্থী মুছে ফেলা হয়েছে");
  } catch (error) {
    alert(error.message);
  }
};

// ADD TEACHER
window.addTeacher = async function () {
  if (!auth.currentUser) return alert("আগে লগইন করুন");

  const name = document.getElementById("teacherName").value.trim();
  const subject = document.getElementById("teacherSubject").value.trim();
  const phone = document.getElementById("teacherPhone").value.trim();

  if (!name || !subject || !phone) {
    return alert("সব তথ্য পূরণ করুন");
  }

  try {
    await addDoc(collection(db, "teachers"), {
      name,
      subject,
      phone,
      createdAt: serverTimestamp()
    });

    document.getElementById("teacherName").value = "";
    document.getElementById("teacherSubject").value = "";
    document.getElementById("teacherPhone").value = "";

    alert("শিক্ষক যোগ হয়েছে");
    await loadTeachers();
  } catch (error) {
    alert(error.message);
  }
};

// LOAD TEACHERS
async function loadTeachers() {
  try {
    const snapshot = await getDocs(collection(db, "teachers"));

    teachersData = snapshot.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    document.getElementById("teacherCount").textContent =
      snapshot.size;

    window.searchTeachers();
  } catch (error) {
    document.getElementById("teacherList").innerHTML =
      `<tr><td colspan="6">তথ্য লোড হয়নি: ${safeText(error.message)}</td></tr>`;
    console.error(error);
  }
}

// TEACHER SEARCH
window.searchTeachers = function () {
  const search = document.getElementById("teacherSearch").value.toLowerCase();
  const list = document.getElementById("teacherList");

  const data = teachersData.filter(t =>
    [t.name, t.subject, t.phone, t.id].some(v =>
      safeText(v).toLowerCase().includes(search)
    )
  );

  list.innerHTML = "";

  if (!data.length) {
    list.innerHTML =
      '<tr><td colspan="6">কোনো শিক্ষক পাওয়া যায়নি</td></tr>';
    return;
  }

  data.forEach((t, i) => {
    const tr = document.createElement("tr");

    [i + 1, t.name, t.id, t.subject, t.phone].forEach(v => {
      const td = document.createElement("td");
      td.textContent = safeText(v);
      tr.appendChild(td);
    });

    const td = document.createElement("td");

    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.className = "action edit";
    edit.onclick = () => editTeacher(t.id);

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.className = "action delete";
    del.onclick = () => deleteTeacher(t.id);

    td.append(edit, del);
    tr.appendChild(td);
    list.appendChild(tr);
  });
};

// EDIT TEACHER
window.editTeacher = async function (id) {
  const t = teachersData.find(x => x.id === id);
  if (!t) return;

  const name = prompt("শিক্ষকের নাম:", t.name || "");
  if (name === null) return;

  const subject = prompt("বিষয়:", t.subject || "");
  if (subject === null) return;

  const phone = prompt("মোবাইল:", t.phone || "");
  if (phone === null) return;

  if (!name.trim() || !subject.trim() || !phone.trim()) {
    return alert("সব তথ্য পূরণ করুন");
  }

  try {
    await updateDoc(doc(db, "teachers", id), {
      name: name.trim(),
      subject: subject.trim(),
      phone: phone.trim()
    });

    alert("শিক্ষকের তথ্য আপডেট হয়েছে");
    await loadTeachers();
  } catch (error) {
    alert(error.message);
  }
};

// DELETE TEACHER
window.deleteTeacher = async function (id) {
  if (!confirm("শিক্ষকের তথ্য মুছে ফেলবেন?")) return;

  try {
    await deleteDoc(doc(db, "teachers", id));
    await loadTeachers();
    alert("শিক্ষক মুছে ফেলা হয়েছে");
  } catch (error) {
    alert(error.message);
  }
};

// ADD NOTICE
window.addNotice = async function () {
  if (!auth.currentUser) return alert("আগে লগইন করুন");

  const title = document.getElementById("noticeTitle").value.trim();
  const message = document.getElementById("noticeMessage").value.trim();

  if (!title || !message) return alert("নোটিশ লিখুন");

  try {
    await addDoc(collection(db, "notices"), {
      title,
      message,
      createdAt: serverTimestamp()
    });

    document.getElementById("noticeTitle").value = "";
    document.getElementById("noticeMessage").value = "";

    alert("নোটিশ প্রকাশ হয়েছে");
    await loadNotices();
  } catch (error) {
    alert(error.message);
  }
};

// LOAD NOTICES
async function loadNotices() {
  const list = document.getElementById("noticeList");

  try {
    const snapshot = await getDocs(collection(db, "notices"));

    document.getElementById("noticeCount").textContent =
      snapshot.size;

    list.innerHTML = "";

    if (snapshot.empty) {
      list.textContent = "এখনো কোনো নোটিশ নেই";
      return;
    }

    snapshot.forEach(d => {
      const n = d.data();
      const item = document.createElement("div");
      item.className = "notice-item";

      const title = document.createElement("h4");
      title.textContent = n.title || "";

      const message = document.createElement("p");
      message.textContent = n.message || "";

      item.append(title, message);
      list.appendChild(item);
    });
  } catch (error) {
    list.textContent = "নোটিশ লোড হয়নি: " + error.message;
  }
}

// LOAD ATTENDANCE STUDENTS
window.loadAttendanceStudents = async function () {
  if (!auth.currentUser) return alert("আগে লগইন করুন");

  const date = document.getElementById("attendanceDate").value;
  const className = document.getElementById("attendanceClass").value;
  const list = document.getElementById("attendanceList");

  if (!date || !className) {
    return alert("তারিখ ও শ্রেণি নির্বাচন করুন");
  }

  list.textContent = "শিক্ষার্থীর তথ্য লোড হচ্ছে...";

  try {
    const snapshot = await getDocs(collection(db, "students"));

    const data = snapshot.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(s => safeText(s.className).trim() === className);

    if (!data.length) {
      list.textContent = "এই শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি";
      return;
    }

    const attendanceId = date + "_" + className;

    const old = await getDocs(
      collection(db, "attendance", attendanceId, "records")
    );

    const saved = {};
    old.forEach(d => saved[d.id] = d.data().status);

    const wrap = document.createElement("div");
    wrap.className = "table-wrap";

    const table = document.createElement("table");
    table.innerHTML =
      "<thead><tr><th>নাম</th><th>রোল</th><th>উপস্থিতি</th></tr></thead>";

    const tbody = document.createElement("tbody");

    data.forEach(s => {
      const tr = document.createElement("tr");

      const name = document.createElement("td");
      name.textContent = s.name || "";

      const roll = document.createElement("td");
      roll.textContent = s.roll || "";

      const statusCell = document.createElement("td");
      const select = document.createElement("select");
      select.className = "status-select";
      select.dataset.studentId = s.id;

      [
        ["present", "উপস্থিত"],
        ["absent", "অনুপস্থিত"],
        ["leave", "ছুটি"]
      ].forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        select.appendChild(option);
      });

      select.value = saved[s.id] || "present";

      statusCell.appendChild(select);
      tr.append(name, roll, statusCell);
      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    wrap.appendChild(table);

    list.innerHTML = "";
    list.appendChild(wrap);

  } catch (error) {
    list.textContent = "সমস্যা: " + error.message;
    console.error(error);
  }
};

// SAVE ATTENDANCE
window.saveAttendance = async function () {
  if (!auth.currentUser) return alert("আগে লগইন করুন");

  const date = document.getElementById("attendanceDate").value;
  const className = document.getElementById("attendanceClass").value;

  const selects = document.querySelectorAll(
    "#attendanceList select[data-student-id]"
  );

  if (!date || !className || !selects.length) {
    return alert("আগে শিক্ষার্থীর তালিকা দেখুন");
  }

  try {
    const attendanceId = date + "_" + className;

    for (const select of selects) {
      await setDoc(
        doc(db, "attendance", attendanceId, "records", select.dataset.studentId),
        {
          studentId: select.dataset.studentId,
          date,
          className,
          status: select.value,
          updatedAt: serverTimestamp()
        }
      );
    }

    alert("উপস্থিতি সফলভাবে সংরক্ষণ হয়েছে");

  } catch (error) {
    alert("সংরক্ষণ সমস্যা: " + error.message);
  }
};

// ATTENDANCE REPORT
window.loadAttendanceReport = async function () {
  if (!auth.currentUser) return alert("আগে লগইন করুন");

  const date = document.getElementById("reportDate").value;
  const report = document.getElementById("attendanceReport");

  if (!date) return alert("তারিখ নির্বাচন করুন");

  report.textContent = "রিপোর্ট তৈরি হচ্ছে...";

  try {
    const snapshot = await getDocs(collection(db, "students"));

    const students = snapshot.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    const classes = [
      ...new Set(students.map(s => safeText(s.className).trim()).filter(Boolean))
    ];

    let present = 0;
    let absent = 0;
    let leave = 0;
    let notMarked = 0;

    for (const className of classes) {
      const attendanceId = date + "_" + className;

      const records = await getDocs(
        collection(db, "attendance", attendanceId, "records")
      );

      const statusMap = {};
      records.forEach(d => statusMap[d.id] = d.data().status);

      students
        .filter(s => safeText(s.className).trim() === className)
        .forEach(s => {
          const status = statusMap[s.id];

          if (status === "present") present++;
          else if (status === "absent") absent++;
          else if (status === "leave") leave++;
          else notMarked++;
        });
    }

    report.innerHTML = "";

    [
      ["মোট শিক্ষার্থী", students.length],
      ["উপস্থিত", present],
      ["অনুপস্থিত", absent],
      ["ছুটি", leave],
      ["হিসাব হয়নি", notMarked]
    ].forEach(([label, value]) => {
      const box = document.createElement("div");
      box.className = "stat";

      const b = document.createElement("b");
      b.textContent = value;

      box.append(label, b);
      report.appendChild(box);
    });

  } catch (error) {
    report.textContent = "রিপোর্ট সমস্যা: " + error.message;
  }
};
