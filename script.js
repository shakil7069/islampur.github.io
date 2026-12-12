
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
  getDoc,
  deleteDoc,
  doc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

/* FIREBASE CONFIG */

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

let currentUser = null;
let questionDraft = [];
let editingPaperId = null;

const $ = id => document.getElementById(id);
const value = id => $(id)?.value?.trim() || "";

function msg(text) {
  alert(text);
}

function escapeHTML(text) {
  return String(text ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

/* FIRESTORE HELPERS */

async function getAll(name) {
  const snapshot = await getDocs(collection(db, name));
  return snapshot.docs.map(d => ({
    ...d.data(),
    id: d.id
  }));
}

async function saveData(name, data) {
  if (!currentUser) throw new Error("লগইন প্রয়োজন");

  return addDoc(collection(db, name), {
    ...data,
    createdBy: currentUser.uid,
    createdAt: serverTimestamp()
  });
}

async function removeData(name, id) {
  return deleteDoc(doc(db, name, id));
}

function showPage(id) {
  document.querySelectorAll(".page").forEach(p =>
    p.classList.remove("active")
  );
  $(id)?.classList.add("active");
}

/* LOGIN */

$("loginForm")?.addEventListener("submit", async e => {
  e.preventDefault();

  const email = value("email");
  const password = value("password");

  if (!email || !password) {
    $("loginMessage").textContent = "ইমেইল ও পাসওয়ার্ড লিখুন।";
    return;
  }

  $("loginBtn").disabled = true;
  $("loginMessage").textContent = "লগইন হচ্ছে...";

  try {
    await signInWithEmailAndPassword(auth, email, password);
    $("loginMessage").textContent = "লগইন সফল। Admin যাচাই হচ্ছে...";
  } catch (error) {
    console.error("Login Error:", error);
    $("loginMessage").textContent =
      "লগইন সমস্যা: " + error.code + " - " + error.message;
  } finally {
    $("loginBtn").disabled = false;
  }
});

$("logoutBtn")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    msg(error.message);
  }
});

/* ADMIN AUTH CHECK */

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (!user) {
    $("loginPage").style.display = "block";
    $("appShell").style.display = "none";
    return;
  }

  try {
    // শুধু লগইন করা Admin-এর Document পড়বে
    const adminRef = doc(db, "users", user.uid);
    const adminSnap = await getDoc(adminRef);

    if (!adminSnap.exists()) {
      $("loginPage").style.display = "block";
      $("appShell").style.display = "none";
      await signOut(auth);
      msg("Admin Document পাওয়া যায়নি। Firestore-এর users কালেকশন পরীক্ষা করুন।");
      return;
    }

    const adminData = adminSnap.data();

    if (adminData.role !== "admin") {
      $("loginPage").style.display = "block";
      $("appShell").style.display = "none";
      await signOut(auth);
      msg("এই অ্যাকাউন্টটি Admin হিসেবে অনুমোদিত নয়।");
      return;
    }

    $("loginPage").style.display = "none";
    $("appShell").style.display = "block";
    $("userInfo").textContent = user.email || "";

    await refreshAll();

  } catch (error) {
    console.error("Admin Verification Error:", error);

    $("loginPage").style.display = "block";
    $("appShell").style.display = "none";

    msg("Admin যাচাই সমস্যা: " + error.code + " - " + error.message);
  }
});

/* REFRESH ALL */

async function refreshAll() {
  await Promise.all([
    loadDashboard(),
    loadStudents(),
    loadTeachers(),
    loadAttendance(),
    loadNotices(),
    loadMyPapers(),
    loadReviewPapers()
  ]);
}

/* NAVIGATION */

document.querySelectorAll("nav button[data-page]")
  .forEach(button => {
    button.addEventListener("click", () => {
      showPage(button.dataset.page);
    });
  });

/* DASHBOARD */

async function loadDashboard() {
  try {
    const [students, teachers, notices, papers] =
      await Promise.all([
        getAll("students"),
        getAll("teachers"),
        getAll("notices"),
        getAll("questionPapers")
      ]);

    $("studentCount").textContent = students.length;
    $("teacherCount").textContent = teachers.length;
    $("noticeCount").textContent = notices.length;
    $("paperCount").textContent = papers.length;

  } catch (error) {
    console.error("Dashboard Error:", error);
  }
}

/* STUDENTS */

$("addStudent")?.addEventListener("click", async () => {
  const name = value("studentName");
  const roll = value("studentRoll");
  const studentClass = value("studentClass");

  if (!name || !roll || !studentClass) {
    return msg("শিক্ষার্থীর সব তথ্য লিখুন।");
  }

  try {
    await saveData("students", { name, roll, studentClass });

    ["studentName", "studentRoll", "studentClass"]
      .forEach(id => $(id).value = "");

    await loadStudents();
    await loadDashboard();

    msg("শিক্ষার্থী সংরক্ষণ হয়েছে।");

  } catch (error) {
    msg("সমস্যা: " + error.message);
  }
});

async function loadStudents() {
  try {
    const students = await getAll("students");
    const area = $("studentList");
    area.innerHTML = "";

    students.forEach(s => {
      const div = document.createElement("div");
      div.className = "card";
      div.textContent =
        `${s.name} | রোল: ${s.roll} | শ্রেণি: ${s.studentClass}`;

      const button = document.createElement("button");
      button.className = "danger";
      button.textContent = "মুছুন";

      button.onclick = async () => {
        if (!confirm("শিক্ষার্থী মুছবেন?")) return;

        try {
          await removeData("students", s.id);
          await loadStudents();
          await loadDashboard();
        } catch (e) {
          msg(e.message);
        }
      };

      div.appendChild(button);
      area.appendChild(div);
    });

  } catch (error) {
    $("studentList").textContent = error.message;
  }
}

/* TEACHERS */

$("addTeacher")?.addEventListener("click", async () => {
  const name = value("teacherName");
  const subject = value("teacherSubject");
  const email = value("teacherEmail");

  if (!name || !subject) {
    return msg("শিক্ষকের নাম ও বিষয় লিখুন।");
  }

  try {
    await saveData("teachers", { name, subject, email });

    ["teacherName", "teacherSubject", "teacherEmail"]
      .forEach(id => $(id).value = "");

    await loadTeachers();
    await loadDashboard();

    msg("শিক্ষক সংরক্ষণ হয়েছে।");

  } catch (error) {
    msg(error.message);
  }
});

async function loadTeachers() {
  try {
    const teachers = await getAll("teachers");
    const area = $("teacherList");
    area.innerHTML = "";

    teachers.forEach(t => {
      const div = document.createElement("div");
      div.className = "card";

      const info = document.createElement("p");
      info.textContent =
        `${t.name} | ${t.subject} | ${t.email || ""}`;

      const button = document.createElement("button");
      button.className = "danger";
      button.textContent = "মুছুন";

      button.onclick = async () => {
        if (!confirm("শিক্ষক মুছবেন?")) return;

        try {
          await removeData("teachers", t.id);
          await loadTeachers();
          await loadDashboard();
        } catch (e) {
          msg(e.message);
        }
      };

      div.append(info, button);
      area.appendChild(div);
    });

  } catch (error) {
    $("teacherList").textContent = error.message;
  }
}

/* ATTENDANCE */

if ($("attendanceDate")) {
  $("attendanceDate").value =
    new Date().toISOString().slice(0, 10);
}

$("saveAttendance")?.addEventListener("click", async () => {
  const date = value("attendanceDate");
  const studentClass = value("attendanceClass");
  const roll = value("attendanceRoll");
  const status = value("attendanceStatus");

  if (!date || !studentClass || !roll) {
    return msg("তারিখ, শ্রেণি ও রোল লিখুন।");
  }

  try {
    const records = await getAll("attendance");

    const exists = records.some(r =>
      r.date === date &&
      r.studentClass === studentClass &&
      r.roll === roll
    );

    if (exists) {
      return msg("এই শিক্ষার্থীর এই তারিখের হাজিরা আগে সংরক্ষণ করা হয়েছে।");
    }

    await saveData("attendance", {
      date,
      studentClass,
      roll,
      status
    });

    $("attendanceRoll").value = "";

    await loadAttendance();
    msg("হাজিরা সংরক্ষণ হয়েছে।");

  } catch (error) {
    msg("হাজিরা সংরক্ষণ হয়নি: " + error.message);
  }
});

async function loadAttendance() {
  try {
    const records = await getAll("attendance");
    const area = $("attendanceList");
    area.innerHTML = "";

    records.sort((a, b) =>
      (b.date || "").localeCompare(a.date || "")
    );

    records.forEach(r => {
      const div = document.createElement("div");
      div.className = "card";
      div.textContent =
        `${r.date} | শ্রেণি: ${r.studentClass} | রোল: ${r.roll} | ${r.status}`;

      area.appendChild(div);
    });

  } catch (error) {
    $("attendanceList").textContent = error.message;
  }
}

/* MONTHLY REPORT */

$("showReport")?.addEventListener("click", async () => {
  const month = value("reportMonth");

  if (!month) return msg("মাস নির্বাচন করুন।");

  try {
    const records = await getAll("attendance");

    const filtered = records.filter(r =>
      String(r.date || "").startsWith(month)
    );

    const area = $("reportResult");
    area.innerHTML = "";

    if (!filtered.length) {
      area.textContent = "এই মাসে কোনো হাজিরার তথ্য পাওয়া যায়নি।";
      return;
    }

    const table = document.createElement("table");

    table.innerHTML = `
      <thead>
        <tr>
          <th>তারিখ</th>
          <th>শ্রেণি</th>
          <th>রোল</th>
          <th>অবস্থা</th>
        </tr>
      </thead>
    `;

    const tbody = document.createElement("tbody");

    filtered.sort((a, b) =>
      (a.date || "").localeCompare(b.date || "")
    );

    filtered.forEach(r => {
      const tr = document.createElement("tr");

      [r.date, r.studentClass, r.roll, r.status].forEach(v => {
        const td = document.createElement("td");
        td.textContent = v || "";
        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    area.appendChild(table);

    const present = filtered.filter(r => r.status === "উপস্থিত").length;
    const absent = filtered.filter(r => r.status === "অনুপস্থিত").length;
    const leave = filtered.filter(r => r.status === "ছুটি").length;

    const summary = document.createElement("p");
    summary.textContent =
      `মোট: ${filtered.length} | উপস্থিত: ${present} | অনুপস্থিত: ${absent} | ছুটি: ${leave}`;

    area.prepend(summary);

  } catch (error) {
    msg("রিপোর্ট লোড হয়নি: " + error.message);
  }
});

$("printReport")?.addEventListener("click", () => {
  const area = $("reportResult");

  if (!area.innerHTML.trim()) {
    return msg("আগে রিপোর্ট দেখুন।");
  }

  openPrintWindow("মাসিক হাজিরা রিপোর্ট", area.innerHTML);
});

/* NOTICES */

$("publishNotice")?.addEventListener("click", async () => {
  const title = value("noticeTitle");
  const text = value("noticeText");

  if (!title || !text) {
    return msg("নোটিশের শিরোনাম ও লেখা দিন।");
  }

  try {
    await saveData("notices", { title, text });

    $("noticeTitle").value = "";
    $("noticeText").value = "";

    await loadNotices();
    await loadDashboard();

    msg("নোটিশ প্রকাশ হয়েছে।");

  } catch (error) {
    msg(error.message);
  }
});

async function loadNotices() {
  try {
    const notices = await getAll("notices");
    const area = $("noticeList");
    area.innerHTML = "";

    notices.reverse().forEach(n => {
      const div = document.createElement("div");
      div.className = "card";

      const h = document.createElement("h3");
      h.textContent = n.title;

      const p = document.createElement("p");
      p.textContent = n.text;

      const button = document.createElement("button");
      button.className = "danger";
      button.textContent = "মুছুন";

      button.onclick = async () => {
        if (!confirm("নোটিশ মুছবেন?")) return;

        try {
          await removeData("notices", n.id);
          await loadNotices();
          await loadDashboard();
        } catch (e) {
          msg(e.message);
        }
      };

      div.append(h, p, button);
      area.appendChild(div);
    });

  } catch (error) {
    $("noticeList").textContent = error.message;
  }
}

/* QUESTION MARK TOTAL */

function totalQuestionMarks() {
  return questionDraft.reduce(
    (sum, q) => sum + (Number(q.marks) || 0), 0
  );
}

function updateQuestionTotal() {
  const area = $("questionDraftList");
  if (!area) return;

  let total = $("draftTotal");

  if (!total) {
    total = document.createElement("p");
    total.id = "draftTotal";
    total.style.fontWeight = "bold";
    area.before(total);
  }

  total.textContent =
    `প্রশ্নের মোট নম্বর: ${totalQuestionMarks()}`;
}

/* QUESTION CREATION */

$("addQuestion")?.addEventListener("click", () => {
  const text = value("questionText");
  const marks = Number(value("questionMarks"));

  if (!text) return msg("প্রশ্ন অথবা উদ্দীপক লিখুন.");
  if (!marks || marks < 1) return msg("প্রশ্নের নম্বর ১ বা তার বেশি দিন।");

  const question = {
    type: value("questionType"),
    text,
    marks,
    subquestions: ["subA", "subB", "subC", "subD"].map(id => value(id)),
    options: ["optionA", "optionB", "optionC", "optionD"].map(id => value(id))
  };

  questionDraft.push(question);

  clearQuestionForm();
  renderQuestionDraft();

  msg("প্রশ্ন যোগ হয়েছে।");
});

function clearQuestionForm() {
  [
    "questionText", "questionMarks",
    "subA", "subB", "subC", "subD",
    "optionA", "optionB", "optionC", "optionD"
  ].forEach(id => {
    if ($(id)) $(id).value = "";
  });
}

function renderQuestionDraft() {
  const area = $("questionDraftList");
  if (!area) return;

  area.innerHTML = "";

  questionDraft.forEach((q, index) => {
    const div = document.createElement("div");
    div.className = "card";

    const h = document.createElement("h4");
    h.textContent = `${index + 1}. ${q.type} — ${q.marks} নম্বর`;

    const p = document.createElement("p");
    p.textContent = q.text;

    div.append(h, p);

    q.subquestions.forEach((item, i) => {
      if (!item) return;

      const line = document.createElement("p");
      line.textContent = ["ক)", "খ)", "গ)", "ঘ)"][i] + " " + item;
      div.appendChild(line);
    });

    q.options.forEach((item, i) => {
      if (!item) return;

      const line = document.createElement("p");
      line.textContent = ["ক)", "খ)", "গ)", "ঘ)"][i] + " " + item;
      div.appendChild(line);
    });

    const edit = document.createElement("button");
    edit.className = "secondary";
    edit.textContent = "সম্পাদনা";

    edit.onclick = () => {
      $("questionType").value = q.type;
      $("questionText").value = q.text;
      $("questionMarks").value = q.marks;

      ["subA", "subB", "subC", "subD"].forEach((id, i) => {
        $(id).value = q.subquestions[i] || "";
      });

      ["optionA", "optionB", "optionC", "optionD"].forEach((id, i) => {
        $(id).value = q.options[i] || "";
      });

      questionDraft.splice(index, 1);
      renderQuestionDraft();
    };

    const remove = document.createElement("button");
    remove.className = "danger";
    remove.textContent = "মুছুন";

    remove.onclick = () => {
      questionDraft.splice(index, 1);
      renderQuestionDraft();
    };

    const up = document.createElement("button");
    up.textContent = "উপরে";
    up.disabled = index === 0;

    up.onclick = () => {
      [questionDraft[index - 1], questionDraft[index]] =
        [questionDraft[index], questionDraft[index - 1]];

      renderQuestionDraft();
    };

    const down = document.createElement("button");
    down.textContent = "নিচে";
    down.disabled = index === questionDraft.length - 1;

    down.onclick = () => {
      [questionDraft[index + 1], questionDraft[index]] =
        [questionDraft[index], questionDraft[index + 1]];

      renderQuestionDraft();
    };

    div.append(edit, remove, up, down);
    area.appendChild(div);
  });

  updateQuestionTotal();
}

/* SAVE QUESTION PAPER */

$("submitQuestionPaper")?.addEventListener("click", async () => {
  const examName = value("examName");
  const studentClass = value("questionClass");
  const subject = value("questionSubject");
  const fullMarks = Number(value("fullMarks"));

  if (!examName || !studentClass || !subject) {
    return msg("পরীক্ষার নাম, শ্রেণি ও বিষয় লিখুন।");
  }

  if (!questionDraft.length) {
    return msg("প্রথমে প্রশ্ন যোগ করুন।");
  }

  if (!fullMarks || fullMarks < 1) {
    return msg("পূর্ণ নম্বর লিখুন।");
  }

  const total = totalQuestionMarks();

  if (total > fullMarks) {
    return msg(`প্রশ্নের মোট নম্বর ${total}, কিন্তু পূর্ণমান ${fullMarks}।`);
  }

  const paperData = {
    examName,
    studentClass,
    subject,
    examDate: value("examDate"),
    examTime: value("examTime"),
    fullMarks,
    totalQuestionMarks: total,
    questions: questionDraft,
    status: "pending",
    updatedAt: serverTimestamp()
  };

  try {
    if (editingPaperId) {
      await updateDoc(
        doc(db, "questionPapers", editingPaperId),
        paperData
      );

      editingPaperId = null;
      msg("প্রশ্নপত্র আপডেট হয়েছে।");

    } else {
      await saveData("questionPapers", paperData);
      msg("প্রশ্নপত্র সংরক্ষণ ও জমা হয়েছে।");
    }

    questionDraft = [];
    renderQuestionDraft();

    [
      "examName", "questionClass", "questionSubject",
      "examDate", "examTime", "fullMarks"
    ].forEach(id => {
      if ($(id)) $(id).value = "";
    });

    await loadMyPapers();
    await loadReviewPapers();
    await loadDashboard();

  } catch (error) {
    msg("প্রশ্নপত্র সংরক্ষণ হয়নি: " + error.message);
  }
});

/* MY PAPERS */

async function loadMyPapers() {
  try {
    const papers = await getAll("questionPapers");

    const mine = papers.filter(p =>
      p.createdBy === currentUser.uid
    );

    const area = $("myQuestionPapers");
    area.innerHTML = "";

    mine.reverse().forEach(paper => {
      const div = document.createElement("div");
      div.className = "card";

      const h = document.createElement("h3");
      h.textContent =
        `${paper.examName} | ${paper.studentClass} | ${paper.subject}`;

      const status = document.createElement("p");
      status.textContent = "অবস্থা: " + paper.status;

      const edit = document.createElement("button");
      edit.className = "secondary";
      edit.textContent = "সম্পাদনা";

      edit.onclick = () => {
        if (paper.status === "approved") {
          if (!confirm("অনুমোদিত প্রশ্নপত্র সম্পাদনা করলে আবার জমা দিতে হবে। চালিয়ে যাবেন?")) return;
        }

        $("examName").value = paper.examName || "";
        $("questionClass").value = paper.studentClass || "";
        $("questionSubject").value = paper.subject || "";
        $("examDate").value = paper.examDate || "";
        $("examTime").value = paper.examTime || "";
        $("fullMarks").value = paper.fullMarks || "";

        questionDraft = (paper.questions || []).map(q => ({
          type: q.type || "",
          text: q.text || "",
          marks: Number(q.marks) || 0,
          subquestions: q.subquestions || ["", "", "", ""],
          options: q.options || ["", "", "", ""]
        }));

        editingPaperId = paper.id;

        renderQuestionDraft();
        showPage("questions");
        window.scrollTo(0, 0);
      };

      const print = document.createElement("button");
      print.textContent = "A4 প্রিন্ট";
      print.onclick = () => printPaper(paper);

      const remove = document.createElement("button");
      remove.className = "danger";
      remove.textContent = "মুছুন";

      remove.onclick = async () => {
        if (!confirm("প্রশ্নপত্র মুছবেন?")) return;

        try {
          await removeData("questionPapers", paper.id);
          await loadMyPapers();
          await loadReviewPapers();
          await loadDashboard();
        } catch (e) {
          msg(e.message);
        }
      };

      div.append(h, status, edit, print, remove);
      area.appendChild(div);
    });

  } catch (error) {
    $("myQuestionPapers").textContent = error.message;
  }
}

/* ADMIN REVIEW */

async function loadReviewPapers() {
  try {
    const papers = await getAll("questionPapers");
    const area = $("pendingQuestionPapers");
    area.innerHTML = "";

    papers.reverse().forEach(paper => {
      const div = document.createElement("div");
      div.className = "card";

      const h = document.createElement("h3");
      h.textContent =
        `${paper.examName} | ${paper.studentClass} | ${paper.subject}`;

      const status = document.createElement("p");
      status.textContent = "অবস্থা: " + (paper.status || "pending");

      const print = document.createElement("button");
      print.textContent = "দেখুন / A4 প্রিন্ট";
      print.onclick = () => printPaper(paper);

      div.append(h, status, print);

      if (paper.status !== "approved") {
        const approve = document.createElement("button");
        approve.textContent = "অনুমোদন";

        approve.onclick = async () => {
          if (!confirm("প্রশ্নপত্র অনুমোদন করবেন?")) return;

          try {
            await updateDoc(
              doc(db, "questionPapers", paper.id),
              {
                status: "approved",
                approvedBy: currentUser.uid,
                approvedAt: serverTimestamp()
              }
            );

            await loadReviewPapers();
            await loadMyPapers();
            await loadDashboard();

            msg("প্রশ্নপত্র অনুমোদিত হয়েছে.");

          } catch (e) {
            msg(e.message);
          }
        };

        const reject = document.createElement("button");
        reject.className = "danger";
        reject.textContent = "প্রত্যাখ্যান";

        reject.onclick = async () => {
          if (!confirm("প্রত্যাখ্যান করবেন?")) return;

          try {
            await updateDoc(
              doc(db, "questionPapers", paper.id),
              { status: "rejected" }
            );

            await loadReviewPapers();
            await loadMyPapers();

          } catch (e) {
            msg(e.message);
          }
        };

        div.append(approve, reject);
      }

      area.appendChild(div);
    });

  } catch (error) {
    $("pendingQuestionPapers").textContent = error.message;
  }
}

/* A4 QUESTION PAPER */

function printPaper(paper) {
  const questions = Array.isArray(paper.questions)
    ? paper.questions : [];

  const questionHTML = questions.map((q, i) => {
    const subs = (q.subquestions || []).map((item, j) =>
      item
        ? `<p>${["ক)", "খ)", "গ)", "ঘ)"][j]} ${escapeHTML(item)}</p>`
        : ""
    ).join("");

    const options = (q.options || []).map((item, j) =>
      item
        ? `<span>${["ক)", "খ)", "গ)", "ঘ)"][j]} ${escapeHTML(item)}</span>`
        : ""
    ).join(" &nbsp;&nbsp; ");

    return `
      <div class="question">
        <div class="qhead">
          <strong>${i + 1}. ${escapeHTML(q.text)}</strong>
          <b>${Number(q.marks) || 0} নম্বর</b>
        </div>
        ${subs}
        <div class="options">${options}</div>
      </div>
    `;
  }).join("");

  const win = window.open("", "_blank");

  if (!win) return msg("ব্রাউজারের Pop-up অনুমতি দিন।");

  win.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>${escapeHTML(paper.examName)}</title>
      <style>
        @page { size:A4; margin:12mm; }
        body {
          font-family:"Noto Sans Bengali","Nirmala UI",Arial,sans-serif;
          color:#000;
          font-size:13px;
          line-height:1.5;
        }
        .heading {
          text-align:center;
          border-bottom:1px solid #000;
          padding-bottom:9px;
        }
        .info {
          display:flex;
          justify-content:space-between;
          gap:12px;
          margin-top:7px;
          flex-wrap:wrap;
        }
        .question {
          margin:13px 0;
          break-inside:avoid;
        }
        .qhead {
          display:flex;
          justify-content:space-between;
          gap:12px;
        }
        .question p {
          margin:5px 0 5px 20px;
        }
        .options {
          margin:6px 0 0 20px;
          display:flex;
          gap:16px;
          flex-wrap:wrap;
        }
        @media print {
          body { print-color-adjust:exact; }
        }
      </style>
    </head>
    <body>
      <div class="heading">
        <h2>ইসলামপুর উচ্চ বিদ্যালয়</h2>
        <h3>${escapeHTML(paper.examName || "পরীক্ষা")}</h3>

        <div class="info">
          <span>শ্রেণি: ${escapeHTML(paper.studentClass || "")}</span>
          <span>বিষয়: ${escapeHTML(paper.subject || "")}</span>
          <span>তারিখ: ${escapeHTML(paper.examDate || "")}</span>
        </div>

        <div class="info">
          <span>সময়: ${escapeHTML(paper.examTime || "")}</span>
          <span>পূর্ণমান: ${Number(paper.fullMarks) || 0}</span>
          <span>প্রশ্নের নম্বর: ${Number(paper.totalQuestionMarks) || questions.reduce((s,q)=>s+(Number(q.marks)||0),0)}</span>
        </div>
      </div>

      ${questionHTML}

      <script>
        window.onload = () => window.print();
      <\/script>
    </body>
    </html>
  `);

  win.document.close();
}

/* GENERAL PRINT */

function openPrintWindow(title, content) {
  const win = window.open("", "_blank");

  if (!win) return msg("ব্রাউজারের Pop-up অনুমতি দিন।");

  win.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>${escapeHTML(title)}</title>
      <style>
        @page { size:A4; margin:12mm; }
        body {
          font-family:"Noto Sans Bengali","Nirmala UI",Arial,sans-serif;
        }
        table {
          border-collapse:collapse;
          width:100%;
        }
        th,td {
          border:1px solid #555;
          padding:7px;
        }
      </style>
    </head>
    <body>
      <h2>ইসলামপুর উচ্চ বিদ্যালয়</h2>
      <h3>${escapeHTML(title)}</h3>
      ${content}

      <script>
        window.onload = () => window.print();
      <\/script>
    </body>
    </html>
  `);

  win.document.close();
}
