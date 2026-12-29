export default {
  name: ['网页 3D 查看器', '3D viewer'],
  lead: ['一切从一根<br>视场角滑杆开始。', 'It started with<br>a field-of-view slider.'],
  a: ['从 20° 拉到 70°，模型还是那么大，<br>透视越来越夸张。', 'From 20° to 70° the model keeps its size while the perspective gets more and more dramatic.'],
  // on the monitor at the desk, and the big lines on the project page as well; a big line may break at the stroke
  screen: {
    before: ['之前', 'Before'],
    now: ['现在', 'Now'],
    tangents: { big: ['20 秒 →| 50 毫秒', '20 s →| 50 ms'], line: ['300 万个三角形的切线，搬到 Worker 里算，页面不再卡死。', 'Tangents for 3 million triangles, moved to a worker. The page no longer freezes.'] },
    mips: { big: ['接缝|没了', 'No| seams'], line: ['缩小以后，多级纹理会把相邻的 UV 块混在一起。限制层数就好了。', 'Small mip levels blended neighbouring UV islands. The mip chain is capped now.'] },
    frame: { big: ['3 帧 → 0', '3 frames| → 0'], line: ['作者存的视角到得晚，画面会跳。现在等它到了才画第一帧。', 'The creator’s view came late and the picture jumped. Now the first frame waits.'] },
    matcap: { big: ['起伏|看得清了', 'The form| is back'], line: ['白模在棚灯下一片死白。现在单独用一张 matcap 着色。', 'White models burned out under the studio light. Now they get their own matcap.'] },
  },
  // next to the large comparison on the project page: what there is to see on it
  compare: {
    line: ['“之前”和“现在”的分界线', 'The line between before and now'],
    tangents: ['两边同时切到法线视图。左边整页停住，等切线算完才会再动。', 'Both sides switch to the normal view at the same moment. On the left the whole page stands still until the tangents are done.'],
    mips: ['从远处看到的机器人，放大了。左边读的贴图太小，相邻的块混在了一起。', 'The robot from far away, enlarged. The left side reads a copy of the texture so small that its parts run into each other.'],
    frame: ['打开的那一瞬间，放慢了看。左边先闪过三个没人选的角度。', 'The moment of opening, slowed down. The left side flashes through three views that nobody chose.'],
    matcap: ['同一个白模。右边的明暗，全部来自下面这颗球。', 'The same white model twice. On the right, all of the shading comes from the ball below.'],
  },
  tech: {
    mine: ['大家看模型用的查看器，我改相机、着色、贴图和导出。', 'I work on the viewer people look at their models in: camera, shading, textures and export.'],
    stack: [
      [['渲染', 'Rendering'], 'React Three Fiber, three.js, WebGL, GLSL'],
      [['主线程之外', 'Off the main thread'], 'Web Workers, WebAssembly'],
      [['文件', 'Files'], 'glTF, KTX2, Draco, DXF'],
      [['测试', 'Testing'], 'Vitest, Playwright'],
    ],
    // One frame, from file to screen.
    map: {
      parts: [
        { id: 'file', at: [0, 1], name: ['模型文件', 'Model file'] },
        { id: 'worker', at: [1, 0], name: ['Web Worker', 'Web Worker'], tech: 'TypeScript', does: ['解码、算切线、写导出文件，不占主线程。', 'Decodes, computes tangents and writes exports, away from the main thread.'] },
        { id: 'texture', at: [1, 2], name: ['贴图', 'Textures'], tech: 'WebGL', does: ['上传、生成多级纹理、设采样方式。', 'Upload, mip levels, sampling.'] },
        { id: 'camera', at: [2, 0], name: ['相机', 'Camera'], tech: 'three.js', does: ['取景、视场角、第一帧的位置。', 'Framing, field of view, where the first frame starts.'] },
        { id: 'shade', at: [2, 2], name: ['着色', 'Shading'], tech: 'GLSL', does: ['材质、法线、白模。', 'Materials, normals, the white model.'] },
        { id: 'screen', at: [3, 1], name: ['屏幕', 'Screen'] },
      ],
      flows: [['file', 'worker'], ['file', 'texture'], ['worker', 'camera'], ['texture', 'shade'], ['camera', 'screen'], ['shade', 'screen']],
    },
    fixes: [
      {
        at: 'worker',
        was: ['看法线贴图时，主线程要给 300 万个三角形重算切线，页面卡死 20 秒。', 'Opening the normal-map view recomputed tangents for 3 million triangles on the main thread, and the page froze for 20 seconds.'],
        did: ['切线放到 Web Worker 里算，主线程只负责接一次数据。', 'The tangents are computed in a Web Worker. The main thread only receives the result.'],
        now: ['20 秒到 50 毫秒。', 'From 20 seconds to 50 milliseconds.'],
      },
      {
        at: 'texture',
        was: ['缩小看模型，表面会浮出一条条接缝：多级纹理把相邻的 UV 块混在了一起。', 'Zoomed out, thin seams appeared across the surface: the smaller mip levels were blending neighbouring UV islands.'],
        did: ['限制多级纹理的层数，调高各向异性；之后又改成只改采样参数，不重新上传贴图。', 'The mip chain is capped and anisotropy raised. A later pass changes the sampler alone, without uploading the texture again.'],
        now: ['接缝没了，加载 p90 从 165 毫秒到 145 毫秒。', 'No seams, and loading at p90 went from 165 to 145 milliseconds.'],
      },
      {
        at: 'camera',
        was: ['作者存的视角到得晚，打开时画面会跳 3 帧。', 'The creator’s saved view arrived late, so the picture jumped for 3 frames on opening.'],
        did: ['视角确定之前不画第一帧。', 'The first frame waits until the view is known.'],
        now: ['3 帧到 0。', 'From 3 frames to none.'],
      },
      {
        at: 'shade',
        was: ['没有贴图的白模在棚灯下一片死白，看不出形状。', 'White models without textures burned out under the studio light, and their shape was gone.'],
        did: ['白模单独用一张 matcap 着色。', 'White models get a matcap of their own.'],
        now: ['起伏看得清了。', 'The form reads again.'],
      },
      {
        at: 'worker',
        was: ['导出 300 万个面的 DXF，会撞上浏览器的字符串长度上限。', 'A DXF export of 3 million faces ran into the browser’s limit on string length.'],
        did: ['在 Worker 里分块写。', 'It is written in chunks, in a worker.'],
        now: ['大模型也能导出。', 'Large models export too.'],
      },
      {
        at: 'camera',
        was: ['手机上，骨骼标记点会从身体上漂开。', 'On phones, the rig markers drifted off the body.'],
        did: ['标记点改用相对坐标，画布变了就重新算。', 'Markers use relative coordinates and follow the canvas when it resizes.'],
        now: ['横过来也对得上。', 'They stay put when the phone turns.'],
      },
    ],
  },
}
