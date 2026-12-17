/* bridge.js — 학내 판(파이4)에서만 켜지는 브리지 연결.
   같은 주소의 /api/health 가 socratic-bridge로 답할 때만 on 이 된다.
   GitHub Pages 판에서는 응답이 없으므로 아무 일도 하지 않는다(앱은 지금처럼 이 기기에만 저장). */
(function () {
  "use strict";
  var B = { on: false };
  B.ready = fetch("/api/health", { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { B.on = !!(j && j.service === "socratic-bridge"); return B.on; })
    .catch(function () { return false; });

  /* 응답 1건 보내기. rec = {lesson, student, text, type?, trail?, meta?} → true/false */
  B.send = function (rec) {
    if (!B.on) return Promise.resolve(false);
    var body = Object.assign({ source: "web" }, rec);
    return fetch("/api/answers", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  };

  /* 교사용 글 받아 오기(PIN 필요). → {ok, status, text} */
  B.getText = function (path, pin) {
    return fetch(path, { headers: { "X-Teacher-Pin": pin }, cache: "no-store" })
      .then(function (r) { return r.text().then(function (t) { return { ok: r.ok, status: r.status, text: t }; }); })
      .catch(function () { return { ok: false, status: 0, text: "" }; });
  };

  window.SocraticBridge = B;
})();
