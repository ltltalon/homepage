export default {
  name: ['宠物钥匙扣', 'Pet keychain'],
  lead: ['一张宠物照片，<br>变成挂在包上的皮质钥匙扣。', 'One photo of your pet<br>becomes a leather keychain.'],
  a: [
    '预览和成品用的是同一份几何。屏幕上晃的这只，就是做出来的那只。',
    'The preview and the product use the same geometry. The one swinging on screen is the one that gets made.',
  ],
  b: ['四种皮色，内里和缝线各配一套。', 'Four leathers, each with its own lining and thread.'],
  shop: ['在 Pockella 购买', 'Buy on Pockella'],
  tech: {
    mine: [
      '从上传照片到下单的整条路：网页编辑器、后端、商店，还有把照片变成浮雕的几何。',
      'The whole path from a photo to an order: the web editor, the backend, the shop, and the geometry that turns a photo into a relief.',
    ],
    stack: [
      [['网页', 'Web app'], 'TypeScript, React, Next.js, React Three Fiber, three.js'],
      [['后端', 'Backend'], 'Go, PostgreSQL, Redis, S3'],
      [['几何核心', 'Geometry core'], 'C++, WebAssembly'],
      [['商店', 'Shop'], 'Next.js, React Three Fiber, Drizzle, Shopify'],
    ],
    map: {
      parts: [
        { id: 'photo', at: [0, 1], name: ['宠物照片', 'Pet photo'] },
        { id: 'web', at: [1, 0], name: ['网页编辑器', 'Web editor'], tech: 'TypeScript', does: ['抠图、摆位置、换皮色，三维预览。', 'Cut out, place, change the leather, preview in 3D.'] },
        { id: 'shop', at: [1, 2], name: ['商店', 'Shop'], tech: 'Next.js, Shopify', does: ['在商店里直接做一个，直接下单。', 'Make one in the shop and order it there.'] },
        { id: 'api', at: [2, 1], name: ['后端', 'Backend'], tech: 'Go', does: ['给网页和商店提供同一个接口。', 'One API for both the web app and the shop.'] },
        { id: 'core', at: [3, 1], name: ['几何核心', 'Geometry core'], tech: 'C++', does: ['把照片的深度变成皮面上的浮雕。', 'Turns the depth of a photo into a relief on leather.'] },
        { id: 'order', at: [4, 1], name: ['预览和订单', 'Preview and order'] },
      ],
      flows: [['photo', 'web'], ['photo', 'shop'], ['web', 'api'], ['shop', 'api'], ['api', 'core'], ['core', 'order']],
    },
    fixes: [
      {
        at: 'core',
        was: ['深色毛发的深度太浅，浮雕上会出现破洞。', 'Dark fur has almost no depth, and it came out as holes in the relief.'],
        did: ['深度改用 16 位，再给一个最低厚度。', 'Depth is stored in 16 bits, with a minimum thickness.'],
        now: ['黑狗黑猫也是完整的。', 'Black cats and dogs come out whole.'],
      },
      {
        at: 'web',
        was: ['打开页面，先是两三秒的空格子。', 'The page opened on an empty grid for two or three seconds.'],
        did: ['四种皮色的模型和图片提前加载。', 'The models and pictures of all four leathers load ahead of time.'],
        now: ['打开就有画面。', 'There is a picture from the start.'],
      },
      {
        at: 'web',
        was: ['图案浮在皮面照片上，像后贴的。', 'The design floated on top of the leather photo, as if pasted on.'],
        did: ['按每种皮色分别合成，皮纹会透出来。', 'It is composited separately for each leather, so the grain shows through.'],
        now: ['四种皮色各自一套材质。', 'Each leather has its own set of materials.'],
      },
      {
        at: 'shop',
        was: ['商店是另一个网站，没有办法在里面做钥匙扣。', 'The shop is a separate site, with no way to make a keychain in it.'],
        did: ['后端开了一个公开接口，商店里也能编辑、预览、下单。', 'The backend got a public endpoint, so the shop can edit, preview and order too.'],
        now: ['从照片到订单，不用离开商店。', 'From photo to order without leaving the shop.'],
      },
      {
        at: 'api',
        was: ['换上新的几何核心，万一出错，订单会跟着断。', 'If the new geometry core failed, orders would have failed with it.'],
        did: ['新核心出错时自动退回旧的，预览和成品始终来自同一份几何。', 'When it fails, the old one takes over by itself. Preview and product always come from the same geometry.'],
        now: ['新旧核心随时能切换，不用重新发布。', 'Switching between the two takes no new release.'],
      },
    ],
  },
}
