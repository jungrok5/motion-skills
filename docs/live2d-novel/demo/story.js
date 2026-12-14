// The Last Ferry of Lanternfall: the worked example (see BRIEF.md). Original story and characters.
// Seren keeps the sky-harbor lamps; Kael is a wind courier who arrives late with a letter.
// Render path: keep the letter for the crossing (story.path); the live page lets the reader choose.

const DUSK = {
  light: { rim: [1.0, 0.7, 0.42], rimDir: [-1, -0.25], rimAmt: 0.5, tint: [1.0, 0.92, 0.84], tintAmt: 0.22, shadow: [0.78, 0.72, 0.86] },
  grade: { gain: [1.03, 1.0, 0.96], lift: [0.015, 0.008, 0.02], gamma: 1.0, sat: 1.04, vig: 0.38, bloom: 0.42, bloomTh: 0.7 },
  fx: { glow: 0.55, motes: 24, moteAmt: 0.8, stars: 0, lanterns: 0 },
};
const NIGHT = {
  light: { rim: [0.62, 0.78, 1.0], rimDir: [-1, -0.6], rimAmt: 0.55, tint: [0.7, 0.78, 1.0], tintAmt: 0.45, shadow: [0.62, 0.66, 0.9] },
  grade: { gain: [0.98, 1.0, 1.05], lift: [0.01, 0.015, 0.035], gamma: 1.02, sat: 1.06, vig: 0.45, bloom: 0.55, bloomTh: 0.62 },
  fx: { glow: 1.1, motes: 18, moteAmt: 1, stars: 1, lanterns: 0.85 },
};

export default {
  title: 'The Last Ferry of Lanternfall',
  fps: 30,
  path: { letter: 'keep' },
  cast: {
    seren: { name: 'Seren', rig: 'cast/seren/', color: '#7fd6cf', h: 1190, seed: 11 },
    kael: { name: 'Kael', rig: 'cast/kael/', color: '#ffb35c', h: 1230, seed: 29 },
  },
  bgs: { harbor: 'bg/harbor/', deck: 'bg/deck/' },
  defaults: DUSK,
  script: [
    { bg: 'harbor', variant: 'night', mix: 0, wind: 150, ...DUSK, cam: { zoom: 1.0 } },
    { title: 'The Last Ferry of Lanternfall', sub: 'a sky-harbor story', dur: 4.6 },
    { narrate: 'Every autumn the last ferry leaves Lanternfall at nightfall. Someone has to keep the pier lit until it goes.' },
    { show: 'seren', at: 0.34, look: 'down', expr: 'neutral' },
    { cam: { zoom: 1.08, focus: 'seren' }, dur: 5, e: 'sine' },
    { say: 'seren', text: 'Forty-two lamps. Forty-one lit.', act: 'sigh', look: [0.55, 0.1] },
    { who: 'seren', think: 'Mother would have called that close enough. Mother also left on this ferry and never wrote back.', expr: 'sad', look: 'down' },
    { narrate: 'A gust came up off the clouds, and with it, a courier.' },
    { act: 'seren', do: 'startle', dir: 1 },
    { expr: 'seren', to: 'surprised' },
    { look: 'seren', at: 'right' },
    { show: 'kael', at: 0.69, look: 'left', expr: 'neutral', from: 0.08, dur: 0.7 },
    { cam: { zoom: 1.0, x: 0 }, dur: 1.4 },
    { say: 'kael', text: 'Harbor keeper? Tell me the ferry hasn\'t left.', act: 'lean', dir: -1, look: 'left', to: 'seren' },
    { say: 'seren', text: 'It leaves when the forty-second lamp is lit. So, no.', expr: 'pout', act: 'tilt', dir: -1, look: 'right' },
    { say: 'kael', text: 'Good. I\'ve carried this since the Eastern Reach. It\'s for you.', expr: 'happy', act: 'nod' },
    { act: 'kael', do: 'reset' },
    { narrate: 'The seal on the letter was a lantern pressed in blue wax. Her mother\'s mark.' },
    { cam: { zoom: 1.12, focus: 'seren' }, dur: 3.5, e: 'sine' },
    { say: 'seren', text: '...Where did you get this?', expr: 'surprised', act: 'reset', look: 'right' },
    { say: 'kael', text: 'A woman on the far side of the Reach. She said you\'d know the seal. She said you\'d be angry, too.', expr: 'sad', act: 'tilt', dir: -1 },
    { cam: { zoom: 1.0 }, dur: 2 },
    { choice: 'letter', prompt: 'The letter', options: [{ id: 'read', text: 'Open it now' }, { id: 'keep', text: 'Keep it for the crossing' }] },
    { branch: 'letter', cases: {
      read: [
        { say: 'seren', text: 'Then I\'d rather be angry with the facts.', expr: 'pout', act: 'nod' },
        { narrate: 'Six words, in a hand she hadn\'t seen in eight years. Keep the lamps lit. I\'m coming.' },
        { say: 'seren', text: 'She\'s coming home. On this ferry.', expr: 'shy', act: 'down', look: 'down' },
        { say: 'kael', text: 'Then let\'s give her something to find.', expr: 'happy', act: 'nod' },
      ],
      keep: [
        { say: 'seren', text: 'Not here. If it\'s bad news, I want the sky under me when I read it.', expr: 'sad', act: 'sigh', look: 'down' },
        { say: 'kael', text: 'Then I\'m coming too. Couriers see a letter all the way home.', expr: 'happy', act: 'nod', to: 'seren' },
        { say: 'seren', text: 'That\'s not a rule.', expr: 'pout', act: 'tilt', dir: -1, look: 'right' },
        { say: 'kael', text: 'It is now.', expr: 'happy', act: 'laugh' },
      ],
    } },
    { act: 'seren', do: 'reset' }, { act: 'kael', do: 'reset' },
    { expr: 'seren', to: 'neutral' }, { expr: 'kael', to: 'neutral' }, { look: 'seren', at: [0.5, -0.2] }, { look: 'kael', at: [-0.3, -0.25] },
    { night: 1, dur: 8 },
    { light: NIGHT.light, dur: 8 }, { grade: NIGHT.grade, dur: 8 }, { fx: { ...NIGHT.fx, lanterns: 0.5 }, dur: 8 },
    { cam: { zoom: 1.06, y: -0.6 }, dur: 8, e: 'sine' },
    { narrate: 'She lit the forty-second lamp, and the harbor went blue.' },
    { wait: 3.4 },
    { hide: 'seren', wait: 0 }, { hide: 'kael', wait: 0.3 },
    { bg: 'deck', variant: null, wind: 240, ...NIGHT, cam: { zoom: 1.0 }, fade: 2.2 },
    { show: 'seren', at: 0.36, look: [0.3, -0.35], expr: 'neutral', wait: 0.1 },
    { show: 'kael', at: 0.67, look: 'left', expr: 'neutral' },
    { narrate: 'Lanternfall. The harbor lets a light go with every last ferry, so the people on it can find their way back.' },
    { branch: 'letter', cases: {
      keep: [
        { narrate: 'Somewhere over the dark, she broke the seal.' },
        { cam: { zoom: 1.14, focus: 'seren' }, dur: 4, e: 'sine' },
        { say: 'seren', text: 'Keep the lamps lit. I\'m coming home.', expr: 'sad', look: 'down', act: 'down' },
        { say: 'seren', text: 'She\'s been on her way this whole time.', expr: 'shy', act: 'reset', look: 'right' },
      ],
      read: [
        { cam: { zoom: 1.14, focus: 'seren' }, dur: 4, e: 'sine' },
        { say: 'seren', text: 'I keep reading it like the words might change.', expr: 'shy', look: 'down', act: 'down' },
        { act: 'seren', do: 'reset' },
      ],
    } },
    { cam: { zoom: 1.0 }, dur: 2.4 },
    { say: 'kael', text: 'So who\'s keeping the pier lit while you\'re up here?', act: 'tilt', dir: -1, to: 'seren' },
    { say: 'seren', text: 'Everyone. Look.', expr: 'happy', look: [0.2, -0.9], act: 'up' },
    { cam: { zoom: 1.05, y: -1.2 }, dur: 6, e: 'sine' },
    { narrate: 'Below them the whole harbor was letting its lanterns go.' },
    { say: 'seren', text: 'She\'ll see it from a long way off.', expr: 'happy', act: 'nod', look: 'right' },
    { end: 'The End' },
  ],
};
