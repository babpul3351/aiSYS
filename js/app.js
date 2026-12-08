// 앱 진입점: 카카오맵 + 로그인 상태 + 캠핑장 목록
import { KAKAO_JS_KEY } from "./config.js";
import { fetchBasedList } from "./api.js";

let map = null;
let currentUser = null;

function setMessage(text, isError = false) {
  const el = document.getElementById("message");
  el.textContent = text;
  el.classList.toggle("error", isError);
}

// 카카오맵 SDK를 config.js의 키로 불러옵니다.
function loadKakao() {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_JS_KEY}&autoload=false`;
    script.onload = () => window.kakao.maps.load(resolve);
    script.onerror = () =>
      reject(new Error("카카오맵을 불러오지 못했습니다 (키 또는 JavaScript SDK 도메인 등록 확인)"));
    document.head.appendChild(script);
  });
}

function renderCamps(items) {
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

// 로그인 상태가 바뀔 때마다 호출됩니다. (8~9단계에서 찜, 일정 불러오기를 여기에 연결)
function handleUserChange(user) {
  currentUser = user;
}

async function main() {
  // 1) 로그인 기능 (Firebase가 실패해도 지도는 뜨도록 분리)
  try {
    const { initAuth } = await import("./auth.js");
    initAuth(handleUserChange);
  } catch (err) {
    console.error(err);
    document.getElementById("btn-open-auth").disabled = true;
    setMessage("로그인 기능을 불러오지 못했습니다. config.js의 Firebase 설정을 확인해 주세요.", true);
  }

  // 2) 지도
  try {
    await loadKakao();
    map = new kakao.maps.Map(document.getElementById("map"), {
      center: new kakao.maps.LatLng(36.5, 127.8),
      level: 13,
    });
  } catch (err) {
    setMessage(err.message, true);
    return;
  }

  // 3) 캠핑장 (6단계에서 내 주변 검색으로 교체 예정, 지금은 5건만)
  try {
    const { items } = await fetchBasedList({ numOfRows: "5" });
    renderCamps(items);
  } catch (err) {
    setMessage(`캠핑장 정보를 불러오지 못했습니다: ${err.message}`, true);
  }
}

main();