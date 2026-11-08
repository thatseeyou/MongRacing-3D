import type { CharacterId } from '@mong-racing/shared';

type Costume = {
  name: string; gender: '남성' | '여성'; dress: string;
  top: string; hem: string; sash: string;
  cut: 'coat' | 'skirt' | 'tunic'; hair: 'gat' | 'plume' | 'band' | 'cap' | 'knot' | 'pin' | 'braid' | 'ribbon' | 'crown' | 'twins';
};

export const characters = {
  seonbi: { name: '서윤', gender: '남성', dress: '갓과 도포', top: '#8ebbbe', hem: '#d5e7dd', sash: '#364765', cut: 'coat', hair: 'gat' },
  mugwan: { name: '태건', gender: '남성', dress: '전립과 철릭', top: '#264365', hem: '#37608a', sash: '#bc493b', cut: 'coat', hair: 'plume' },
  hwarang: { name: '유신', gender: '남성', dress: '화랑 무복', top: '#eee0b6', hem: '#5f4d86', sash: '#b14943', cut: 'tunic', hair: 'band' },
  shusheng: { name: '문청', gender: '남성', dress: '유건과 장포', top: '#9db8d7', hem: '#5c77a0', sash: '#313b57', cut: 'coat', hair: 'cap' },
  wuxia: { name: '장운', gender: '남성', dress: '협객 무복', top: '#395a4f', hem: '#253e40', sash: '#c1965d', cut: 'tunic', hair: 'knot' },
  agassi: { name: '보연', gender: '여성', dress: '꽃분홍 치마저고리', top: '#f8e7c4', hem: '#cf5278', sash: '#702e51', cut: 'skirt', hair: 'ribbon' },
  gungnyeo: { name: '소담', gender: '여성', dress: '궁중 당의', top: '#508a73', hem: '#a83f50', sash: '#edbf68', cut: 'skirt', hair: 'pin' },
  yeonhwa: { name: '연화', gender: '여성', dress: '남빛 쾌자', top: '#365b91', hem: '#f0cca2', sash: '#bd4741', cut: 'coat', hair: 'braid' },
  guifei: { name: '월영', gender: '여성', dress: '당풍 유군', top: '#e6a180', hem: '#ad5756', sash: '#f4d67f', cut: 'skirt', hair: 'crown' },
  xiake: { name: '청란', gender: '여성', dress: '옥빛 협객복', top: '#65bfb1', hem: '#315e68', sash: '#dfaa73', cut: 'tunic', hair: 'twins' },
} satisfies Record<CharacterId, Costume>;
