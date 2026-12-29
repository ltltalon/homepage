export default {
  say: ['做设计，写代码', 'Designs things, writes code'],
  a: [
    '清华本硕。关注 3D 生成、图形学和最前沿的 AI 技术。爱好设计和 3D 打印，喜欢动手把天马行空的想法落地。想聊聊，或者有想一起做的东西，写信给我。',
    'Bachelor’s and now master’s at Tsinghua. I keep a close eye on 3D generation, computer graphics and the newest AI. I love design, 3D printing, and turning wild ideas into real things. Want to talk, or make something together? Write to me.',
  ],
  work: ['经历', 'Experience'],
  edu: ['教育', 'Education'],
  prize: ['奖学金', 'Scholarships'],
  contact: ['联系', 'Contact'],
}

/** The big line again, for phones: a word to a line, and no comma, which would hang into the line below. In Chinese it takes two lines. */
export const SAY = [['做设计，', 'Designs'], ['写代码', 'things'], ['', 'writes'], ['', 'code']]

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
      what: ['清华大学建筑学院，硕士在读', 'Master’s student, School of Architecture, Tsinghua University'],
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
