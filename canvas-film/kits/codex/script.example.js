/* script.js — THE STORY of one film: beats, on-screen words, end card. Scenes read window.SCRIPT.
   Placeholder for the codex template (the plan of a sheepfold draws itself on old paper; its gate is drawn last, in red,
   and the sheet pushes in on it): replace every line with this film's words (scripture verbatim from 개역개정, with its
   source line). The plan holds no words: captions sit on the paper under the drawing. */
window.SCRIPT = {
  DUR: 30,
  beat: {
    turn: 0.6,     // the dark sheet before turns over like a page
    draw: 1.8,     // the pen starts: red-chalk construction, then the walls, hatched
    gate: 10.6,    // the one red line across the gate (the last ~10 % of the drawing)
    push: 12.0,    // the sheet pushes in on the gate
    end: 25.8,     // end card
  },
  // [from, to, text, source?] — ≤ 2 lines, ≥ ~3.5 s each
  lines: [
    [2.2, 6.8, '오래된 종이 위에\n그려지는 우리'],
    [7.2, 10.4, '돌담 둘레에\n문은 하나'],
    [11.0, 18.4, '여기에 성경 구절 한 줄', '책 1:1 (개역개정)'],
    [19.0, 25.2, '그림이 말하는 것을\n한 줄로'],
  ],
  endCard: { title: '영상 제목을\n여기에', passage: '본문 장:절', by: '채널 이름', cta: '이 장을 직접 읽어 보세요' },
};
