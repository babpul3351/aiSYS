// Firebase 초기화 모듈
// 버전은 config.js의 FIREBASE_VERSION 하나만 바꾸면 되도록 동적 import를 사용합니다.
import { firebaseConfig, FIREBASE_VERSION } from "./config.js";

const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;

const appMod = await import(`${base}/firebase-app.js`);
const authMod = await import(`${base}/firebase-auth.js`);
const fsMod = await import(`${base}/firebase-firestore.js`);

export const app = appMod.initializeApp(firebaseConfig);
export const auth = authMod.getAuth(app);
export const db = fsMod.getFirestore(app);

// 5단계 이후(로그인, 찜, 일정)에서 함수들을 꺼내 쓰기 위해 모듈 자체도 내보냅니다.
export { authMod, fsMod };