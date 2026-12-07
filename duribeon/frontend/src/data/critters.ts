// 동네 생물 친구 8종(3D 피규어): 퀘스트를 깨면 만난다. 뽑기·유료 아이템은 없다. 그림은 프로토타입과 같은 것.
export type CritterId = 'sparrow' | 'cat' | 'ladybug' | 'snail' | 'bee' | 'worm' | 'dandelion' | 'ginkgo';
export type CritterKind = 'animal' | 'small' | 'plant';
export const KIND_LABEL: Record<CritterKind, string> = { animal: '동물', small: '작은 생물', plant: '식물' };

export const CRITTERS: { id: CritterId; name: string; kind: CritterKind; desc: string; img: number }[] = [
  { id: 'sparrow', name: '참새', kind: 'animal', desc: '전깃줄에 앉아 동네 소식을 전해 줘요', img: require('../../assets/critters/sparrow.png') },
  { id: 'cat', name: '길고양이', kind: 'animal', desc: '처음 가는 골목에서 길을 안내해 줘요', img: require('../../assets/critters/cat.png') },
  { id: 'ladybug', name: '무당벌레', kind: 'small', desc: '진딧물을 먹어서 화단 식물을 지켜 줘요', img: require('../../assets/critters/ladybug.png') },
  { id: 'snail', name: '달팽이', kind: 'small', desc: '천천히, 같은 자리를 다시 찾아와요', img: require('../../assets/critters/snail.png') },
  { id: 'bee', name: '꿀벌', kind: 'small', desc: '동네 곳곳의 꽃에 들러 보는 호기심쟁이', img: require('../../assets/critters/bee.png') },
  { id: 'worm', name: '지렁이', kind: 'small', desc: '비 온 다음 날 흙을 숨 쉬게 해요', img: require('../../assets/critters/worm.png') },
  { id: 'dandelion', name: '민들레', kind: 'plant', desc: '봄이면 홀씨를 날려 동네를 넓혀요', img: require('../../assets/critters/dandelion.png') },
  { id: 'ginkgo', name: '은행잎', kind: 'plant', desc: '가을 길을 노랗게 물들여요', img: require('../../assets/critters/ginkgo.png') },
];
export const critterById = (id: string) => CRITTERS.find((c) => c.id === id)!;

/** 받침이 있으면 '이', 없으면 '가' */
export const josa = (w: string) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '이' : '가');
