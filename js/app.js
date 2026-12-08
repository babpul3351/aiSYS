// 4단계 연결 테스트: 카카오맵, Firebase, 고캠핑 API가 모두 작동하는지 확인합니다.
import { KAKAO_JS_KEY, GOCAMPING_KEY, FIREBASE_VERSION } from "./config.js";
import { fetchBasedList } from "./api.js";

function setStatus(id, ok, text) {
  const el = document.getElementById(id);
  el.className = ok ? "ok" : "fail";
  el.textContent = text;
}

function isPlaceholder(value) {
  return typeof value !== "string" || value.startsWith("여기에");
}

// 카카오맵 SDK를 config.js의 키로 불러옵니다.
function loadKakao() {
  return new Promise((resolve, reject) => {
    if (isPlaceholder(KAKAO_JS_KEY)) {
      reject(new Error("config.js에 JavaScript 키를 넣어 주세요"));
      return;
    }
    const script = document.createElement("script");
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_JS_KEY}&autoload=false`;
    script.onload = () => window.kakao.maps.load(resolve);
    script.onerror = () =>
      reject(new Error("SDK 로드 실패 (키 또는 JavaScript SDK 도메인 등록 확인)"));
    document.head.appendChild(script);
  });
}

async function checkFirebase() {
  if (isPlaceholder(FIREBASE_VERSION)) {
    throw new Error("config.js에 FIREBASE_VERSION을 넣어 주세요");
  }
  const { app } = await import("./firebase.js");
  return app.options.projectId;
}

function renderCamps(map, items) {
  const list = document.getElementById("list");
  list.innerHTML = "";

  const bounds = new kakao.maps.LatLngBounds();
  const infoWindow = new kakao.maps.InfoWindow({ removable: true });

  items.forEach((camp) => {
    const lat = Number(camp.mapY); // mapY = 위도
    const lng = Number(camp.mapX); // mapX = 경도
    if (!lat || !lng) return;

    const pos = new kakao.maps.LatLng(lat, lng);
    const marker = new kakao.maps.Marker({ map, position: pos });
    bounds.extend(pos);

    const info = document.createElement("div");
    info.className = "info";
    info.textContent = camp.facltNm;

    const open = () => {
      infoWindow.setContent(info);
      infoWindow.open(map, marker);
      map.panTo(pos);
    };
    kakao.maps.event.addListener(marker, "click", open);

    const li = document.createElement("li");
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = camp.facltNm;
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = `${camp.induty || "유형 정보 없음"} · ${camp.doNm || ""} ${camp.sigunguNm || ""}`;
    li.append(name, meta);
    li.addEventListener("click", open);
    list.appendChild(li);
  });

  if (!bounds.isEmpty()) {
    map.setBounds(bounds);
  }
}

async function main() {
  // 1) 카카오맵
  let map = null;
  try {
    await loadKakao();
    map = new kakao.maps.Map(document.getElementById("map"), {
      center: new kakao.maps.LatLng(36.5, 127.8),
      level: 13,
    });
    setStatus("st-kakao", true, "카카오맵: 정상");
  } catch (err) {
    setStatus("st-kakao", false, `카카오맵: ${err.message}`);
  }

  // 2) Firebase
  try {
    const projectId = await checkFirebase();
    setStatus("st-firebase", true, `Firebase: 정상 (${projectId})`);
  } catch (err) {
    setStatus("st-firebase", false, `Firebase: ${err.message}`);
  }

  // 3) 고캠핑 API (트래픽 절약을 위해 5건만)
  try {
    if (isPlaceholder(GOCAMPING_KEY)) {
      throw new Error("config.js에 인증키를 넣어 주세요");
    }
    const { items, totalCount } = await fetchBasedList({ numOfRows: "5" });
    setStatus("st-api", true, `고캠핑 API: 정상 (전체 ${totalCount}건 중 ${items.length}건 표시)`);
    if (map) {
      renderCamps(map, items);
    }
  } catch (err) {
    // fetch 자체가 실패하면 브라우저 콘솔에 CORS 오류가 있는지 확인해야 합니다.
    setStatus("st-api", false, `고캠핑 API: ${err.message}`);
  }
}

main();