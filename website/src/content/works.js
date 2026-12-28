// The seven architecture projects, in the order Talon chose. The delivery robot sandbox comes before them, as number 0.
// `c` / `i`: background and ink, taken from the drawings.
// `draw`: the drawing on the sheet. `bleed`: it fills its board, `stand`: on phones it stands on the lower edge, clear of the menu.
// `slit`: the part of `view` that shows between the two words of the title, in the index in a low window.
// `rows`: the detail page, row by row; each picture is 'file:columns[:start]' on a 12-column grid.

export const WORKS = [
  {
    id: 'sihui-tracks', nav: 'dark light', dir: 'sihui', title: 'SIHUI TRACKS', lines: ['SIHUI TRACKS'],
    c: '#e99cab', i: '#160a0d', draw: 'symbol', fill: '50% 45%', view: 'aerial', focus: '50% 45%', slit: '50% 34%',
    type: ['城市更新', 'Urban renewal'], term: ['2025 春', 'Spring 2025'], teacher: ['单军', 'Shan Jun'], partner: ['施艺融', 'Shi Yirong'], show: '2025',
    text: [
      '路，是城市的血脉，串联起生活的轨迹与情感的纽带。在北京四惠站改造设计中，我们以“路”为核心理念，构建层次丰富、功能复合的立体路径网络，重塑这片交通枢纽的活力。',
      'Roads are a city’s bloodstream. They string together the paths of daily life and the ties between people. For the redesign of Sihui station in Beijing we took the road as the starting point and built a layered network of routes to bring the interchange back to life.',
    ],
    rows: [['roof:12'], ['before-after:5', 'plan3:6:7'], ['rails:6', 'inside:6'], ['city:12'], ['train:7', 'market:5'], ['plan1:8:3']],
    cap: {
      roof: ['下沉庭院边的跑道', 'The track beside a sunken court'], 'before-after': ['改造前后', 'Before and after'], plan3: ['三层平面图', 'Level 3 plan'],
      rails: ['轨道上方', 'Above the rails'], inside: ['跑道穿过大厅', 'The track runs through the hall'], city: ['基地', 'Site'],
      train: ['从车窗看出去', 'From the train window'], market: ['站里的街', 'A street inside the station'], plan1: ['首层平面图，局部', 'Ground floor plan, detail'],
    },
  },
  {
    id: 'meet-me-in-the-middle', nav: 'dark dark', dir: 'middle', title: 'MEET ME IN THE MIDDLE', lines: ['MEET ME IN', 'THE MIDDLE'],
    c: '#f5b81c', i: '#120806', draw: 'note', photo: true, fill: '50% 50%', view: 'aerial', focus: '50% 50%',
    type: ['城市设计', 'Urban design'], term: ['2025 秋', 'Autumn 2025'], teacher: ['陈瑾羲', 'Chen Jinxi'], partner: ['朱旭', 'Zhu Xu'],
    text: [
      '接近中点。清华新东门到五道口一带的片区城市设计。<br>“You bring lunch, I’ll bring drinks, don’t be late.”',
      'Urban design for the area between Tsinghua’s new east gate and Wudaokou.<br>“You bring lunch, I’ll bring drinks, don’t be late.”',
    ],
    rows: [['north:12'], ['plan:5', 'layers:4:8'], ['n1:4', 's1:4', 's3:4'], ['leisure:4:2', 'training:4:8'], ['south:12'], ['moves:12'], ['matrix:7:3']],
    cap: {
      north: ['北侧文化艺术中心', 'North: culture and arts centre'], plan: ['总平面图，局部', 'Site plan, detail'], layers: ['分层轴测', 'Layers'],
      n1: ['北侧，沿街', 'North, from the street'], s1: ['南侧，入口', 'South, entrance'], s3: ['南侧，骑行道', 'South, cycle track'],
      leisure: ['休闲散步路线', 'Walking routes'], training: ['骑行和跑步路线', 'Cycling and running routes'], south: ['南侧社区活动中心', 'South: community centre'],
      moves: ['北侧地块推演', 'How the north site took shape'], matrix: ['问题、策略、形式', 'Problem, approach, form'],
    },
  },
  {
    id: 'crack-trees-and-komorebi', nav: 'light dark', dir: 'crack', title: 'CRACK, TREES AND KOMOREBI', lines: ['CRACK, TREES', 'AND KOMOREBI'],
    c: '#8f4a34', i: '#fff3e4', draw: 'symbol', bleed: true, stand: true, fill: '50% 88%', view: 'steps', focus: '50% 70%',
    type: ['博物馆', 'Museum'], term: ['2024 秋', 'Autumn 2024'], teacher: ['王路', 'Wang Lu'],
    text: ['在此地，橡树一样生长。', 'Here, growing as oaks do.'],
    rows: [['park:12'], ['perspective:12'], ['plan1:6', 'plan2:6'], ['room:12'], ['plan3:5', 'site:6:7'], ['dark:12'], ['sections:8:3']],
    cap: {
      park: ['从树林里看入口', 'The entrance, from the trees'], perspective: ['剖透视', 'Sectional perspective'], plan1: ['负一层平面图', 'Level −1 plan'], plan2: ['负二层平面图', 'Level −2 plan'],
      room: ['展厅', 'Gallery'], plan3: ['负三层平面图', 'Level −3 plan'], site: ['总平面图', 'Site plan'], dark: ['天窗下的展厅', 'Gallery under the skylight'], sections: ['剖面图', 'Sections'],
    },
  },
  {
    id: 'in-water', nav: 'light dark', dir: 'water', title: 'IN WATER', lines: ['IN WATER'],
    c: '#231f20', i: '#f1f1ef', draw: 'symbol', invert: true, fill: '50% 82%', view: 'front', focus: '62% 60%', slit: '50% 64%',
    type: ['城市综合体', 'Mixed-use complex'], term: ['2024 秋', 'Autumn 2024'], teacher: ['宋晔皓', 'Song Yehao'], show: '2025',
    text: [
      '基地在海南澄迈市郊，东侧是科技园区，包含大型健身中心、展览馆和购物中心。海南高温、潮湿、日照强，方案以遮阳和通风为主要手段，减少全年的空调使用时间。<br>通过海浪形的屋顶，透过遮阳顶后的阳光漫射到氤氲的空气中，嗅着带着咸味的微风，听到广场水池的流动，人们走向海洋，在水中。',
      'The site is on the edge of Chengmai, Hainan, beside a technology park, with a large fitness centre, an exhibition hall and a shopping centre. Hainan is hot, humid and very sunny, so shade and ventilation do most of the work and cut the months of air conditioning.<br>Under a roof shaped like waves, sunlight filters through the shades into hazy air. With salt on the breeze and water moving in the square, people walk toward the sea, in water.',
    ],
    rows: [['atrium:5', 'plan1:6:7'], ['section:12'], ['gate:5:2', 'hall:5:7'], ['plan2:6', 'elevation:6']],
    cap: {
      atrium: ['中庭', 'Atrium'], plan1: ['首层平面图', 'Ground floor plan'], section: ['1-1 剖面图', 'Section 1-1'], gate: ['入口', 'Entrance'],
      hall: ['展厅', 'Exhibition hall'], plan2: ['二层平面图', 'Second floor plan'], elevation: ['东立面图', 'East elevation'],
    },
  },
  {
    id: 'academy-of-arts-and-design', nav: 'dark dark', dir: 'academy', title: 'ACADEMY OF ARTS & DESIGN', lines: ['ACADEMY OF', 'ARTS & DESIGN'],
    c: '#b9b8a1', i: '#14140f', draw: 'axon', blend: true, fill: '50% 60%', view: 'both', focus: '30% 60%',
    type: ['系馆', 'Faculty building'], term: ['2024 春', 'Spring 2024'], teacher: ['邹欢', 'Zou Huan'], partner: ['王泽圳', 'Wang Zezhen'], show: '2024',
    text: ['用现代化语言探讨清华大学东区轴线和校园环境营造的可能性。', 'A modern take on the axis of Tsinghua’s east campus, and what the grounds around it could become.'],
    rows: [['both:12'], ['hall:7', 'water:5'], ['moves:12'], ['corridor:7:6'], ['aerial:12']],
    cap: {
      both: ['左边是美术系馆，右边是王泽圳设计的建筑系馆', 'Left: the arts academy. Right: the architecture school, by Wang Zezhen'], hall: ['雕塑厅和坡道', 'Sculpture hall and ramps'],
      water: ['水边', 'By the water'], moves: ['体量推演', 'Massing, step by step'], corridor: ['走廊', 'Gallery corridor'], aerial: ['庭院', 'Courtyard'],
    },
  },
  {
    id: 'the-mountains', nav: 'light dark', dir: 'mountains', title: 'THE MOUNTAINS', lines: ['THE MOUNTAINS'],
    c: '#3b5634', i: '#ffffff', draw: 'symbol', fill: '50% 47%', view: 'street', focus: '50% 40%', slit: '50% 36%',
    type: ['住宅', 'Housing'], term: ['2025 秋', 'Autumn 2025'], teacher: ['秦岭', 'Qin Ling'],
    text: [
      '“世界上最多元的城市之一，建筑却最单调，那会很奇怪。”<br>Bjarke Ingels，BIG 创始人',
      '“It would be strange if one of the most diverse cities in the world had the most homogenous architecture.”<br>Bjarke Ingels, founder of BIG',
    ],
    rows: [['court:12'], ['site:5', 'ground:4:9'], ['steps:12'], ['corner:5', 'typical:6:7'], ['elevation:12']],
    cap: {
      court: ['内院', 'Courtyard'], site: ['总平面图', 'Site plan'], ground: ['首层平面图', 'Ground floor plan'],
      steps: ['体量推演', 'Massing, step by step'], corner: ['街角', 'Street corner'], typical: ['标准层平面图，低区和高区', 'Typical floors, low and high'],
      elevation: ['西立面图', 'West elevation'],
    },
  },
  {
    id: 'courtyard-community-center', nav: 'light light', dir: 'courtyard', title: '“COURTYARD” COMMUNITY CENTER', lines: ['“COURTYARD”', 'COMMUNITY CENTER'],
    c: '#3e5f9a', i: '#ffffff', draw: 'site', blend: true, bleed: true, fill: '50% 66%', view: 'yard', focus: '62% 60%',
    type: ['社区中心', 'Community centre'], term: ['2023 秋', 'Autumn 2023'], teacher: ['张利', 'Zhang Li'],
    text: ['敬老餐厅、亲子活动空间、社区教室和多功能厅，围着院子布置。', 'A canteen for older residents, a family room, classrooms and a hall, arranged around courtyards.'],
    rows: [['street:12'], ['plan1:7', 'entrance:5'], ['canteen:6', 'family:6'], ['elevation:12'], ['bar:5', 'plan2:7']],
    cap: {
      street: ['沿街', 'From the street'], plan1: ['首层平面图', 'Ground floor plan'], entrance: ['入口', 'Entrance'], canteen: ['敬老餐厅', 'Canteen'],
      family: ['亲子活动空间', 'Family room'], elevation: ['北立面图', 'North elevation'], bar: ['院子一角', 'A corner of the yard'], plan2: ['二层平面图', 'Second floor plan'],
    },
  },
]

const NAMES = { 'THE MOUNTAINS': 'The Mountains', 'MEET ME IN THE MIDDLE': 'Meet Me in the Middle', 'SIHUI TRACKS': 'Sihui Tracks', 'IN WATER': 'In Water', 'CRACK, TREES AND KOMOREBI': 'Crack, Trees and Komorebi', 'ACADEMY OF ARTS & DESIGN': 'Academy of Arts & Design', '“COURTYARD” COMMUNITY CENTER': '“Courtyard” Community Center' }
export const nameOf = w => NAMES[w.title]

export const EXHIBITION = y => `https://exhibition.arch.tsinghua.edu.cn/${y}/`
