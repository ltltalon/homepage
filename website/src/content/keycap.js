export default {
  name: ['键帽', 'Keycap'],
  lead: ['把喜欢的形象，<br>做成一颗能按的键帽。', 'Turn any character<br>into a keycap you can press.'],
  a: [
    '让 AI 整颗生成，常常长出两层底座，插不上键盘。后来只让它生成头，底座换成标准键帽，就好了。',
    'When AI made the whole keycap, it often came out with two bases and wouldn’t fit a keyboard. Now AI makes only the head, and the base is a standard keycap.',
  ],
  b: [
    '<span class="if-keys">在你的键盘上随便敲几下。</span><span class="if-touch">点几下键帽试试。</span>',
    '<span class="if-keys">Try typing on your own keyboard.</span><span class="if-touch">Tap a few keys.</span>',
  ],
  tech: {
    mine: [
      '浏览器里的编辑器，还有把生成的头装到标准底座上的那套几何。',
      'The editor in the browser, and the geometry that seats a generated head on a standard base.',
    ],
    stack: [
      [['网页', 'Web app'], 'TypeScript, React, Next.js, React Three Fiber, three.js, Web Workers'],
      [['几何核心', 'Geometry core'], 'C++, Manifold, Emscripten, WebAssembly'],
      [['后端', 'Backend'], 'Go, PostgreSQL, Redis, S3'],
      [['构建和渲染', 'Build and render'], 'Python, trimesh, NumPy'],
    ],
    map: {
      parts: [
        { id: 'picture', at: [0, 1], name: ['一张图', 'One picture'] },
        { id: 'head', at: [1, 1], name: ['图生三维', 'Image to 3D'], tech: 'AI', does: ['只生成头，不生成底座。', 'Generates the head, and only the head.'] },
        { id: 'web', at: [2, 0], name: ['网页编辑器', 'Web editor'], tech: 'TypeScript, WebAssembly', does: ['转一转、放大缩小，马上看到装好的样子。', 'Turn it, scale it, and see it seated at once.'] },
        { id: 'core', at: [2, 1], name: ['几何核心', 'Geometry core'], tech: 'C++', does: ['找到贴合的高度，切平，和底座融成一体。', 'Finds the height that fits, cuts the head flat and fuses it with the base.'] },
        { id: 'build', at: [2, 2], name: ['构建服务', 'Build service'], tech: 'Python', does: ['出打印文件、上色、渲染七个角度。', 'Writes the print file, colours it and renders seven views.'] },
        { id: 'cap', at: [3, 1], name: ['键帽', 'Keycap'] },
      ],
      flows: [['picture', 'head'], ['head', 'core'], ['core', 'web'], ['core', 'build'], ['web', 'cap'], ['build', 'cap']],
    },
    fixes: [
      {
        at: 'head',
        was: ['整颗一起生成，经常长出两层底座和假的轴心，插不上键盘。', 'Generated in one piece, caps grew double bases and fake stems, and would not go on a keyboard.'],
        did: ['只生成头，底座换成标准的 MX 键帽。', 'Only the head is generated. The base is a standard MX keycap.'],
        now: ['和底座的贴合率从 16% 到 99.9%。', 'Contact with the base went from 16% to 99.9%.'],
      },
      {
        at: 'core',
        was: ['同一套几何写了两遍，浏览器一份，服务器一份，先后两次对不上。', 'The same geometry was written twice, for the browser and for the server, and drifted apart two times.'],
        did: ['合成一份 C++ 核心，在 Web Worker 里跑 WebAssembly 版。', 'One C++ core, which runs as WebAssembly in a Web Worker.'],
        now: ['两边的结果误差在 1e-6 以内。', 'Both sides agree to within 1e-6.'],
      },
      {
        at: 'core',
        was: ['网格有开口，切片软件不认。', 'Slicers refuse a mesh with open edges.'],
        did: ['用布尔运算把头和底座合成一个封闭的实体。', 'A boolean union turns head and base into one closed solid.'],
        now: ['34 万个三角形，没有一条开口边。', '342,366 triangles, no open edges.'],
      },
      {
        at: 'build',
        was: ['渲染商品图时，长耳朵会被画面切掉。', 'In the product renders, long ears were cut off by the frame.'],
        did: ['相机按轮廓自动取景。', 'The camera now frames the outline of each cap.'],
        now: ['七个角度，裁掉的像素从 600 左右到 0。', 'Seven views, from about 600 cropped pixels to none.'],
      },
      {
        at: 'build',
        was: ['构建和上色是两个任务，中间要重新排队。', 'Building and colouring were two jobs with a queue in between.'],
        did: ['合成一个任务。', 'They became one job.'],
        now: ['全程从约 10 分钟降到约 2 分钟。', 'Start to finish, from about 10 minutes to about 2.'],
      },
    ],
  },
}
