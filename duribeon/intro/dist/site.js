const scenes = [
  { name: '지도 탐색', title: '지도에서 장소 탐색', flow: 'start', id: 'map-explore', alt: '지도에서 안산문화예술의전당 핀을 눌러 2004년부터 2026년까지 남은 기억을 여는 영상', note: '지도의 핀을 누르면 그 자리에 쌓인 기억 수와 해마다 남은 사진을 바로 볼 수 있어요.', showMapCredit: true },
  { name: '장소 검색', title: '장소 검색', flow: 'start', id: 'place-search', alt: '‘호수’를 검색해 추천 장소와 나만의 장소, 추억을 찾고 지도로 이동하는 영상', note: '‘호수’처럼 한 단어로 찾으면 추천 장소·나만의 장소·추억이 함께 나오고, 고른 곳으로 지도가 이동해요.', showMapCredit: true },
  { name: '바로 찍어 기록', title: '바로 찍어 기록', flow: 'record', id: 'quick-record', alt: '고잔역에서 사진을 찍고 한 줄을 골라 저장하자 같은 자리의 이웃 기억이 함께 보이는 영상', note: '찍으면 지금 있는 장소가 자동으로 붙어요. 한 줄을 남기고 저장하면, 같은 자리에 먼저 남은 이웃의 기억도 함께 보여요.' },
  { name: '나만의 장소', title: '나만의 장소 만들고 추억 남기기', flow: 'record', id: 'my-place-create', alt: '지도에 핀을 꽂아 솔밭 앞 우리 벤치를 만들고 첫 추억을 저장하는 영상', note: '지도에 없는 벤치도 핀을 꽂아 이름·태그·공개 범위를 정하면 나만의 장소가 돼요. 그 자리에 첫 추억을 남겨요.', showMapCredit: true },
  { name: '장소 상세', title: '나만의 장소 상세', flow: 'place', id: 'my-place-detail', alt: '솔밭 앞 우리 벤치의 정보와 그때와 지금 사진 비교, 이 장소의 기억을 보는 영상', note: '‘그때와 지금’ 사진을 밀어 같은 자리의 변화를 비교하고, 이 장소에 쌓인 기억을 차례로 읽어요.' },
  { name: '우리 지도', title: '커뮤니티 · 우리 지도 · 좋아요 · 댓글', flow: 'record', id: 'community', alt: '초대 코드가 가려진 친구방 지도 예시 화면', note: '친구방에서 함께 걸은 발자취를 공유해요. 이 시연 화면에서는 방 초대 코드를 가렸어요.', showMapCredit: true },
  { name: '타임라인 지도', title: '타임라인 · 지도와 함께', flow: 'collection', id: 'timeline-map', alt: '1994년부터 2026년까지 연도를 넘기며 지도 위 발자취와 그해의 사진을 함께 보는 영상', note: '연도를 넘기면 지도 위 발자취가 그해의 장소로 이어지고, 아래에서 그날의 사진과 한 줄을 읽어요.', showMapCredit: true },
  { name: '추억 캐러셀', title: '타임라인 · 감성 캐러셀', flow: 'collection', id: 'timeline-carousel', alt: '1994년부터 지금까지 동네에서 남긴 사진을 연도별 카드로 넘겨 보는 영상', note: '1994년부터 지금까지 한 동네에서 남긴 장면을 연도별로 넘겨 보고, 마지막엔 사진들이 한 장의 앨범으로 모여요.' },
  { name: 'AI 리포트', title: 'AI 추억 리포트', flow: 'collection', id: 'ai-report', alt: '두리가 32년의 기록을 정리한 동네 추억 리포트를 넘겨 보는 영상', note: '두리가 쌓인 기록을 읽고 동네 리포트를 정리해요. 발자취 지도, 시기별 한 줄, 장면이 많은 자리를 한눈에 봐요.', showMapCredit: true },
  { name: 'AI 장소 추천', title: 'AI 취향 분석 · 장소 추천', flow: 'collection', id: 'ai-recommend', alt: '내 기록에서 취향 키워드를 뽑고 비슷한 다음 장소를 추천받는 영상', note: '내가 남긴 기록에서 장소 취향을 읽고, 비슷한 분위기의 다음 장소를 추천해 산책 코스로 이어줘요.' },
  { name: '도감 · 퀘스트', title: '도감 · 퀘스트 보상', flow: 'collection', id: 'dex-quest', alt: '내가 모은 동네 도감에서 퀘스트를 마치고 동네 친구 무당벌레를 얻는 영상', note: '모은 장소가 도감에 카드로 쌓여요. 동네 퀘스트를 마치면 새 동네 친구와 발걸음 보상을 받아요.' },
].map((scene) => ({ ...scene, src: `assets/videos/${scene.id}.mp4`, poster: `assets/videos/${scene.id}.webp` }));
const choices = document.getElementById('choices');
const sceneSelect = document.getElementById('scene-select');
const previousScene = document.getElementById('scene-prev');
const nextScene = document.getElementById('scene-next');
const screen = document.getElementById('screen');
const viewer = document.getElementById('viewer');
const fullScreen = document.getElementById('full-screen');
const flowLinks = [];
let selected = 0;
const playToggle = document.getElementById('play-toggle');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let playing = !reduceMotion;
let visible = false;
function playScreen() {
  if (!playing || !visible) return;
  screen.play().catch(() => {});
}
function setPlaying(next) {
  playing = next;
  playToggle.setAttribute('aria-pressed', String(!playing));
  playToggle.querySelector('span').textContent = playing ? '일시정지' : '재생';
  playToggle.querySelector('path').setAttribute('d', playing ? 'M9 6v12m6-12v12' : 'M8 5.5v13l10.5-6.5Z');
  if (playing) playScreen(); else screen.pause();
}
playToggle.addEventListener('click', () => setPlaying(!playing));
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (visible) playScreen(); else screen.pause();
}, { threshold: 0.25 }).observe(screen);
function choose(index) {
  selected = index;
  const scene = scenes[index];
  sceneSelect.value = String(index);
  previousScene.disabled = index === 0;
  nextScene.disabled = index === scenes.length - 1;
  screen.poster = scene.poster;
  screen.src = scene.src;
  screen.setAttribute('aria-label', scene.alt);
  if (playing) playScreen();
  document.getElementById('screen-caption-title').textContent = scene.title;
  document.getElementById('screen-note').textContent = scene.note;
  document.getElementById('map-credit').hidden = !scene.showMapCredit;
  Array.from(choices.children).forEach((button, i) => {
    button.setAttribute('aria-pressed', String(index === i));
    flowLinks[i].setAttribute('aria-current', String(index === i));
  });
}
scenes.forEach((scene, index) => {
  sceneSelect.add(new Option(`${index + 1} / ${scenes.length} · ${scene.name}`, String(index)));
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'choice';
  button.setAttribute('aria-controls', 'screen-preview');
  const thumb = document.createElement('img');
  thumb.src = scene.poster;
  thumb.loading = 'lazy';
  thumb.alt = '';
  const title = document.createElement('strong');
  title.textContent = scene.name;
  button.append(thumb, title);
  button.addEventListener('click', () => choose(index));
  choices.append(button);

  const link = document.createElement('a');
  link.href = '#screen-preview';
  link.textContent = scene.name;
  link.addEventListener('click', () => choose(index));
  document.getElementById('flow-' + scene.flow).append(link);
  flowLinks.push(link);
});
sceneSelect.addEventListener('change', () => choose(Number(sceneSelect.value)));
previousScene.addEventListener('click', () => choose(selected - 1));
nextScene.addEventListener('click', () => choose(selected + 1));
setPlaying(playing);
choose(0);
document.getElementById('zoom').addEventListener('click', () => {
  screen.pause();
  fullScreen.poster = scenes[selected].poster;
  fullScreen.src = scenes[selected].src;
  fullScreen.setAttribute('aria-label', scenes[selected].alt);
  document.getElementById('viewer-title').textContent = scenes[selected].title;
  viewer.showModal();
  if (!reduceMotion) fullScreen.play().catch(() => {});
});
document.getElementById('close').addEventListener('click', () => viewer.close());
viewer.addEventListener('close', () => { fullScreen.pause(); playScreen(); });
viewer.addEventListener('click', (event) => {
  if (event.target !== viewer) return;
  const box = viewer.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) viewer.close();
});
