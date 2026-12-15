// The order here is the order on the shelf. Each entry gets one vote in a roll.
// Add a game with a unique id, its own cover image, and a supported invite format.
(function () {
  'use strict';
  const library = [
    {
      id:'ninja', slug:'ninja', image:'ninja.webp', style:'ninja', color:'#153639',
      title:['忍者之夜','Night of the Ninja'], type:['身份推理','Deduction'],
      hook:['天亮之前，你能认出自己的同伴吗？','Can you spot your allies before dawn?'],
      players:[2,4,5,6,7,8,9,10,11], languages:['zh','en'], invite:'alpha6',
    },
    {
      id:'incan', slug:'incan-gold', image:'incan.webp', style:'incan', color:'#65371b',
      title:['印加宝藏','Incan Gold'], type:['探险寻宝','Push your luck'],
      hook:['带着宝石撤退，还是再翻一张牌？','Leave with your gems or risk one more card?'],
      players:[3,4,5,6,7,8], languages:['zh','en'], invite:'digits4',
    },
    {
      id:'tide', slug:'tide-room', image:'tide.webp', style:'tide', color:'#173c51',
      title:['怒海求生','Lifeboat'], type:['谈判博弈','Negotiation'],
      hook:['一条救生艇，你最想让谁活着靠岸？','One lifeboat. Who do you want to see reach the shore?'],
      players:[4,5,6,7,8], languages:['zh','en'], invite:'hash8',
    },
    {
      id:'rummy', slug:'rummy', image:'rummy.svg', style:'rummy', color:'#0d493b',
      title:['以色列麻将','Tile Rummy'], type:['数字拼组','Tile placement'],
      hook:['拆开桌上的牌，拼出最后一步。','Rearrange the table to play your very last tile.'],
      players:[2,3,4,5,6], languages:['zh','en'], invite:'digits6',
    },
    {
      id:'wonders', slug:'wonders', image:'wonders.webp', style:'wonders', color:'#492d22',
      title:['七大奇迹','Seven Wonders'], type:['文明建设','Civilization'],
      hook:['只能留一张，哪张牌绝不能传给邻国？','Keep one card. Which one can’t you let a neighbor have?'],
      players:[3,4,5,6,7], languages:['zh','en'], invite:'alpha6',
    },
    {
      id:'splendor', slug:'splendor', image:'splendor.webp', style:'splendor', color:'#101e44',
      title:['璀璨宝石','Splendor'], type:['资源经营','Engine building'],
      hook:['再拿三颗宝石，还是抢先预订那张牌？','Take three gems or reserve that card before someone else does?'],
      players:[2,3,4], languages:['zh','en'], invite:'alpha6',
    }
  ];
  const formats = {
    digits4:{length:4, numeric:true, pattern:/^[0-9]{4}$/},
    digits6:{length:6, numeric:true, pattern:/^[0-9]{6}$/},
    alpha6:{length:6, pattern:/^[A-HJ-NP-Z2-9]{6}$/},
    hash8:{length:8, pattern:/^[A-HJ-NP-Z2-9]{8}$/, hash:true}
  };
  function link(game, code, lang) {
    const target = new URL('/'+game.slug+'/', 'https://cogniflux.me');
    if (code !== undefined) {
      const normalized=code.trim().toUpperCase();
      const format=formats[game.invite];
      if(!format.pattern.test(normalized)) return null;
      if (format.hash) target.hash=normalized;
      else target.searchParams.set('room',normalized);
    }
    if (game.languages.includes(lang)) target.searchParams.set('lang',lang);
    return target.href;
  }
  function matches(game, people, genre) {
    return (!people || game.players.includes(people)) && (!genre || genre===game.type[1]);
  }
  function range(seats) {
    const groups=[];
    for(const seat of seats) {
      const prev=groups[groups.length-1];
      if(prev && prev[1]+1===seat) prev[1]=seat;
      else groups.push([seat,seat]);
    }
    return groups.map(([a,b]) => a===b ? String(a) : a+'–'+b).join(' / ');
  }
  function draw(options, rand=Math.random) {
    if (!options.length) return null;
    const index=Math.floor(rand()*options.length);
    return {game:options[index], face:options.length===6?index+1:1+Math.floor(rand()*6)};
  }
  const data={library,formats,link,matches,range,draw};
  if (typeof window==='undefined') module.exports=data;
  else window.clubCatalog=data;
})();
