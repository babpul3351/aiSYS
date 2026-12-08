// 고캠핑 API 호출 모듈
// 오퍼레이션 이름은 공공데이터포털 활용신청 상세기능 목록 기준입니다.
import { GOCAMPING_KEY } from "./config.js";

const BASE = "https://apis.data.go.kr/B551011/GoCamping";

async function call(operation, params = {}) {
  const query = new URLSearchParams({
    serviceKey: GOCAMPING_KEY,
    MobileOS: "ETC",
    MobileApp: "CampMate",
    _type: "json",
    numOfRows: "10",
    pageNo: "1",
    ...params,
  });

  const res = await fetch(`${BASE}/${operation}?${query.toString()}`);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  // 인증키 오류 등은 JSON이 아닌 형식으로 올 수 있어서 먼저 텍스트로 받습니다.
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`JSON이 아닌 응답: ${text.slice(0, 200)}`);
  }

  const header = data?.response?.header;
  if (header?.resultCode !== "0000") {
    throw new Error(`API 오류 ${header?.resultCode}: ${header?.resultMsg}`);
  }

  const body = data.response.body;
  // 결과가 없으면 items가 빈 문자열일 수 있고, 1건이면 배열이 아닐 수 있어 둘 다 대비합니다.
  let items = body?.items?.item ?? [];
  if (!Array.isArray(items)) {
    items = [items];
  }

  return { items, totalCount: Number(body?.totalCount ?? 0) };
}

// 기본 목록
export function fetchBasedList(params = {}) {
  return call("basedList", params);
}

// 위치 기반 목록 (mapX: 경도, mapY: 위도, radius: 반경)
// radius 단위와 최대값은 가이드 문서로 확인 후 6단계에서 확정합니다.
export function fetchLocationBasedList({ mapX, mapY, radius, ...rest }) {
  return call("locationBasedList", { mapX, mapY, radius, ...rest });
}

// 키워드 검색
export function fetchSearchList({ keyword, ...rest }) {
  return call("searchList", { keyword, ...rest });
}