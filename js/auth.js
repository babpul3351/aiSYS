// 로그인 / 회원가입 / 로그아웃 / 비밀번호 재설정
import { auth, db, authMod, fsMod } from "./firebase.js";

const {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail,
} = authMod;
const { doc, setDoc, serverTimestamp } = fsMod;

// Firebase 오류 코드를 한국어 안내로 바꿉니다.
const ERROR_MESSAGES = {
  "auth/email-already-in-use": "이미 가입된 이메일입니다.",
  "auth/invalid-email": "이메일 형식이 올바르지 않습니다.",
  "auth/weak-password": "비밀번호는 6자 이상이어야 합니다.",
  "auth/missing-password": "비밀번호를 입력해 주세요.",
  "auth/invalid-credential": "이메일 또는 비밀번호가 올바르지 않습니다.",
  "auth/user-not-found": "이메일 또는 비밀번호가 올바르지 않습니다.",
  "auth/wrong-password": "이메일 또는 비밀번호가 올바르지 않습니다.",
  "auth/too-many-requests": "시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.",
  "auth/network-request-failed": "네트워크 연결을 확인해 주세요.",
  "auth/operation-not-allowed": "Firebase 콘솔에서 이메일/비밀번호 로그인이 꺼져 있습니다.",
  "auth/unauthorized-domain": "이 주소가 Firebase 승인된 도메인에 없습니다.",
};

function toMessage(err) {
  return ERROR_MESSAGES[err?.code] || `오류가 발생했습니다 (${err?.code || err?.message})`;
}

const $ = (id) => document.getElementById(id);

export function initAuth(onUserChange) {
  const modal = $("auth-modal");
  const loginForm = $("login-form");
  const signupForm = $("signup-form");
  const tabLogin = $("tab-login");
  const tabSignup = $("tab-signup");
  const msg = $("auth-message");

  // ----- 화면 표시 -----
  function showMessage(text, ok = false) {
    msg.textContent = text;
    msg.classList.toggle("ok", ok);
  }

  function openModal(tab = "login") {
    switchTab(tab);
    modal.classList.remove("hidden");
    modal.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    modal.classList.add("hidden");
    modal.setAttribute("aria-hidden", "true");
    loginForm.reset();
    signupForm.reset();
    showMessage("");
  }

  function switchTab(tab) {
    const isLogin = tab === "login";
    tabLogin.classList.toggle("active", isLogin);
    tabSignup.classList.toggle("active", !isLogin);
    loginForm.classList.toggle("hidden", !isLogin);
    signupForm.classList.toggle("hidden", isLogin);
    showMessage("");
  }

  function renderUser(user) {
    $("btn-open-auth").classList.toggle("hidden", !!user);
    $("user-box").classList.toggle("hidden", !user);
    if (user) {
      $("user-name").textContent = `${user.displayName || user.email} 님`;
    }
  }

  function setBusy(form, busy) {
    form.querySelectorAll("button, input").forEach((el) => {
      el.disabled = busy;
    });
  }

  // ----- 이벤트 -----
  $("btn-open-auth").addEventListener("click", () => openModal("login"));
  $("btn-close-auth").addEventListener("click", closeModal);
  tabLogin.addEventListener("click", () => switchTab("login"));
  tabSignup.addEventListener("click", () => switchTab("signup"));

  // 바깥 영역 클릭, Esc 키로 닫기
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) closeModal();
  });

  // 로그인
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("login-email").value.trim();
    const password = $("login-password").value;
    if (!email || !password) {
      showMessage("이메일과 비밀번호를 입력해 주세요.");
      return;
    }
    setBusy(loginForm, true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      closeModal();
    } catch (err) {
      showMessage(toMessage(err));
    } finally {
      setBusy(loginForm, false);
    }
  });

  // 회원가입
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nickname = $("signup-nickname").value.trim();
    const email = $("signup-email").value.trim();
    const password = $("signup-password").value;
    const password2 = $("signup-password2").value;

    if (nickname.length < 2 || nickname.length > 12) {
      showMessage("닉네임은 2~12자로 입력해 주세요.");
      return;
    }
    if (!email) {
      showMessage("이메일을 입력해 주세요.");
      return;
    }
    if (password.length < 6) {
      showMessage("비밀번호는 6자 이상이어야 합니다.");
      return;
    }
    if (password !== password2) {
      showMessage("비밀번호 확인이 일치하지 않습니다.");
      return;
    }

    setBusy(signupForm, true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: nickname });
      renderUser(auth.currentUser); // 닉네임 반영 후 다시 표시

      // Firestore에 사용자 기본 정보 저장 (보안 규칙: 본인 uid 문서만 쓰기 가능)
      try {
        await setDoc(doc(db, "users", cred.user.uid), {
          nickname,
          email,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        // 계정은 이미 만들어졌으므로 가입 자체는 성공으로 처리하고 원인만 콘솔에 남깁니다.
        console.error("사용자 문서 저장 실패:", err);
      }

      closeModal();
    } catch (err) {
      showMessage(toMessage(err));
    } finally {
      setBusy(signupForm, false);
    }
  });

  // 비밀번호 재설정 메일
  $("btn-reset").addEventListener("click", async () => {
    const email = $("login-email").value.trim();
    if (!email) {
      showMessage("이메일 칸에 가입한 이메일을 먼저 입력해 주세요.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      // 이메일 열거 보호가 켜져 있으면 미가입 이메일이어도 오류가 나지 않아 이렇게 안내합니다.
      showMessage("가입된 이메일이라면 비밀번호 재설정 메일이 발송됩니다. 스팸함도 확인해 주세요.", true);
    } catch (err) {
      showMessage(toMessage(err));
    }
  });

  // 로그아웃
  $("btn-logout").addEventListener("click", async () => {
    try {
      await signOut(auth);
    } catch (err) {
      alert(toMessage(err));
    }
  });

  // 로그인 상태 변화 감지 (새로고침해도 로그인 유지)
  onAuthStateChanged(auth, (user) => {
    renderUser(user);
    if (onUserChange) onUserChange(user);
  });
}

export function getCurrentUser() {
  return auth.currentUser;
}