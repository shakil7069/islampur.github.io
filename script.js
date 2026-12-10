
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

// ===================================
// 1. FIREBASE CONFIGURATION
// ===================================

const firebaseConfig = {
  apiKey: "আপনার_API_KEY",
  authDomain: "আপনার_PROJECT_ID.firebaseapp.com",
  projectId: "আপনার_PROJECT_ID",
  storageBucket: "আপনার_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "আপনার_SENDER_ID",
  appId: "আপনার_APP_ID"
};

// Firebase চালু
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// ===================================
// 2. সাধারণ সেটিংস
// ===================================

const studentCollection = collection(db, "students");
const noticeCollection = collection(db, "notices");

let students = [];
let notices = [];

// বাংলা সংখ্যা
function bnNumber(number) {
  return Number(number).toLocaleString("bn-BD");
}

// HTML নিরাপদে দেখানো
function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// ===================================
// 3. শিক্ষার্থী যোগ
// ===================================

const studentForm = document.getElementById("studentForm");

studentForm.addEventListener("submit", async function(e) {
  e.preventDefault();

  const name = document.getElementById("studentName").value.trim();
  const roll = document.getElementById("studentRoll").value.trim();
  const studentClass = document.getElementById("studentClass").value;
  const phone = document.getElementById("studentPhone").value.trim();

  if (!name || !roll || !studentClass) {
    alert("সব প্রয়োজনীয় তথ্য পূরণ করুন।");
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
    alert("তথ্য সংরক্ষণ হয়নি: " + error.message);
  }
});

// ===================================
// 4. শিক্ষার্থীর তথ্য লোড
// ===================================

async function loadStudents() {
  try {
    const q = query(studentCollection, orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);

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
      "শিক্ষার্থীর তথ্য লোড করা যায়নি। Firebase Rules পরীক্ষা করুন।";
  }
}

// ===================================
// 5. শিক্ষার্থীর তালিকা
// ===================================

function displayStudents() {
  const list = document.getElementById("studentList");

  if (students.length === 0) {
    list.innerHTML = "<p>এখনো কোনো শিক্ষার্থী যোগ করা হয়নি।</p>";
    return;
  }

  list.innerHTML = `
    <h3>শিক্ষার্থীদের তালিকা</h3>
    <div style="overflow-x:auto">
      <table border="1" cellpadding="9" cellspacing="0" width="100%">
        <thead>
          <tr>
            <th>নাম</th>
            <th>রোল</th>
            <th>শ্রেণি</th>
            <th>মোবাইল</th>
            <th>কাজ</th>
          </tr>
        </thead>
        <tbody>
          ${students.map(s => `
            <tr>
              <td>${safeText(s.name)}</td>
              <td>${safeText(s.roll)}</td>
              <td>${safeText(s.studentClass)}</td>
              <td>${safeText(s.phone || "-")}</td>
              <td>
                <button data-edit="${safeText(s.id)}">সম্পাদনা</button>
                <button data-delete="${safeText(s.id)}">মুছুন</button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

// ===================================
// 6. শিক্ষার্থীর তথ্য সম্পাদনা ও মুছুন
// ===================================

document.getElementById("studentList").addEventListener("click", async e => {

  const editId = e.target.dataset.edit;
  const deleteId = e.target.dataset.delete;

  if (editId) {
    const student = students.find(s => s.id === editId);
    if (!student) return;

    const name = prompt("শিক্ষার্থীর নাম:", student.name);
    if (name === null) return;

    const roll = prompt("রোল নম্বর:", student.roll);
    if (roll === null) return;

    const studentClass = prompt("শ্রেণি:", student.studentClass);
    if (studentClass === null) return;

    const phone = prompt("অভিভাবকের মোবাইল:", student.phone || "");
    if (phone === null) return;

    if (!name.trim() || !roll.trim() || !studentClass.trim()) {
      alert("নাম, রোল ও শ্রেণি আবশ্যক।");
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
      alert("আপডেট হয়নি: " + error.message);
    }
  }

  if (deleteId) {
    if (!confirm("আপনি কি এই শিক্ষার্থীর তথ্য মুছে ফেলতে চান?")) {
      return;
    }

    try {
      await deleteDoc(doc(db, "students", deleteId));
      alert("শিক্ষার্থীর তথ্য মুছে ফেলা হয়েছে!");
      await loadStudents();

    } catch (error) {
      alert("মুছে ফেলা যায়নি: " + error.message);
    }
  }
});

// ===================================
// 7. নোটিশ প্রকাশ
// ===================================

const noticeForm = document.getElementById("noticeForm");

noticeForm.addEventListener("submit", async function(e) {
  e.preventDefault();

  const title = document.getElementById("noticeTitle").value.trim();
  const text = document.getElementById("noticeText").value.trim();

  if (!title || !text) {
    alert("নোটিশের সব তথ্য লিখুন।");
    return;
  }

  try {
    await addDoc(noticeCollection, {
      title,
      text,
      createdAt: serverTimestamp()
    });

    alert("নোটিশ সফলভাবে প্রকাশ হয়েছে!");
    noticeForm.reset();
    await loadNotices();

  } catch (error) {
    alert("নোটিশ প্রকাশ হয়নি: " + error.message);
  }
});

// ===================================
// 8. নোটিশ লোড
// ===================================

async function loadNotices() {
  try {
    const q = query(noticeCollection, orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);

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
      "নোটিশ লোড করা যায়নি।";
  }
}

// ===================================
// 9. নোটিশ দেখানো ও মুছে ফেলা
// ===================================

function displayNotices() {
  const list = document.getElementById("noticeList");

  if (notices.length === 0) {
    list.innerHTML = "<p>এখনো কোনো নোটিশ প্রকাশ হয়নি।</p>";
    return;
  }

  list.innerHTML = notices.map(n => `
    <div style="background:white;padding:15px;margin:12px 0;border:1px solid #ddd;border-radius:8px">
      <h3>${safeText(n.title)}</h3>
      <p>${safeText(n.text)}</p>
      <button data-notice-delete="${safeText(n.id)}">নোটিশ মুছুন</button>
    </div>
  `).join("");
}

document.getElementById("noticeList").addEventListener("click", async e => {
  const id = e.target.dataset.noticeDelete;
  if (!id) return;

  if (!confirm("আপনি কি এই নোটিশ মুছে ফেলতে চান?")) return;

  try {
    await deleteDoc(doc(db, "notices", id));
    alert("নোটিশ মুছে ফেলা হয়েছে!");
    await loadNotices();

  } catch (error) {
    alert("নোটিশ মুছতে সমস্যা হয়েছে: " + error.message);
  }
});

// ===================================
// 10. মোবাইল মেনু
// ===================================

window.toggleMenu = function() {
  document.getElementById("sidebar").classList.toggle("active");
};

// ===================================
// 11. ড্যাশবোর্ড চালু
// ===================================

async function initializeDashboard() {
  await Promise.all([
    loadStudents(),
    loadNotices()
  ]);

  document.getElementById("teacherCount").textContent = "০";
  document.getElementById("attendanceCount").textContent = "০";
}

initializeDashboard();
