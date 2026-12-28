export default {
  name: ['会动的总统山', 'Moving Mount Rushmore'],
  lead: ['上传四张人像，<br>得到一台摇得动的玩具。', 'Upload four portraits,<br>get a toy you can crank.'],
  a: [
    '网页、后端、拼装服务和 Agent 流程，一个人打通。往下滚，看它自己装起来。',
    'Web page, backend, assembly service and agent flow, connected end to end by one person. Keep scrolling and it puts itself together.',
  ],
  b: [
    '四个头生成出来大小不一，最大的是最小的 1.49 倍。加一步校准，压到 1.05 倍。',
    'The four heads came out at different sizes, the largest 1.49 times the smallest. One calibration step brought that down to 1.05.',
  ],
  tech: {
    mine: [
      '一个功能，跨六个代码库，一个人打通：网页、后端、拼装服务、几何库、Agent 工具和开发环境。第一个 demo 用了两天半。',
      'One feature across six codebases, connected by one person: web app, backend, assembly service, geometry library, agent tools and the dev environment. The first demo took two and a half days.',
    ],
    stack: [
      [['网页', 'Web app'], 'TypeScript, React, Next.js, React Three Fiber, three.js'],
      [['后端', 'Backend'], 'Go, PostgreSQL, Redis, S3'],
      [['拼装服务', 'Assembly service'], 'Python, CadQuery, Manifold, trimesh, OpenCV'],
      [['几何库', 'Geometry library'], 'Python'],
      [['Agent 工具', 'Agent tools'], 'TypeScript, zod'],
    ],
    map: {
      parts: [
        { id: 'photos', at: [0, 1], name: ['四张人像', 'Four portraits'] },
        { id: 'web', at: [1, 1], name: ['网页', 'Web app'], tech: 'TypeScript', does: ['四个照片位，装配和转动的动画，打印盘预览，导出。', 'Four photo slots, the assembly and the motion, print plates, exports.'] },
        { id: 'agent', at: [1, 2], name: ['Agent 工具', 'Agent tools'], tech: 'TypeScript', does: ['在对话里走同一条流程。', 'The same flow, from a chat.'] },
        { id: 'api', at: [2, 1], name: ['后端', 'Backend'], tech: 'Go', does: ['把几步串起来，管排队、重试和文件权限。', 'Chains the steps, and looks after queues, retries and who may open which file.'] },
        { id: 'prep', at: [2, 0], name: ['照片处理', 'Photo prep'], tech: 'Python', does: ['裁成同样的构图，再送去生成。', 'Crops every portrait the same way before generation.'] },
        { id: 'heads', at: [3, 0], name: ['图生三维', 'Image to 3D'], tech: 'AI', does: ['每张人像生成一个头。', 'One head per portrait.'] },
        { id: 'fit', at: [3, 1], name: ['拼装服务', 'Assembly service'], tech: 'Python', does: ['把四个头装到曲柄机构上，检查干涉，排好打印盘。', 'Mounts the four heads on the crank mechanism, checks for collisions and lays out the print plates.'] },
        { id: 'parts', at: [3, 2], name: ['几何库', 'Geometry library'], tech: 'Python', does: ['94 个零件的曲柄机构，尺寸固定不变。', 'The crank mechanism: 94 parts with fixed dimensions.'] },
        { id: 'toy', at: [4, 1], name: ['GLB 和打印工程', 'GLB and print project'] },
      ],
      flows: [['photos', 'web'], ['web', 'api'], ['agent', 'api'], ['api', 'prep'], ['prep', 'heads'], ['heads', 'fit'], ['api', 'fit'], ['parts', 'fit'], ['fit', 'toy']],
    },
    fixes: [
      {
        at: 'fit',
        was: ['机构是固定的，生成的头每次都不一样，装上去常常互相卡住。', 'The mechanism is fixed, the generated heads never are, and they kept colliding once mounted.'],
        did: ['逐个检查 20 处接口，有干涉就指出是哪张人像造成的。四块打印盘合并成一个工程。', 'Every one of the 20 joints is checked, and a collision names the portrait that caused it. Four print plates became one project.'],
        now: ['打印文件从 61 MB 到 37 MB。', 'The print file went from 61 MB to 37 MB.'],
      },
      {
        at: 'prep',
        was: ['四个头大小不一，最大的是最小的 1.49 倍。', 'The four heads came out at different sizes, the largest 1.49 times the smallest.'],
        did: ['生成前按同样的构图裁照片，生成后按人脸位置修齐肩膀。', 'Photos are cropped to the same framing before generation, and shoulders are trimmed by face position after it.'],
        now: ['差距从 1.49 倍到 1.05 倍。', 'The spread went from 1.49 to 1.05.'],
      },
      {
        at: 'parts',
        was: ['曲柄机构有 45 MB 的二进制零件，不该在拼装服务里再存一份。', 'The mechanism comes with 45 MB of binary parts, and the assembly service should not carry a second copy.'],
        did: ['零件只放在几何库里。服务按固定版本取用，再核对 SHA-256。', 'The parts live in the geometry library only. The service takes a fixed version and checks its SHA-256.'],
        now: ['每次构建用的都是同一套零件。', 'Every build uses exactly the same parts.'],
      },
      {
        at: 'fit',
        was: ['头的面数越多，拼装越慢，慢到超时。', 'The more triangles in a head, the slower the assembly, until it ran out of time.'],
        did: ['先把面数压到上限以内，再做装配。', 'Heads are brought under a triangle limit before they are fitted.'],
        now: ['大模型也能按时装完。', 'Large heads finish in time too.'],
      },
      {
        at: 'api',
        was: ['拼装服务没人用的时候会休眠，第一个请求可能落空。', 'The assembly service sleeps when nobody uses it, so the first request could fail.'],
        did: ['加了三种任务类型，遇到冷启动会等它醒来再试。打印文件只有本人能打开。', 'Three new job types, with a retry that waits for the service to wake. Print files open for their owner only.'],
        now: ['冷启动会自己恢复。', 'A cold start recovers by itself.'],
      },
      {
        at: 'web',
        was: ['四张照片里有一张不合适，用户不知道该换哪张。', 'When one of the four photos did not work, people could not tell which.'],
        did: ['报错直接标在那张照片上，只换那一张就行。网页支持 23 种语言。', 'The message points at the photo itself, and only that one needs replacing. The page speaks 23 languages.'],
        now: ['哪张不行，一眼就看到。', 'You see at once which photo it is.'],
      },
      {
        at: 'agent',
        was: ['这条流程只能在网页上一步步点。', 'The flow only existed as a page to click through.'],
        did: ['拆成三个工具，Agent 可以在对话里替你走完。', 'Split into three tools, so an agent can run it from a chat.'],
        now: ['网页和对话共用一套后端。', 'Page and chat share one backend.'],
      },
    ],
  },
}
