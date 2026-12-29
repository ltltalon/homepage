export default {
  name: ['浮雕', 'Relief'],
  lead: ['上传一张图，<br>得到一块能打印的浮雕。', 'Upload a picture,<br>get a relief you can print.'],
  a: [
    '拖动滑杆，浮雕先给你一个大概；松手，细节再补上。原图的颜色会贴回凹凸的表面。',
    'Drag a slider and you get a rough relief straight away. Let go, and the browser fills in the detail, with the picture’s own colours laid back over the surface.',
  ],
  b: [
    '浏览器和服务器各算一遍几何，结果对不上。合成一份以后，两边逐位相同。',
    'The browser and the server each computed the geometry, and the results differed. Now there is one source, and both sides match bit for bit.',
  ],
  tech: {
    mine: ['我做网页端、后端接口，还有两边共用的几何核心。', 'I built the web side, the backend endpoints and the geometry core they share.'],
    stack: [
      [['网页', 'Web app'], 'TypeScript, React, Next.js, React Three Fiber, three.js, Web Workers, WebAssembly'],
      [['几何核心', 'Geometry core'], 'C++, CMake, Emscripten'],
      [['后端', 'Backend'], 'Go, PostgreSQL, Redis, S3'],
      [['构建服务', 'Build service'], 'Python, NumPy'],
    ],
    // `at`: column and row on the drawing. A part without `tech` is something that goes in or comes out.
    map: {
      parts: [
        { id: 'picture', at: [0, 1], name: ['图片', 'Picture'] },
        { id: 'depth', at: [1, 1], name: ['深度服务', 'Depth service'], tech: 'Python', does: ['把图片变成一张 16 位的高度图。', 'Turns the picture into a 16-bit height map.'] },
        { id: 'core', at: [2, 1], name: ['几何核心', 'Geometry core'], tech: 'C++', does: ['从高度图挤出一块封闭的浮雕。写一份，编译两次。', 'Extrudes a closed relief from the height map. Written once, compiled twice.'] },
        { id: 'web', at: [3, 0], name: ['网页', 'Web app'], tech: 'TypeScript, WebAssembly', does: ['在 Worker 里跑几何核心，改完参数马上看到结果。', 'Runs the core in a worker, so a new setting shows at once.'] },
        { id: 'api', at: [3, 1], name: ['后端', 'Backend'], tech: 'Go', does: ['存参数和版本，排队生成要下载的文件。', 'Keeps settings and versions, and queues the files people download.'] },
        { id: 'build', at: [3, 2], name: ['构建服务', 'Build service'], tech: 'Python', does: ['跑原生版的几何核心，输出成品文件。', 'Runs the native core and writes the finished files.'] },
        { id: 'files', at: [4, 1], name: ['STL、OBJ、GLB、3MF', 'STL, OBJ, GLB, 3MF'] },
      ],
      flows: [['picture', 'depth'], ['depth', 'core'], ['core', 'web'], ['core', 'build'], ['web', 'api'], ['api', 'build'], ['web', 'files'], ['build', 'files']],
    },
    fixes: [
      {
        at: 'core',
        was: ['浏览器和服务器各有一套几何代码，同一张图做出两个对不上的模型。', 'The browser and the server had separate geometry code, and one picture gave two models that did not match.'],
        did: ['合成一份 C++ 核心，编译两次：服务器用原生版，浏览器用 WebAssembly 版。', 'One C++ core, compiled twice: native for the server, WebAssembly for the browser.'],
        now: ['14 组用例逐位相同。1024 网格从 1.8 秒降到 0.4 秒。', '14 test cases match bit for bit. A 1,024 grid went from 1.8 s to 0.4 s.'],
      },
      {
        at: 'web',
        was: ['拖一下滑杆就要重建整张网格，页面跟不上手。', 'Every move of a slider rebuilt the whole mesh, and the page fell behind the hand.'],
        did: ['几何挪进 Web Worker。拖的时候算 256 的网格，松手再算完整的。', 'The geometry moved to a Web Worker: a 256 grid while you drag, the full one when you let go.'],
        now: ['拖动时画面一直跟着。', 'The preview keeps up with the slider.'],
      },
      {
        at: 'build',
        was: ['预览、下载的文件、服务器贴图，各算各的颜色落点，边缘总差一点。', 'The preview, the download and the server’s texture each worked out where the colours land, and their edges never agreed.'],
        did: ['五个代码库改用同一套映射。', 'One mapping, shared by all five codebases.'],
        now: ['三处逐字节相同。', 'All three are byte-identical.'],
      },
      {
        at: 'api',
        was: ['同一块浮雕在两处打开，后存的会盖掉先存的。', 'With one relief open in two places, the later save wiped out the earlier one.'],
        did: ['每次保存带版本号。过期的保存会被拒绝，面板换成最新的参数。', 'Every save carries a revision number. A stale one is refused, and the panel refills with the latest settings.'],
        now: ['两边不再互相覆盖。', 'The two no longer overwrite each other.'],
      },
      {
        at: 'core',
        was: ['几何算法要改进，但大家已经做好的浮雕不能跟着变。', 'The geometry had to improve without changing reliefs people had already made.'],
        did: ['旧版本一直能重建，每个版本的结果都用哈希锁住，CI 里逐个检查。', 'Old versions stay buildable. A locked hash guards the output of each one, and CI checks them all.'],
        now: ['新旧两版并存。', 'Two versions live side by side.'],
      },
    ],
  },
}
