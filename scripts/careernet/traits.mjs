// 커리어넷에는 WAYO 의 관심·강점 값이 없다. 직업의 "적성 직업군"(aptit_name)으로 정한 초안이며, 팀에서 검토해 고친다.
const INTEREST = { make: "만들기", inquire: "탐구하기", express: "표현하기", help: "돕기", lead: "이끌기", organize: "정리하기" };
const STRENGTH = { s_make: "다루는 힘", s_analyze: "분석하는 힘", s_express: "표현하는 힘", s_empathy: "공감하는 힘", s_lead: "이끄는 힘", s_care: "챙기는 힘" };

const GROUPS = {
  "make s_make": ["운동 관련직", "일반운전 관련직", "기능직", "의복제조 관련직", "조리 관련직", "고급 운전 관련직", "공학 기술직", "농생명산업 관련직", "자연친화 관련직"],
  "make inquire s_make s_analyze": ["공학 전문직", "IT관련전문직"],
  "express s_express": ["무용 관련직", "음악 관련직", "악기 관련직", "연기 관련직", "미술 및 공예 관련직", "기타 특수 예술직", "작가 관련직", "디자인 관련직", "영상 관련직", "언어 관련 전문직"],
  "express make s_express s_make": ["웹·게임·애니메이션 관련직", "이미용 관련직"],
  "help s_empathy": ["사회서비스직", "교육관련 서비스직", "보건의료 관련 서비스직", "일반 서비스직"],
  "help express s_empathy s_express": ["인문계 교육 관련직"],
  "help inquire s_empathy s_analyze": ["이공계 교육 관련직", "의료관련 전문직"],
  "help organize s_care": ["안전 관련직"],
  "lead s_lead": ["영업관련 서비스직", "매니지먼트 관련직"],
  "lead express s_lead s_express": ["기획서비스직", "예술기획 관련직", "기타 게임·오락·스포츠 관련직"],
  "lead organize s_analyze s_care": ["금융 및 경영 관련직"],
  "lead help s_lead s_analyze": ["법률 및 사회활동 관련직"],
  "organize s_care": ["회계 관련직", "사무 관련직"],
  "inquire s_analyze": ["인문 및 사회과학 관련직", "이학 전문직", "환경관련 전문직"],
};
const key = s => String(s ?? "").replace(/[\s·ㆍ・]/g, "");
const MAP = new Map(Object.entries(GROUPS).flatMap(([traits, names]) => names.map(n => [key(n), traits.split(" ")])));

export const hasGroup = name => MAP.has(key(name));

export function jobTraits(aptitName) {
  return (MAP.get(key(aptitName)) ?? []).map(id => {
    const interest = INTEREST[id];
    return interest
      ? { type: "interest", trait: interest, reason: `‘${interest}’ 활동을 좋아하는 사람이 살펴볼 만한 ${aptitName} 직업이에요.` }
      : { type: "strength", trait: STRENGTH[id], reason: `‘${STRENGTH[id]}’을 살릴 수 있는 ${aptitName} 직업이에요.` };
  });
}

/** 전공은 관련 직업에서 가장 많이 나온 값을 종류별로 두 개까지 가져온다. */
export function majorTraits(jobs) {
  const count = new Map();
  for (const job of jobs) for (const t of job.traits) {
    const k = `${t.type}|${t.trait}`;
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  const sorted = [...count].sort((a, b) => b[1] - a[1]).map(([k]) => k.split("|"));
  return ["interest", "strength"].flatMap(type => sorted.filter(x => x[0] === type).slice(0, 2).map(([, trait]) => ({
    type, trait,
    reason: type === "interest" ? `관련 직업에 ‘${trait}’ 관심과 이어지는 일이 있어요.` : `관련 직업에서 ‘${trait}’을 살릴 수 있어요.`,
  })));
}
