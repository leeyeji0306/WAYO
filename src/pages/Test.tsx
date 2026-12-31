import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { api, load, toast, useStore } from "../api";
import { Cloud, Folder, Friend } from "../art";
import { AREAS, type Area, type Question } from "../types";
import { Back, Screen, Win } from "../ui";

export function TestIntro() {
  const { inProgress } = useStore().data!;
  const [info, setInfo] = useState<{ count: number; minutes: number }>();
  useEffect(() => { api<{ count: number; minutes: number }>("/tests/current").then(setInfo).catch(e => toast(e.message)); }, []);
  return (
    <Screen tab="/test">
      <Back title="나 알아보기" />
      <div className="flex flex-col items-center text-center"><Friend name="cloud" height={120} /><h1 className="title mt-2 text-[44px]">다섯 가지로<br />나를 살펴봐요</h1></div>
      <ul className="flex flex-col gap-2">
        {AREAS.map(a => (
          <li key={a.id} className="card flex items-center gap-3 p-3">
            <Folder area={a.id} size={46} />
            <span><strong className="jua block font-normal">{a.label}</strong><span className="text-xs">{a.desc}</span></span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-2 gap-2 text-center">
        <div className="card p-3"><dt className="text-xs">질문 수</dt><dd className="jua text-lg">{info ? `${info.count}개` : "…"}</dd></div>
        <div className="card p-3"><dt className="text-xs">예상 시간</dt><dd className="jua text-lg">{info ? `약 ${info.minutes}분` : "…"}</dd></div>
      </dl>
      <p className="card !bg-[#fff5bd] p-3 text-[13px] leading-6">정답도, 좋은 점수도 없어요. 되고 싶은 모습이 아니라 요즘의 나를 떠올리며 답해 주세요. 오래 고민하지 말고 먼저 떠오르는 답을 고르면 돼요.</p>
      <Link to="/test/play" className="btn btn-yellow">{inProgress ? "이어서 하기" : "시작하기"}</Link>
    </Screen>
  );
}

type Session = { id: number; answers: Record<string, string>; questions: Question[]; chapters: Record<Area, string> };

export function TestPlay() {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session>();
  const [index, setIndex] = useState(0);
  const [intro, setIntro] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const timer = useRef(0);

  useEffect(() => {
    api<Session>("/test-sessions", "POST").then(s => {
      const first = s.questions.findIndex(q => !s.answers[q.id]);
      const at = first < 0 ? s.questions.length - 1 : first;
      setSession(s);
      setIndex(at);
      setIntro(at === 0 || s.questions[at - 1].chapter !== s.questions[at].chapter);
    }).catch(e => toast(e.message));
    return () => clearTimeout(timer.current);
  }, []);

  if (!session) return <Screen plain><p role="status" className="jua mt-24 text-center">문항을 불러오는 중…</p></Screen>;
  const { questions } = session;
  const q = questions[index];
  const chapter = AREAS.findIndex(a => a.id === q.chapter);
  const inChapter = questions.filter(x => x.chapter === q.chapter);
  const last = index === questions.length - 1;
  const answer = session.answers[q.id];
  const [best = "", worst = ""] = draft.length ? draft : (answer?.split(",") ?? []);

  function go(to: number) {
    clearTimeout(timer.current);
    setDraft([]);
    setIntro(to > index && questions[to].chapter !== questions[index].chapter);
    setIndex(to);
    window.scrollTo(0, 0);
  }
  function choose(value: string) {
    setSession(s => s && { ...s, answers: { ...s.answers, [q.id]: value } });
    // 답은 고른 순서대로 저장한다.
    saving.current = saving.current
      .then(() => api(`/test-sessions/${session!.id}/answers/${q.id}`, "PUT", { answer: value }))
      .catch(() => toast("답을 저장하지 못했어요. 다시 골라 주세요"));
    clearTimeout(timer.current);
    if (!last) timer.current = window.setTimeout(() => go(index + 1), 350);
  }
  function pickTriple(slot: 0 | 1, value: string) {
    const next = [best, worst];
    next[slot] = value;
    if (next[1 - slot] === value) next[1 - slot] = "";
    setDraft(next);
    if (next[0] && next[1]) choose(next.join(","));
    else clearTimeout(timer.current);
  }

  async function finish() {
    setBusy(true);
    try {
      await saving.current;
      await api(`/test-sessions/${session!.id}/complete`, "POST");
      await load();
      navigate(`/result/${session!.id}`, { replace: true });
    } catch (e) {
      toast((e as Error).message);
      setBusy(false);
    }
  }
  async function later() {
    await saving.current;
    await load();
    navigate("/home");
  }

  const done = questions.filter(x => session.answers[x.id]).length;
  const percent = Math.round((done / questions.length) * 100);
  const label = AREAS[chapter].label;
  const guide = best && !worst ? "이제 다른 글에서 ‘덜 중요’도 하나 골라 주세요"
    : worst && !best ? "이제 다른 글에서 ‘가장 중요’도 하나 골라 주세요"
    : "두 가지를 모두 고르면 다음으로 넘어가요";

  return (
    <Screen plain>
      <header className="flex justify-between">
        <button type="button" className="chip !min-h-11" onClick={() => go(index - 1)} style={{ visibility: index ? "visible" : "hidden" }}>이전</button>
        <button type="button" className="chip !min-h-11" onClick={later}>나중에 이어하기</button>
      </header>
      <ol className="grid grid-cols-5 text-center">
        {AREAS.map((a, i) => (
          <li key={a.id} aria-current={i === chapter ? "step" : undefined} className="jua flex flex-col items-center gap-1 text-xs">
            <img src="/art/star.svg" alt="" className={`size-8 ${i > chapter ? "opacity-40" : ""}`} />
            <span className={`rounded px-1.5 py-0.5 ${i === chapter ? "bg-sun" : ""}`}>{a.label}</span>
          </li>
        ))}
      </ol>
      <div>
        <div role="progressbar" aria-label="진행률" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-3 overflow-hidden rounded-full border-2 border-line bg-white">
          <div className="h-full bg-sun transition-[width]" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-1 text-center text-xs">전체 {percent}% · {index + 1} / {questions.length}</p>
      </div>

      {intro ? (
        <>
          <Win title={`${chapter + 1}번째 이야기 · ${label}`} tone="blue">
            <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
              <Friend name="cloud" height={120} />
              <h1 className="title text-[34px]">{chapter ? "좋아요, 다음으로 가요" : "이제 시작해 볼까요?"}</h1>
              <p className="text-sm leading-7">{session.chapters[q.chapter]}</p>
              <p className="tag">{inChapter.length}개 질문</p>
            </div>
          </Win>
          <button type="button" className="btn btn-yellow" onClick={() => setIntro(false)}>시작하기</button>
        </>
      ) : (
        <>
          <Win title={`${label} ${inChapter.indexOf(q) + 1} / ${inChapter.length}`}>
            <div className="dots relative flex h-28 items-end justify-center border-b-2 border-line bg-[#bfe2fe]">
              <Cloud className="absolute top-5 left-4 w-20" /><Cloud className="absolute top-10 right-3 w-14" />
              <Friend name="cloud" height={88} className="relative" />
            </div>
            <fieldset key={q.id} className="flex flex-col gap-2.5 p-4">
              <legend className="title float-left mb-2 w-full text-[30px]">{q.kind === "ab" ? "어느 쪽에 더 가까운가요?" : q.kind === "triple" ? "가장 중요한 것 하나, 덜 중요한 것 하나를 골라 주세요" : q.text}</legend>
              {q.kind === "ab" && q.text.split("\n").map((t, i) => (
                <p key={t} className={`flex gap-3 rounded-xl border-2 border-line p-3 text-[15px] leading-6 ${i ? "bg-pink" : "bg-sky"}`}><b className="jua">{i ? "B" : "A"}</b>{t}</p>
              ))}
              {q.kind === "triple" && <p role="status" className={`rounded-lg px-3 py-2 text-[13px] ${draft.includes("") ? "bg-sun" : "bg-[#e3f1ff]"}`}>{guide}</p>}
              {q.kind === "triple" ? q.options.map(o => (
                <div key={o.value} className="card p-3">
                  <p className="text-[15px]">{o.text}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button type="button" aria-label={`${o.text}: 가장 중요`} aria-pressed={best === o.value} onClick={() => pickTriple(0, o.value)} className="chip">가장 중요</button>
                    <button type="button" aria-label={`${o.text}: 덜 중요`} aria-pressed={worst === o.value} onClick={() => pickTriple(1, o.value)} className="chip aria-pressed:!bg-pink">덜 중요</button>
                  </div>
                </div>
              )) : q.options.map(o => <button key={o.value} type="button" aria-pressed={answer === o.value} onClick={() => choose(o.value)} className="pick !min-h-12">{o.text}</button>)}
            </fieldset>
          </Win>
          {last
            ? <button type="button" className="btn btn-yellow" disabled={done < questions.length || busy} onClick={finish}>{busy ? "결과를 만드는 중…" : "결과 보기"}</button>
            : answer && !draft.includes("") && <button type="button" className="chip mx-auto" onClick={() => go(index + 1)}>다음 질문</button>}
          {q.kind !== "triple" && <p className="text-center text-xs">고르면 바로 저장하고 넘어가요</p>}
        </>
      )}
    </Screen>
  );
}
