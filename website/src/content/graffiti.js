export default {
  name: ['Mesh Graffiti', 'Mesh Graffiti'],
  lead: ['挑一张贴纸，<br>贴到箱子上。', 'Pick a sticker,<br>put it on the suitcase.'],
  a: [
    '我自己设计、自己写的小工具，专门往 3D 模型上贴贴纸。这里不少贴纸，原本是我做设计时的图解。',
    'A small tool I designed and wrote for putting stickers on 3D models. Many of these began as diagrams for my design projects.',
  ],
  demo: ['打开 Demo', 'Open the demo'],
  undo: ['撤销', 'Undo'],
  // how a sticker gets round an edge: about the suitcase on this page, not about the demo
  fold: {
    name: ['贴纸怎么转弯', 'How a sticker turns an edge'],
    lead: ['上面那只箱子，<br>就是照这张展开图算的。', 'The suitcase above<br>is worked out on this sheet.'],
    a: ['把半个箱壳摊平，像纸模型的展开图。贴纸先按原大小放上去。', 'Half of the shell, laid flat like the net of a paper model. The stickers go on in their true size.'],
    b: ['再一起折回去。圆边只朝一个方向弯，长度不变，所以贴纸绕过去不断，也不皱。', 'Then everything is folded back together. A rounded edge bends one way only and keeps its length, so a sticker turns it without a cut or a crease.'],
    c: ['角上要同时朝两个方向弯，摊不平。那里包了金属，贴纸碰到就会滑开。', 'A corner bends two ways and cannot be laid flat. It wears a metal guard, and stickers slide off it.'],
  },
  // the rest of this block is only read out, by screen readers
  sheet: ['贴纸', 'Stickers'],
  knob: ['旋转和缩放', 'Turn and scale'],
  stickers: {
    talon: ['TALON 字样', 'The word TALON'],
    tree: ['大树', 'Tree'],
    skyline: ['群山，立面', 'The Mountains, elevation'],
    loop: ['四惠的跑道', 'The track at Sihui'],
    note: ['中点见，便条', 'Meet Me in the Middle, note'],
    scale: ['比例 1:100', 'Scale 1:100'],
    sketch: ['草图', 'Sketch'],
    water: ['在水中', 'In Water'],
    axon: ['美术学院，轴测图', 'Academy of Arts & Design, axonometric'],
    plan: ['平面图', 'Floor plan'],
    pit: ['裂缝', 'Crack'],
    site: ['基地', 'Site'],
  },
  tech: {
    mine: ['个人项目，从设计到代码都是我一个人做的。', 'A personal project. I designed it and wrote all of it.'],
    stack: [
      [['界面', 'Interface'], 'TypeScript, React, Vite'],
      [['三维', '3D'], 'React Three Fiber, drei, three.js'],
      [['文件', 'Files'], 'GLB, glTF, OBJ, STL'],
    ],
    map: {
      parts: [
        { id: 'picture', at: [0, 1], name: ['一张图', 'A picture'] },
        { id: 'ray', at: [1, 1], name: ['拾取', 'Picking'], tech: 'three.js', does: ['指针打到模型上，拿到位置和法线。', 'A ray from the pointer finds the spot and the direction the surface faces.'] },
        { id: 'sticker', at: [2, 1], name: ['贴纸网格', 'Sticker mesh'], tech: 'three.js', does: ['贴着表面长出一块网格。', 'Grows a piece of mesh along the surface.'] },
        { id: 'export', at: [3, 1], name: ['GLB', 'GLB'] },
      ],
      flows: [['picture', 'ray'], ['ray', 'sticker'], ['sticker', 'export']],
    },
    fixes: [
      {
        at: 'sticker',
        was: ['画进贴图最直接，但要靠模型自带的 UV，接缝处会断开。', 'Painting into the texture is the obvious way, but it depends on the model’s UVs and breaks at the seams.'],
        did: ['改成沿表面生成贴纸网格，不需要 UV。', 'Stickers became their own mesh along the surface, which needs no UVs.'],
        now: ['导入任何模型都能贴。', 'It works on any model you bring.'],
      },
      {
        at: 'export',
        was: ['导出以后，贴纸和模型表面抢同一个深度，一闪一闪。', 'After export, stickers and surface fought over the same depth and flickered.'],
        did: ['每个顶点沿法线抬起一点点。', 'Every vertex is lifted slightly along its normal.'],
        now: ['在 Blender 里打开也是干净的。', 'It stays clean when opened in Blender.'],
      },
    ],
  },
}
