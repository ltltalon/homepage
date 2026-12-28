export default {
  say: ['画图纸，写代码', 'Draws plans, writes code'],
  a: [
    '清华大学本硕。做 AI 生成 3D 的产品研发，从生成、几何处理到网页里的交互，让一张图片变成能拿在手里的东西。',
    'Bachelor’s and now master’s at Tsinghua University. I build AI-to-3D products, from generation and geometry to the interface in the browser, so that a picture becomes something you can hold.',
  ],
  work: ['工作', 'Work'],
  edu: ['教育', 'Education'],
  prize: ['奖学金', 'Scholarships'],
  contact: ['联系', 'Contact'],
}

/** The big line again, for phones: a word to a line, and no comma, which would hang into the line below. In Chinese it takes two lines. */
export const SAY = [['画图纸，', 'Draws'], ['写代码', 'plans'], ['', 'writes'], ['', 'code']]

/** Work, education, scholarships: `when`, `what`, and `more` about it. Always [中文, English]. */
export const CV = {
  work: [
    {
      when: ['2026.06 – 至今', '2026.06 – present'],
      what: ['Meshy，3D 产品研发工程师（实习）', 'Meshy, 3D Product Engineer (internship)'],
      more: [
        '全栈，侧重图形前端：React Three Fiber、three.js、WebGL。从网页、后端到几何服务，把 AI 生成的模型做成能打印、能下单的产品。',
        'Full-stack with a focus on graphics front-end: React Three Fiber, three.js, WebGL. From web app and backend to geometry services, turning AI-generated models into products people can print and order.',
      ],
    },
  ],
  edu: [
    {
      when: ['2026.09 – 至今', '2026.09 – present'],
      what: ['清华大学建筑学院，硕士', 'Master’s, School of Architecture, Tsinghua University'],
      more: [
        '导师<a>张烨</a>。研究城市空间形态与可持续城市设计，重点是人工智能和人因工程在城市更新中的应用。',
        'Supervised by <a>Zhang Ye</a>. Urban form and sustainable urban design, with a focus on AI and human factors in urban renewal.',
      ],
      href: 'https://www.arch.tsinghua.edu.cn/info/rw_jzx/2533',
    },
    {
      when: ['2022.09 – 2026.07', '2022.09 – 2026.07'],
      what: ['清华大学建筑学，本科', 'Bachelor of Architecture, Tsinghua University'],
      more: ['GPA 3.81/4.00，前 20%', 'GPA 3.81/4.00, top 20%'],
    },
    { when: ['2023.09 – 2026.07', '2023.09 – 2026.07'], what: ['清华大学经济与金融，辅修', 'Minor in economics and finance, Tsinghua University'] },
  ],
  prize: [
    { when: ['2025', '2025'], what: ['学业优秀奖学金，体育优秀奖学金', 'Scholarships for academic and for athletic excellence'] },
    { when: ['2024', '2024'], what: ['学业优秀奖学金，体育优秀奖学金', 'Scholarships for academic and for athletic excellence'] },
  ],
}
